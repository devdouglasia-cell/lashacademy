// netlify/functions/verify-access.js
//
// Verifica se um ID de pagamento do Mercado Pago corresponde a uma compra
// APROVADA da Formação Profissional Completa (R$ 97,00).
//
// Usado pelo front-end para restaurar o acesso ao recarregar a página e
// antes de servir o conteúdo pago (ver get-aula.js, que repete esta mesma
// verificação — o código está duplicado de propósito nos dois arquivos para
// cada função ser autocontida; se mudar a regra, mude nos dois lugares).
//
// CADASTRO (Fase 2): além de `{ ok, status, valor }`, a resposta traz o
// nome e o e-mail registrados no `metadata` do pagamento (gravados por
// create-pix.js no checkout). É assim que o front-end sincroniza o perfil
// e o certificado usa o nome do cadastro. Pagamentos criados antes da
// Fase 2 não têm metadata — nesse caso `nome`/`email` voltam `null` e o
// front mantém os dados locais.
//
// LIMITES HONESTOS (melhoria intermediária, não é um paywall verdadeiro):
// - O ID do pagamento fica no navegador da aluna (localStorage). IDs podem
//   ser compartilhados entre pessoas.
// - Não há login/senha: quem tiver um ID de pagamento aprovado da Formação
//   consegue abrir as aulas. O cadastro vincula um nome e um e-mail ao
//   pagamento, mas não impede o compartilhamento do ID.
// - O travamento real, com login e banco de dados, continua fora de escopo.
//
// Requer a variável de ambiente MP_ACCESS_TOKEN (a mesma de create-pix.js).

const PRECO_FORMACAO = 97.00;

async function buscarPagamento(id, accessToken) {
  const resp = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, {
    headers: { "Authorization": `Bearer ${accessToken}` }
  });
  if (!resp.ok) return null;
  return resp.json();
}

// Um pagamento é da Formação quando está aprovado, vale R$ 97 ou mais e
// refere-se à Formação: pela external_reference (pagamentos criados a partir
// de 11/12/2026, ex: "lashacademy:formacao") ou pela descrição (pagamentos
// anteriores, que trazem "Formação Profissional Completa").
function pagamentoDaFormacao(pagamento) {
  if (!pagamento) return false;
  if (pagamento.status !== "approved") return false;
  if (Number(pagamento.transaction_amount) < PRECO_FORMACAO) return false;
  const referencia = (pagamento.external_reference || "").toString();
  const descricao = (pagamento.description || "").toString();
  return referencia.includes("formacao") || descricao.includes("Formação Profissional Completa");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Método não permitido" }) };
  }

  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "MP_ACCESS_TOKEN não configurado nas variáveis de ambiente da Netlify." })
    };
  }

  let payload = {};
  try { payload = JSON.parse(event.body || "{}"); } catch (e) { /* corpo vazio é aceitável */ }

  const paymentId = (payload.paymentId || "").toString().trim();
  if (!paymentId) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Parâmetro 'paymentId' é obrigatório." }) };
  }

  try {
    const pagamento = await buscarPagamento(paymentId, accessToken);
    if (!pagamento) {
      return { statusCode: 200, body: JSON.stringify({ ok: false, status: "not_found" }) };
    }
    const ok = pagamentoDaFormacao(pagamento);
    // Cadastro registrado no pagamento (metadata, gravado por create-pix).
    const meta = (pagamento.metadata && typeof pagamento.metadata === "object") ? pagamento.metadata : {};
    const nome = (meta.nome || null);
    const email = (meta.email || null);
    return {
      statusCode: 200,
      body: JSON.stringify({ ok, status: pagamento.status, valor: pagamento.transaction_amount, nome, email })
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ ok: false, error: "Falha ao conectar com o Mercado Pago.", detalhe: String(err) })
    };
  }
};
