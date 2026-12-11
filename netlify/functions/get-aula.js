// netlify/functions/get-aula.js
//
// Serve o conteúdo das aulas pagas (4 a 8) e do quiz final APENAS após
// verificar no Mercado Pago que o ID de pagamento informado corresponde a
// uma compra APROVADA da Formação Profissional Completa (R$ 97,00).
//
// O conteúdo pago NÃO viaja mais no bundle público (js/data.js) — ele vive
// aqui, no servidor. Sem um pagamento aprovado, a função responde 403.
//
// ATENÇÃO — FONTE DUPLICADA: o texto das aulas e do quiz abaixo é uma cópia
// do que estava em js/data.js. Ao editar uma aula paga ou o quiz final,
// atualize os dois lugares (na Fase 2, a fonte única passa a ser o servidor).
//
// Mesmos limites honestos de verify-access.js (ID compartilhável, sem
// identidade da aluna). A verificação está duplicada aqui de propósito para
// cada função ser autocontida; se mudar a regra, mude nos dois lugares.
//
// Requer a variável de ambiente MP_ACCESS_TOKEN (a mesma de create-pix.js).

const PRECO_FORMACAO = 97.00;

// Conteúdo das aulas pagas — copiado de js/data.js (commit 38dc2d6).
const AULAS_PAGAS = {
  4: {
    conteudo: [
      "A cola de cílios é majoritariamente composta por cianoacrilato, uma substância que cura (seca) através da reação com a umidade do ar — não com o oxigênio. É por isso que ambientes muito secos atrasam a secagem e ambientes muito úmidos aceleram (às vezes rápido demais).",
      "A faixa ideal de trabalho fica entre 40% e 60% de umidade relativa e 20°C a 24°C de temperatura. Fora dessa faixa, a cola pode 'flowerar' (esbranquiçar), secar por fora e ficar mole por dentro, ou secar rápido demais e grudar nos dedos e pinças.",
      "A 'acoplagem perfeita' é o momento em que o fio da extensão é posicionado sobre o fio natural, envolto por uma fina camada de cola, sem tocar a pele, com 1 a 2mm de distância da raiz — isso garante conforto e evita a queda prematura por peso mal distribuído.",
      "Use a Calculadora de Secagem de Cola (na aba Mapeamentos) sempre que mudar de ambiente de trabalho ou clima — ela sugere o tempo estimado de cura com base na umidade e temperatura informadas."
    ],
    pontosChave: [
      "Cianoacrilato cura com umidade do ar, não com oxigênio",
      "Faixa ideal: 40–60% de umidade e 20–24°C",
      "Distância ideal da raiz: 1 a 2mm"
    ]
  },
  5: {
    conteudo: [
      "O mapeamento é o planejamento de comprimentos e curvaturas antes da aplicação — é ele que garante um resultado harmônico e não apenas 'colar fios aleatoriamente'.",
      "Efeito Gatinho: comprimentos crescentes do canto interno até o canto externo, alongando o olhar — ótimo para olhos redondos ou próximos.",
      "Efeito Boneca (Doll Eye): comprimentos maiores no centro do olho, arredondando o olhar — ideal para olhos amendoados que já são alongados naturalmente.",
      "Efeito Esquilo: o oposto do gatinho — maior comprimento no canto interno, dando um ar mais jovem e aberto — funciona bem em olhos monolídeos ou orientais.",
      "Efeito Natural: segue exatamente a curva do olho da cliente, sem exagero de comprimento, indicado para quem busca discrição ou para clientes de peles e fios sensíveis."
    ],
    pontosChave: [
      "Mapeamento é planejamento, não improviso",
      "O formato do olho define qual efeito favorece mais",
      "Cada efeito muda o ponto de maior comprimento na linha ciliar"
    ]
  },
  6: {
    conteudo: [
      "Isolamento é separar um único fio natural dos vizinhos antes de colar a extensão — feito errado, gruda fios entre si (efeito 'teia') e machuca ao puxar durante a manutenção.",
      "Segure a pinça de isolamento em um ângulo de 45°, deslize por baixo do fio a ser isolado com movimento único e firme, sem 'serrar' a pele, o que causa desconforto e vermelhidão.",
      "Passo a passo da aplicação: 1) higienização e protetor de pálpebra inferior, 2) pentear os fios naturais, 3) isolar, 4) mergulhar a extensão na cola (gota do tamanho de uma cabeça de alfinete), 5) posicionar a 1–2mm da raiz, 6) segurar 1–2 segundos até fixar, 7) repetir fio a fio da região interna para a externa.",
      "Trabalhe sempre por regiões (interna, central, externa) e não fio a fio aleatório — isso mantém a simetria e evita retrabalho no fechamento do mapeamento."
    ],
    pontosChave: [
      "Isolamento correto evita fios colados entre si e dor na manutenção",
      "Distância ideal da raiz: 1 a 2mm",
      "Trabalhar por regiões garante simetria"
    ]
  },
  7: {
    conteudo: [
      "A manutenção ideal acontece a cada 15–21 dias, retirando fios soltos ou mal posicionados e reaplicando apenas onde necessário — nunca 'por cima' de extensões antigas, o que sobrecarrega o fio natural.",
      "Remoção segura usa removedor em gel ou creme (nunca líquido puro escorrendo perto do olho), aplicado com microbrush, com tempo de pausa de 2–3 minutos antes de deslizar suavemente com a pinça — jamais arrancar a seco.",
      "Os segredos de retenção de 30 dias envolvem três pilares: cola de qualidade dentro da validade e armazenada corretamente (geladeira ou pote hermético), ambiente de trabalho na faixa ideal de umidade/temperatura, e orientação correta à cliente sobre cuidados em casa (evitar água nas primeiras 24h, não usar óleo na região, escovar diariamente).",
      "Ensine a cliente a dormir de barriga para cima ou de lado sem esmagar o olho — o atrito do travesseiro é uma das maiores causas de queda precoce."
    ],
    pontosChave: [
      "Manutenção ideal: a cada 15–21 dias",
      "Removedor em gel/creme, nunca arrancar a seco",
      "Orientação de cuidados em casa impacta diretamente a retenção"
    ]
  },
  8: {
    conteudo: [
      "Precificar não é 'copiar o preço da concorrência': calcule custo de material por atendimento, tempo investido, aluguel/espaço e a margem de lucro desejada antes de definir sua tabela de preços.",
      "Para fotos de alto impacto: luz natural indireta (nunca flash direto, que estoura o brilho da cola), fundo neutro, foco no olho fechado e depois aberto, e sempre peça autorização de uso de imagem para a cliente.",
      "Estratégias de captação: portfólio consistente no Instagram/TikTok, parcerias com micro-influenciadoras locais, programa de indicação com desconto na manutenção, e um perfil no Google Meu Negócio para aparecer em buscas locais.",
      "Ao concluir esta aula você já reúne toda a base técnica e de negócio para atuar como Master Lash Designer — falta apenas emitir seu certificado na aba Perfil."
    ],
    pontosChave: [
      "Preço deve cobrir custo + tempo + margem, não só copiar concorrência",
      "Luz natural indireta é a chave para fotos que vendem",
      "Programa de indicação é uma das formas mais baratas de captar clientes"
    ]
  }
};

// Quiz final — copiado de js/data.js (commit 38dc2d6).
const QUIZ_PAGO = {
  titulo: "Quiz — Formação Profissional Completa",
  perguntas: [
    {
      pergunta: "A cola de cílios (cianoacrilato) cura principalmente através de:",
      opcoes: ["Contato com oxigênio", "Umidade do ar", "Calor direto", "Luz UV"],
      correta: 1
    },
    {
      pergunta: "Qual a distância ideal entre a extensão e a raiz do fio natural?",
      opcoes: ["Encostando na pele", "1 a 2mm", "5mm", "1cm"],
      correta: 1
    },
    {
      pergunta: "O efeito Gatinho é indicado principalmente para:",
      opcoes: ["Olhos redondos ou próximos", "Olhos já bem alongados", "Apenas peles oleosas", "Somente clientes iniciantes"],
      correta: 0
    },
    {
      pergunta: "Qual a periodicidade ideal de manutenção?",
      opcoes: ["A cada 2 meses", "A cada 15–21 dias", "Somente quando cair tudo", "A cada 3 dias"],
      correta: 1
    },
    {
      pergunta: "Na remoção da extensão, o correto é:",
      opcoes: ["Arrancar a seco com a pinça", "Usar removedor em gel/creme com pausa antes de deslizar", "Puxar rapidamente para não doer", "Usar acetona pura direto na pálpebra"],
      correta: 1
    }
  ]
};

async function buscarPagamento(id, accessToken) {
  const resp = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, {
    headers: { "Authorization": `Bearer ${accessToken}` }
  });
  if (!resp.ok) return null;
  return resp.json();
}

// Mesma regra de verify-access.js (duplicada de propósito).
function pagamentoDaFormacao(pagamento) {
  if (!pagamento) return false;
  if (pagamento.status !== "approved") return false;
  if (Number(pagamento.transaction_amount) < PRECO_FORMACAO) return false;
  const referencia = (pagamento.external_reference || "").toString();
  const descricao = (pagamento.description || "").toString();
  return referencia.includes("formacao") || descricao.includes("Formação Profissional Completa");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: JSON.stringify({ error: "Método não permitido" }) };
  }

  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "MP_ACCESS_TOKEN não configurado nas variáveis de ambiente da Netlify." })
    };
  }

  const params = event.queryStringParameters || {};
  const paymentId = (params.paymentId || "").toString().trim();
  if (!paymentId) {
    return { statusCode: 400, body: JSON.stringify({ ok: false, error: "Parâmetro 'paymentId' é obrigatório." }) };
  }

  try {
    const pagamento = await buscarPagamento(paymentId, accessToken);
    if (!pagamentoDaFormacao(pagamento)) {
      return {
        statusCode: 403,
        body: JSON.stringify({ ok: false, error: "Pagamento não confirmado para a Formação Profissional Completa." })
      };
    }

    if (params.quiz === "pago") {
      return { statusCode: 200, body: JSON.stringify({ ok: true, quiz: QUIZ_PAGO }) };
    }

    const id = parseInt(params.id, 10);
    const aula = AULAS_PAGAS[id];
    if (!aula) {
      return { statusCode: 404, body: JSON.stringify({ ok: false, error: "Aula não encontrada." }) };
    }
    return {
      statusCode: 200,
      body: JSON.stringify({ ok: true, id, conteudo: aula.conteudo, pontosChave: aula.pontosChave })
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ ok: false, error: "Falha ao conectar com o Mercado Pago.", detalhe: String(err) })
    };
  }
};
