/* =========================================================================
   LASH ACADEMY — APP.JS
   Estado local (localStorage), roteamento por hash e renderização das telas.
   ========================================================================= */

const STORAGE_KEY = "lashacademy_state_v1";

const ICONS = {
  dashboard: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path stroke-linecap="round" stroke-linejoin="round" d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5Z"/></svg>`,
  cursos: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path stroke-linecap="round" stroke-linejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5A1.5 1.5 0 0 1 18.5 20H6.5A2.5 2.5 0 0 1 4 17.5v-12Z"/><path stroke-linecap="round" d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/></svg>`,
  mapa: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path stroke-linecap="round" stroke-linejoin="round" d="M9 20 3 17.5V6.5L9 4m0 16 6-2m-6 2V4m6 14 6 2.5V9.5L15 7m0 11V7m0 0L9 4"/></svg>`,
  extras: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path stroke-linecap="round" stroke-linejoin="round" d="M20.5 12.5 12.5 20.5a1.5 1.5 0 0 1-2.12 0L3.5 13.62a1.5 1.5 0 0 1 0-2.12L11.5 3.5H18a2.5 2.5 0 0 1 2.5 2.5v6.5Z"/><circle cx="15.5" cy="8.5" r="1.4"/></svg>`,
  conquistas: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path stroke-linecap="round" d="M17 5h2.5a2.5 2.5 0 0 1-2.5 4.5M7 5H4.5A2.5 2.5 0 0 0 7 9.5"/></svg>`,
  perfil: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="3.4"/><path stroke-linecap="round" d="M5 20c1-3.6 4-5.6 7-5.6s6 2 7 5.6"/></svg>`,
  vendas: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3l2.2 5.2L20 9.3l-4 4.2 1.2 5.9L12 16.7 6.8 19.4 8 13.5 4 9.3l5.8-1.1L12 3Z"/></svg>`,
  sobre: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M12 11v5"/><circle cx="12" cy="7.6" r="0.6" fill="currentColor"/></svg>`,
  garantia: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6l-7-3Z"/><path stroke-linecap="round" stroke-linejoin="round" d="m9 12 2 2 4-4.5"/></svg>`,
};

/* ---------------- Estado ---------------- */
function defaultState(){
  return {
    // perfil.nome: nome de exibição (editável na aba Perfil).
    // perfil.nomeCadastro / perfil.email: dados do cadastro feito no
    // checkout e confirmados no servidor (registro do pagamento no
    // Mercado Pago). O certificado usa o nome do cadastro quando existe.
    perfil: { nome: "Sua Aluna", email: "", nomeCadastro: "" },
    xp: 0,
    concluidas: [],
    quizzesAprovados: [],
    pago: false,
    badges: [],
    certificado: null, // { codigo, data }
    extrasComprados: [] // ids de COURSE_DATA.extras já adquiridos (comprados)
  };
}

let state = loadState();

// Comprovante de pagamento da Formação (ID do pagamento no Mercado Pago).
// O acesso às aulas pagas só vale com esse ID verificado no servidor —
// `state.pago` sozinho (localStorage) não abre conteúdo pago. Limites
// honestos: o ID pode ser compartilhado e não há identidade da aluna;
// o travamento real, com cadastro, fica para a Fase 2.
const PAYMENT_KEY = "lashacademy_payment_id";

function getPaymentId(){
  try{ return localStorage.getItem(PAYMENT_KEY) || ""; }catch(e){ return ""; }
}

function setPaymentId(id){
  try{ if(id) localStorage.setItem(PAYMENT_KEY, String(id)); }catch(e){}
}

function clearPaymentId(){
  try{ localStorage.removeItem(PAYMENT_KEY); }catch(e){}
}

// Confere no servidor se o pagamento guardado ainda é uma compra aprovada
// da Formação. Sem comprovante, o acesso pago é desativado (até hoje não
// há alunas pagantes, então ninguém perde acesso real com isso).
// Aproveita a mesma resposta para sincronizar o cadastro: o servidor
// devolve o nome e o e-mail registrados no pagamento (metadata do Mercado
// Pago), que passam a valer no perfil e no certificado.
async function verificarAcessoSalvo(){
  const paymentId = getPaymentId();
  if(!paymentId){
    if(state.pago){ state.pago = false; saveState(); }
    return;
  }
  try{
    const r = await fetch("/api/verificar-acesso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId })
    });
    const dados = await r.json();
    const ok = r.ok && dados.ok === true;
    if(state.pago !== ok){ state.pago = ok; saveState(); }
    if(!ok){ clearPaymentId(); return; }
    let mudou = false;
    if(dados.nome && state.perfil.nomeCadastro !== dados.nome){ state.perfil.nomeCadastro = dados.nome; mudou = true; }
    if(dados.email && state.perfil.email !== dados.email){ state.perfil.email = dados.email; mudou = true; }
    // Se a aluna ainda não tem nome de exibição próprio, usa o do cadastro.
    if(dados.nome && state.perfil.nome === "Sua Aluna"){ state.perfil.nome = dados.nome; mudou = true; }
    if(mudou) saveState();
  }catch(e){
    // Falha de rede: mantém o estado local. O conteúdo pago é verificado
    // de novo no servidor ao abrir cada aula.
  }
}

// Revalida o acesso e sincroniza o cadastro — usada logo após a aprovação
// do Pix, quando o pagamento acabou de ser criado com nome e e-mail.
function sincronizarCadastro(){
  verificarAcessoSalvo().then(()=>{ render(); });
}

// Seleção temporária de extras na loja (carrinho da página "Extras") — não persiste entre sessões
let carrinhoExtras = new Set();

function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return { ...defaultState(), ...parsed };
  }catch(e){
    return defaultState();
  }
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function addXP(amount){
  state.xp += amount;
  saveState();
  showToast(`+${amount} XP`);
  checkBadges();
}

function getNivel(xp){
  return COURSE_DATA.niveis.find(n => xp >= n.min && xp <= n.max) || COURSE_DATA.niveis[0];
}

function unlockBadge(id){
  if(!state.badges.includes(id)){
    state.badges.push(id);
    saveState();
    const b = COURSE_DATA.badges.find(x => x.id === id);
    if(b) showToast(`Medalha desbloqueada: ${b.icone} ${b.nome}`);
  }
}

function checkBadges(){
  const aulasGratis = COURSE_DATA.aulas.filter(a => a.modulo === "gratis").map(a=>a.id);
  const aulasPago = COURSE_DATA.aulas.filter(a => a.modulo === "pago").map(a=>a.id);

  if(state.concluidas.length >= 1) unlockBadge("primeira_aula");
  if(aulasGratis.every(id => state.concluidas.includes(id))) unlockBadge("modulo_gratis");
  if(state.quizzesAprovados.includes("gratis")) unlockBadge("quiz_gratis");
  if(state.pago) unlockBadge("desbloqueou_formacao");
  if(aulasPago.every(id => state.concluidas.includes(id))) unlockBadge("modulo_pago");
  if(state.quizzesAprovados.includes("pago")) unlockBadge("quiz_pago");
  if(state.certificado) unlockBadge("certificado");
}

function cursoCompletoPago(){
  const aulasPago = COURSE_DATA.aulas.filter(a => a.modulo === "pago").map(a=>a.id);
  return state.pago && aulasPago.every(id => state.concluidas.includes(id)) && state.quizzesAprovados.includes("pago");
}

/* ---------------- Extras — helpers ---------------- */
function possuiExtra(id){
  return state.extrasComprados.includes(id);
}

function formatarPreco(valor){
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/* ---------------- Toast ---------------- */
let toastTimer = null;
function showToast(msg){
  let el = document.getElementById("toast");
  if(!el){
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.innerHTML = msg;
  el.style.display = "flex";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = "none"; }, 2600);
}

/* ---------------- Roteador ---------------- */
function currentRoute(){
  // Entrada: visitante sem acesso pago cai na página de vendas; aluna com
  // acesso pago vai direto ao painel. Quem já está navegando (hash presente)
  // não é redirecionada — a página de vendas é só a porta de entrada.
  const hash = location.hash.replace("#/", "") || (state.pago ? "dashboard" : "vendas");
  const [page, param] = hash.split("/");
  return { page, param };
}

window.addEventListener("hashchange", render);
window.addEventListener("DOMContentLoaded", () => {
  buildSidebar();
  renderFooter();
  render();
  // Revalida o acesso pago no servidor; se mudar, redesenha a tela.
  verificarAcessoSalvo().then(()=>{ render(); });
});

function navigate(route){
  location.hash = "#/" + route;
}

function buildSidebar(){
  const items = [
    { key: "vendas", label: "Apresentação", icon: ICONS.vendas },
    { key: "dashboard", label: "Dashboard", icon: ICONS.dashboard },
    { key: "cursos", label: "Cursos / Módulos", icon: ICONS.cursos },
    { key: "mapeamentos", label: "Mapeamentos", icon: ICONS.mapa },
    { key: "extras", label: "Extras", icon: ICONS.extras },
    { key: "conquistas", label: "Minhas Conquistas", icon: ICONS.conquistas },
    { key: "perfil", label: "Perfil / Certificado", icon: ICONS.perfil },
    { key: "sobre", label: "Sobre", icon: ICONS.sobre },
    { key: "garantia", label: "Garantia & Termos", icon: ICONS.garantia },
  ];
  const nav = document.getElementById("sidebar-nav");
  nav.innerHTML = items.map(it => `
    <button class="nav-item" data-route="${it.key}">
      ${it.icon}<span>${it.label}</span>
    </button>
  `).join("");
  nav.querySelectorAll(".nav-item").forEach(btn=>{
    btn.addEventListener("click", () => {
      navigate(btn.dataset.route);
      document.getElementById("sidebar").classList.remove("mobile-open");
    });
  });
}

function highlightSidebar(page){
  document.querySelectorAll(".nav-item").forEach(btn=>{
    btn.classList.toggle("active", btn.dataset.route === page
      || (page==="aula" && btn.dataset.route==="cursos")
      || (page==="extra" && btn.dataset.route==="extras"));
  });
}

function render(){
  const { page, param } = currentRoute();
  highlightSidebar(page);
  const root = document.getElementById("app-root");
  switch(page){
    case "vendas": root.innerHTML = viewVendas(); attachVendasEvents(); break;
    case "sobre": root.innerHTML = viewSobre(); break;
    case "garantia": root.innerHTML = viewGarantia(); break;
    case "cursos": root.innerHTML = viewCursos(); attachCursosEvents(); break;
    case "aula": root.innerHTML = viewAula(param); attachAulaEvents(param); break;
    case "mapeamentos": root.innerHTML = viewMapeamentos(); attachMapeamentosEvents(); break;
    case "extras": root.innerHTML = viewExtras(); attachExtrasEvents(); break;
    case "extra": root.innerHTML = viewExtraDetalhe(param); attachExtraDetalheEvents(); break;
    case "conquistas": root.innerHTML = viewConquistas(); break;
    case "perfil": root.innerHTML = viewPerfil(); attachPerfilEvents(); break;
    default: root.innerHTML = viewDashboard(); attachDashboardEvents();
  }
  window.scrollTo({top:0, behavior:"instant"});
}

/* ---------------- Componentes reutilizáveis ---------------- */
function fanMeterSVG(nivelIndex){
  // 4 linhas em leque — cada linha "acende" conforme o nível sobe (elemento assinatura)
  const angles = [-40,-14,14,40];
  const lines = angles.map((ang,i)=>{
    const lit = i <= nivelIndex ? "lit" : "";
    const rad = ang * Math.PI/180;
    const len = 55;
    const x2 = 65 + Math.sin(rad)*len;
    const y2 = 85 - Math.cos(rad)*len;
    return `<line x1="65" y1="85" x2="${x2}" y2="${y2}" class="${lit}"/>`;
  }).join("");
  return `<svg viewBox="0 0 130 90" width="100%" height="100%">${lines}<circle cx="65" cy="85" r="4" fill="#C9A227"/></svg>`;
}

function progressBar(pct){
  return `<div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,pct)}%"></div></div>`;
}

function headerBlock(eyebrow, titulo, sub){
  return `
    <div class="eyebrow">${eyebrow}</div>
    <h1 class="font-display" style="font-size:2rem;margin:6px 0 4px;">${titulo}</h1>
    ${sub ? `<p style="color:var(--cinza);max-width:640px;margin:0 0 10px;">${sub}</p>` : ""}
    <div class="lash-divider"><div class="line"></div><span>✦</span><div class="line"></div></div>
  `;
}

/* ---------------- VENDAS (porta de entrada) ----------------
   A visitante sem acesso pago cai aqui: o que é o curso, para quem é,
   o que ela aprende, preço, garantia e CTA. Sem depoimentos, sem números
   de alunas e sem instrutora inventada — só o que é verdade hoje. */
function viewVendas(){
  const gratis = COURSE_DATA.aulas.filter(a => a.modulo === "gratis");
  const pagas = COURSE_DATA.aulas.filter(a => a.modulo === "pago");
  const preco = formatarPreco(COURSE_DATA.formacao.preco);

  function linhaAula(a, tag){
    return `
      <div class="lesson-row" style="cursor:default;">
        <div class="lesson-badge-num">${a.id}</div>
        <div style="flex:1;">
          <div style="font-weight:600;">${a.titulo}</div>
          <div style="font-size:0.8rem;color:var(--cinza);">${a.duracao} · ${tag}</div>
        </div>
      </div>
    `;
  }

  return `
    ${headerBlock("Formação Profissional em Lash Designer", "Aprenda extensão de cílios do zero ao atendimento profissional", "Formação online, no seu ritmo, com certificado de 40 horas. Comece pelo módulo gratuito e decida com calma.")}

    <div class="card" style="margin-bottom:22px;text-align:center;padding:32px 26px;">
      <div class="eyebrow">Formação Profissional Completa</div>
      <div class="font-display" style="font-size:2.6rem;margin:10px 0 2px;">${preco}</div>
      <div style="color:var(--cinza);font-size:0.9rem;">pagamento único via Pix · garantia de 7 dias · acesso vitalício</div>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:20px;">
        ${state.pago
          ? `<button class="btn btn-gold" data-goto="dashboard">Você já tem acesso — ir ao painel →</button>`
          : `<button class="btn btn-gold" id="btn-comprar-vendas">Quero a Formação Completa — ${preco}</button>`}
        <button class="btn btn-outline" data-goto="cursos">Ver o módulo gratuito</button>
      </div>
      <p style="font-size:0.8rem;color:var(--cinza);margin:14px 0 0;">Sem mensalidade. O acesso é liberado automaticamente após a confirmação do Pix.</p>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <div class="eyebrow">O que é</div>
      <h3 class="font-display" style="margin:6px 0 10px;">Uma formação completa para quem quer viver de lash design</h3>
      <p style="line-height:1.75;">A Lash Academy é uma formação online em extensão de cílios: você aprende a teoria, a técnica e a parte de negócio — precificação, foto e captação de clientes — no seu ritmo, pelo celular ou pelo computador. São 8 aulas, 2 quizzes de fixação e ferramentas de consulta para o dia a dia, como o catálogo de mapeamentos e a calculadora de secagem de cola.</p>
      <p style="line-height:1.75;">Ao concluir a Formação Completa e ser aprovada no quiz final, você emite o seu certificado de 40 horas com o seu nome.</p>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-bottom:22px;">
      <div class="card">
        <div class="eyebrow">Para quem está começando</div>
        <h3 class="font-display" style="margin:6px 0 8px;">Quer entrar na profissão</h3>
        <p style="color:var(--cinza);font-size:0.92rem;line-height:1.7;margin:0;">Nunca aplicou extensão de cílios e quer aprender do zero, com segurança, para atender as primeiras clientes.</p>
      </div>
      <div class="card">
        <div class="eyebrow">Para quem já atende</div>
        <h3 class="font-display" style="margin:6px 0 8px;">Quer se atualizar</h3>
        <p style="color:var(--cinza);font-size:0.92rem;line-height:1.7;margin:0;">Já trabalha com cílios e quer dominar mapeamentos, química da cola e retenção de 30 dias — e precificar melhor.</p>
      </div>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <div class="eyebrow">O que você aprende</div>
      <h3 class="font-display" style="margin:6px 0 4px;">8 aulas · 2 quizzes · certificado de 40h</h3>
      <p style="color:var(--cinza);font-size:0.9rem;">As 3 primeiras aulas são gratuitas — assista antes de decidir.</p>
      <div class="eyebrow" style="margin:14px 0 8px;">Módulo gratuito</div>
      ${gratis.map(a => linhaAula(a, "Gratuita")).join("")}
      <div class="eyebrow" style="margin:18px 0 8px;">Formação Profissional Completa</div>
      ${pagas.map(a => linhaAula(a, "Formação Completa")).join("")}
      <div style="margin-top:16px;padding:14px 16px;border-radius:14px;background:var(--nude);">
        <strong>Também incluso na Formação:</strong>
        <span style="font-size:0.92rem;color:var(--cinza);"> 2 quizzes de fixação · certificado de 40 horas · catálogo de mapeamentos · calculadora de secagem de cola.</span>
      </div>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <div class="eyebrow">Como funciona</div>
      <h3 class="font-display" style="margin:6px 0 14px;">Do pagamento ao certificado</h3>
      <ol style="line-height:2;margin:0;padding-left:22px;">
        <li><strong>Você se cadastra e paga via Pix</strong> — informe nome e e-mail no checkout; o pagamento é processado pelo Mercado Pago.</li>
        <li><strong>O acesso é liberado na hora</strong> — assim que o Pix é confirmado, as 5 aulas da Formação abrem neste navegador.</li>
        <li><strong>Você estuda no seu ritmo</strong> — o acesso não expira e o progresso fica salvo.</li>
        <li><strong>Conclui e emite o certificado</strong> — finalize as aulas, passe no quiz final e emita o certificado de 40h com o seu nome.</li>
      </ol>
      <p style="font-size:0.88rem;color:var(--cinza);margin:14px 0 0;">Se trocar de aparelho, seu acesso pode ser recuperado com o número do pagamento (ID) do comprovante do Pix — veja <a href="#/garantia" style="color:var(--rosa-forte);">Garantia &amp; Termos</a>.</p>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <div class="eyebrow">Dúvidas frequentes</div>
      <h3 class="font-display" style="margin:6px 0 14px;">Antes de decidir</h3>
      <p style="line-height:1.75;"><strong>Preciso de experiência para começar?</strong><br><span style="color:var(--cinza);">Não. O módulo gratuito cobre os fundamentos, e a Formação avança passo a passo até a aplicação completa.</span></p>
      <p style="line-height:1.75;"><strong>Como recebo o acesso depois de pagar?</strong><br><span style="color:var(--cinza);">O acesso é liberado automaticamente neste navegador assim que o Pix é confirmado. Não é preciso esperar nenhum e-mail.</span></p>
      <p style="line-height:1.75;"><strong>E se eu não gostar do curso?</strong><br><span style="color:var(--cinza);">Você tem 7 dias de garantia a partir da compra. É só pedir o reembolso pelo nosso contato — veja as condições em <a href="#/garantia" style="color:var(--rosa-forte);">Garantia &amp; Termos</a>.</span></p>
      <p style="line-height:1.75;margin-bottom:0;"><strong>As aulas são em vídeo?</strong><br><span style="color:var(--cinza);">Por enquanto, as aulas são em texto com ilustrações animadas passo a passo. As videoaulas estão em produção.</span></p>
    </div>

    <div class="card" style="text-align:center;">
      <h3 class="font-display" style="margin-top:0;">Pronta para começar?</h3>
      <p style="color:var(--cinza);">Formação Completa por ${preco} · pagamento único · 7 dias de garantia · acesso vitalício.</p>
      ${state.pago
        ? `<button class="btn btn-gold" data-goto="dashboard">Ir ao painel →</button>`
        : `<button class="btn btn-gold" id="btn-comprar-vendas-2">Quero a Formação Completa — ${preco}</button>`}
      <div style="margin-top:12px;"><button class="btn btn-outline" onclick="navigate('sobre')">Conhecer quem criou o curso</button></div>
    </div>
  `;
}

function attachVendasEvents(){
  document.querySelectorAll("[data-goto]").forEach(btn=>{
    btn.addEventListener("click", ()=> navigate(btn.dataset.goto));
  });
  ["btn-comprar-vendas", "btn-comprar-vendas-2"].forEach(id=>{
    const btn = document.getElementById(id);
    if(btn) btn.addEventListener("click", ()=> openUpsellModal());
  });
}

/* ---------------- SOBRE ----------------
   Apresentação honesta: o conteúdo foi criado e pesquisado pelo Douglas
   e estruturado pela Elite Digital IA — sem instrutora ou credencial
   inventada, e sem foto (não temos nenhuma). */
function viewSobre(){
  const c = LASH_CONTACT;
  return `
    ${headerBlock("Sobre a Lash Academy", "Quem criou este curso", "Sem instrutora inventada: aqui você sabe exatamente quem está por trás do conteúdo.")}

    <div class="card" style="margin-bottom:22px;">
      <h3 class="font-display" style="margin-top:0;">O que é a Lash Academy</h3>
      <p style="line-height:1.75;">A Lash Academy é uma formação online em extensão de cílios, criada para quem quer entrar na profissão ou se atualizar com novas técnicas — do fundamento à precificação e captação de clientes.</p>
      <p style="line-height:1.75;">O curso é 100% online e no seu ritmo: 8 aulas, 2 quizzes de fixação, ferramentas de consulta para o dia a dia e certificado de 40 horas ao concluir a Formação Completa.</p>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <h3 class="font-display" style="margin-top:0;">Quem criou o conteúdo</h3>
      <p style="line-height:1.75;">Todo o conteúdo da formação foi <strong>criado e pesquisado por Douglas, fundador da Elite Digital IA</strong>, e estruturado pela Elite Digital IA. Não há uma instrutora separada: a Lash Academy é um projeto da Elite Digital IA, que cria sites, plataformas e automação para comércios — e aplicou esse mesmo cuidado para montar uma formação direta, prática e sem enrolação.</p>
      <p style="line-height:1.75;">Por isso você não vai encontrar aqui títulos ou credenciais inventadas. O que está no curso é o que foi pesquisado e organizado para ensinar de verdade: técnica, biossegurança e negócio.</p>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <h3 class="font-display" style="margin-top:0;">O que a Lash Academy não promete</h3>
      <p style="line-height:1.75;">A formação ensina a técnica e o negócio, mas <strong>não garante emprego, renda ou número de clientes</strong> — o resultado depende da sua prática e da sua região. O certificado comprova a conclusão do curso de 40 horas; ele não é um diploma de curso superior nem uma habilitação oficial.</p>
    </div>

    <div class="card">
      <h3 class="font-display" style="margin-top:0;">Fale com a gente</h3>
      <p style="line-height:1.75;color:var(--cinza);">Dúvidas sobre o curso, o acesso ou a garantia? Fale com a gente pelo WhatsApp ou pelo e-mail — os contatos estão no rodapé desta página.</p>
      <p style="margin:0;">Instagram: <a href="${c.instagramUrl}" target="_blank" rel="noopener" style="color:var(--rosa-forte);">${c.instagramHandle}</a></p>
      <div style="margin-top:16px;"><button class="btn btn-gold" onclick="navigate('vendas')">Ver a Formação Completa →</button></div>
    </div>
  `;
}

/* ---------------- GARANTIA, ACESSO E TERMOS ----------------
   Garantia de 7 dias, acesso vitalício, como o acesso é entregue e
   recuperado, suporte, termos de uso e privacidade. Sem CNPJ — nenhum
   foi informado, então nenhum é exibido ou inventado. */
function viewGarantia(){
  const c = LASH_CONTACT;
  return `
    ${headerBlock("Transparência total", "Garantia, acesso e termos", "Tudo o que você precisa saber antes — e depois — de comprar a Formação Completa.")}

    <div class="card" style="margin-bottom:22px;">
      <h3 class="font-display" style="margin-top:0;">Garantia de 7 dias</h3>
      <p style="line-height:1.75;">Você tem <strong>7 dias corridos a partir da data da compra</strong> para pedir o reembolso total do valor pago, sem precisar justificar o motivo.</p>
      <p style="line-height:1.75;">Para pedir, fale com a gente pelo WhatsApp <a href="${c.whatsappUrl}" target="_blank" rel="noopener" style="color:var(--rosa-forte);">${c.whatsappDisplay}</a> ou pelo e-mail <a href="mailto:${c.email}" style="color:var(--rosa-forte);">${c.email}</a>, informando o número do pagamento (ID) que aparece no comprovante do Pix. O reembolso é feito via Mercado Pago, no mesmo Pix usado na compra, em até 7 dias úteis após a confirmação do pedido.</p>
      <p style="line-height:1.75;margin-bottom:0;">Depois do prazo de 7 dias, não há reembolso — o acesso vitalício continua valendo normalmente.</p>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <h3 class="font-display" style="margin-top:0;">Acesso vitalício</h3>
      <p style="line-height:1.75;">O acesso à Formação Profissional Completa <strong>não expira</strong>: depois de comprar, você pode rever as aulas quando quiser, sem pagar nada a mais. Atualizações do conteúdo da Formação também ficam disponíveis para você, sem custo adicional.</p>
      <p style="line-height:1.75;margin-bottom:0;">Os Extras comprados separadamente (e-books e materiais) também ficam disponíveis para sempre na aba Extras.</p>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <h3 class="font-display" style="margin-top:0;">Como você recebe o acesso</h3>
      <p style="line-height:1.75;">Assim que o Pix é confirmado pelo Mercado Pago, o acesso é liberado automaticamente <strong>neste navegador</strong> — não é preciso esperar nenhum e-mail ou código.</p>
      <p style="line-height:1.75;">O seu acesso está vinculado ao pagamento. <strong>Guarde o comprovante do Pix: o número do pagamento (ID) é a sua chave de acesso.</strong> Se você trocar de aparelho, limpar os dados do navegador ou perder o acesso, fale com a gente informando o ID do pagamento e o e-mail usado no cadastro — a gente verifica a compra e libera o acesso de novo.</p>
      <p style="line-height:1.75;margin-bottom:0;">Você também pode ver o ID do pagamento salvo neste navegador na aba <a href="#/perfil" style="color:var(--rosa-forte);">Perfil / Certificado</a>.</p>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <h3 class="font-display" style="margin-top:0;">Suporte</h3>
      <p style="line-height:1.75;">Dúvidas sobre o curso, o acesso, o certificado ou a garantia: fale com a gente pelo WhatsApp <a href="${c.whatsappUrl}" target="_blank" rel="noopener" style="color:var(--rosa-forte);">${c.whatsappDisplay}</a> ou pelo e-mail <a href="mailto:${c.email}" style="color:var(--rosa-forte);">${c.email}</a>. Atendimento em dias úteis, das 9h às 16h30.</p>
      <p style="line-height:1.75;margin-bottom:0;">Também estamos no Instagram: <a href="${c.instagramUrl}" target="_blank" rel="noopener" style="color:var(--rosa-forte);">${c.instagramHandle}</a>.</p>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <h3 class="font-display" style="margin-top:0;">Termos de uso</h3>
      <ul style="line-height:1.9;margin:0;padding-left:20px;">
        <li>O acesso à Formação é <strong>pessoal e intransferível</strong>, vinculado ao pagamento que o liberou.</li>
        <li>Não compartilhe o número do seu pagamento (ID) nem o acesso com outras pessoas: quem tiver o ID consegue abrir as aulas. Se isso acontecer, fale com a gente.</li>
        <li>O conteúdo das aulas, quizzes e materiais é protegido: não copie, revenda ou distribua o material do curso, no todo ou em parte.</li>
        <li>O certificado de 40 horas é emitido somente após a conclusão de todas as aulas da Formação e a aprovação no quiz final, com o nome informado no cadastro.</li>
        <li>A Lash Academy pode atualizar o conteúdo das aulas para corrigir ou melhorar o material. Atualizações não mudam o preço já pago nem o acesso vitalício.</li>
        <li>Os preços são os exibidos no site no momento da compra: Formação Profissional Completa R$ 97,00 (pagamento único via Pix) e Extras com os valores da loja.</li>
      </ul>
    </div>

    <div class="card">
      <h3 class="font-display" style="margin-top:0;">Privacidade</h3>
      <ul style="line-height:1.9;margin:0;padding-left:20px;">
        <li>Coletamos <strong>nome e e-mail</strong> no checkout para liberar o seu acesso, emitir o seu certificado com o nome certo e falar com você sobre o curso.</li>
        <li>O pagamento é processado pelo <strong>Mercado Pago</strong>: os dados do pagamento (incluindo o número do pagamento) ficam registrados lá, conforme a política de privacidade do Mercado Pago.</li>
        <li>O seu progresso no curso (aulas concluídas, XP e medalhas) fica salvo <strong>no seu navegador</strong>, neste aparelho — não enviamos esse progresso para nenhum servidor.</li>
        <li>Não vendemos nem compartilhamos os seus dados com terceiros para fins de marketing.</li>
        <li>Para pedir a correção ou a exclusão dos seus dados de cadastro, fale com a gente pelos contatos acima.</li>
      </ul>
    </div>
  `;
}

/* ---------------- RODAPÉ (renderizado a partir de LASH_CONTACT) ----------------
   O rodapé é montado por JS para que os contatos vivam num só lugar
   (LASH_CONTACT, em js/data.js). Sem links para o portfólio da Elite:
   só um crédito discreto "Feito pela Elite Digital IA". */
function renderFooter(){
  const el = document.getElementById("edia-footer-inner");
  if(!el) return;
  const c = LASH_CONTACT;
  const ano = new Date().getFullYear();
  el.innerHTML = `
    <div class="edia-footer__brand">
      <img class="edia-footer__logo" src="logo-elite-digital.png" alt="Elite Digital IA">
      <div class="edia-footer__brand-text">
        <span class="edia-footer__brand-name">Lash Academy</span>
        <div style="font-size:0.85rem;color:#9AA0B8;">Feito pela Elite Digital IA</div>
      </div>
    </div>

    <div class="edia-footer__cols">
      <div>
        <div class="edia-footer__col-title">LASH ACADEMY</div>
        <a class="edia-footer__link" href="#/vendas">Apresentação</a>
        <a class="edia-footer__link" href="#/sobre">Sobre</a>
        <a class="edia-footer__link" href="#/garantia">Garantia e Termos</a>
        <a class="edia-footer__link" href="#/cursos">Módulo gratuito</a>
      </div>
      <div>
        <div class="edia-footer__col-title">CONTATO</div>
        <a class="edia-footer__link" href="${c.whatsappUrl}" target="_blank" rel="noopener">WhatsApp ${c.whatsappDisplay}</a>
        <a class="edia-footer__link" href="mailto:${c.email}">${c.email}</a>
        <a class="edia-footer__link" href="${c.instagramUrl}" target="_blank" rel="noopener">${c.instagramHandle}</a>
      </div>
    </div>

    <hr class="edia-footer__divider">

    <div class="edia-footer__bottom">
      <div>© ${ano} Elite Digital IA. Todos os direitos reservados.</div>
      <div class="edia-footer__tagline">Conteúdo criado e estruturado pela Elite Digital IA · Marca técnica: douglasdev.io</div>
    </div>
  `;
}

/* ---------------- DASHBOARD ---------------- */
function viewDashboard(){
  const nivel = getNivel(state.xp);
  const nivelIndex = COURSE_DATA.niveis.findIndex(n => n.nome === nivel.nome);
  const totalAulas = COURSE_DATA.aulas.length;
  const pct = (state.concluidas.length / totalAulas) * 100;
  const proxima = COURSE_DATA.aulas.find(a => !state.concluidas.includes(a.id) && (a.modulo === "gratis" || state.pago));
  // Sem nome cadastrado, não chama a visitante de "Sua Aluna" — o nome
  // real vem do cadastro feito no checkout.
  const saudacao = (state.perfil.nome && state.perfil.nome !== "Sua Aluna")
    ? `Olá, ${escapeHtml(state.perfil.nome)} ✨` : "Olá! ✨";

  return `
    ${headerBlock("Bem-vinda de volta", saudacao, "Continue sua jornada para se tornar uma Master Lash Designer.")}

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px;margin-bottom:22px;">
      <div class="card" style="display:flex;align-items:center;gap:16px;">
        <div class="fan-meter">${fanMeterSVG(nivelIndex)}</div>
        <div>
          <div class="eyebrow">Nível atual</div>
          <div class="font-display" style="font-size:1.2rem;">${nivel.nome}</div>
          <div style="font-size:0.82rem;color:var(--cinza);">${state.xp} XP acumulado</div>
        </div>
      </div>

      <div class="card">
        <div class="eyebrow">Progresso do curso</div>
        <div style="font-size:1.6rem;font-family:'Playfair Display',serif;margin:4px 0 10px;">${state.concluidas.length}/${totalAulas} aulas</div>
        ${progressBar(pct)}
      </div>

      <div class="card">
        <div class="eyebrow">Status da Formação</div>
        <div style="font-size:1.05rem;margin:6px 0 10px;">${state.pago ? "Formação Completa liberada 🎓" : "Módulo gratuito"}</div>
        ${!state.pago ? `<button class="btn btn-gold" id="btn-upsell-dash">Liberar Formação Completa</button>` : `<span style="color:var(--dourado-lt);background:var(--preto);padding:6px 12px;border-radius:999px;font-size:0.8rem;">Acesso Premium</span>`}
      </div>
    </div>

    <div class="card" style="margin-bottom:22px;">
      <div class="eyebrow">Continue de onde parou</div>
      ${proxima ? `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;margin-top:8px;">
          <div>
            <div class="font-display" style="font-size:1.15rem;">${proxima.titulo}</div>
            <div style="font-size:0.85rem;color:var(--cinza);">${proxima.duracao} · ${proxima.modulo === 'pago' ? 'Formação Completa' : 'Módulo Gratuito'}</div>
          </div>
          <button class="btn btn-primary" data-goto-aula="${proxima.id}">Continuar aula →</button>
        </div>
      ` : `<p style="margin-top:8px;">Você concluiu todas as aulas disponíveis. Confira suas conquistas! 🎉</p>`}
    </div>

    <div class="card">
      <div class="eyebrow">Últimas medalhas</div>
      <div style="display:flex;gap:14px;margin-top:10px;flex-wrap:wrap;">
        ${COURSE_DATA.badges.slice(0,7).map(b => `
          <div style="text-align:center;width:70px;${state.badges.includes(b.id) ? "" : "opacity:0.3;filter:grayscale(1);"}">
            <div style="font-size:1.7rem;">${b.icone}</div>
            <div style="font-size:0.68rem;color:var(--cinza);">${b.nome}</div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function attachDashboardEvents(){
  document.querySelectorAll("[data-goto-aula]").forEach(btn=>{
    btn.addEventListener("click", ()=> navigate(`aula/${btn.dataset.gotoAula}`));
  });
  const upsell = document.getElementById("btn-upsell-dash");
  if(upsell) upsell.addEventListener("click", ()=> openUpsellModal());
}

/* ---------------- CURSOS ---------------- */
function viewCursos(){
  const gratis = COURSE_DATA.aulas.filter(a => a.modulo === "gratis");
  const pago = COURSE_DATA.aulas.filter(a => a.modulo === "pago");

  function row(a){
    const done = state.concluidas.includes(a.id);
    const locked = a.modulo === "pago" && !state.pago;
    return `
      <div class="lesson-row ${done ? "done":""} ${locked ? "locked":""}" data-lesson="${a.id}" data-locked="${locked}">
        <div class="lesson-badge-num">${done ? "✓" : a.id}</div>
        <div style="flex:1;">
          <div style="font-weight:600;">${a.titulo}</div>
          <div style="font-size:0.8rem;color:var(--cinza);">${a.duracao} · +${a.xp} XP</div>
        </div>
        ${locked ? `<span style="font-size:1.1rem;">🔒</span>` : `<span style="color:var(--rosa-forte);">→</span>`}
      </div>
    `;
  }

  const quizGratisDone = state.quizzesAprovados.includes("gratis");
  const quizPagoDone = state.quizzesAprovados.includes("pago");
  const gratisCompletas = gratis.every(a => state.concluidas.includes(a.id));
  const pagoCompletas = pago.every(a => state.concluidas.includes(a.id));

  return `
    ${headerBlock("Trilha de aprendizado", "Cursos & Módulos", "Avance aula por aula. Cada aula concluída soma XP e te aproxima do certificado.")}

    <div class="card" style="margin-bottom:24px;">
      <div class="eyebrow">Módulo 1 · Gratuito</div>
      <h3 class="font-display" style="margin:4px 0 14px;">Fundamentos de Lash Designer</h3>
      ${gratis.map(row).join("")}
      <div style="margin-top:14px;padding:14px 16px;border-radius:14px;background:${quizGratisDone ? '#F2F8EC':'var(--nude)'};display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <strong>Quiz de fixação</strong>
          <div style="font-size:0.82rem;color:var(--cinza);">+100 XP ao acertar</div>
        </div>
        <button class="btn ${quizGratisDone ? 'btn-outline':'btn-primary'}" data-quiz="gratis" ${!gratisCompletas ? "disabled":""}>
          ${quizGratisDone ? "Refazer quiz" : "Fazer quiz"}
        </button>
      </div>
    </div>

    <div class="card">
      <div class="eyebrow">Módulo 2 · Formação Profissional Completa ${!state.pago ? "🔒":""}</div>
      <h3 class="font-display" style="margin:4px 0 14px;">Técnica Avançada & Negócio</h3>
      ${pago.map(row).join("")}
      <div style="margin-top:14px;padding:14px 16px;border-radius:14px;background:${quizPagoDone ? '#F2F8EC':'var(--nude)'};display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <strong>Quiz final da Formação</strong>
          <div style="font-size:0.82rem;color:var(--cinza);">+100 XP ao acertar</div>
        </div>
        <button class="btn ${quizPagoDone ? 'btn-outline':'btn-primary'}" data-quiz="pago" ${!state.pago || !pagoCompletas ? "disabled":""}>
          ${quizPagoDone ? "Refazer quiz" : "Fazer quiz"}
        </button>
      </div>
      ${!state.pago ? `<button class="btn btn-gold" style="margin-top:16px;" id="btn-upsell-cursos">Liberar Formação Completa</button>` : ""}
    </div>
  `;
}

function attachCursosEvents(){
  document.querySelectorAll("[data-lesson]").forEach(row=>{
    row.addEventListener("click", ()=>{
      if(row.dataset.locked === "true"){ openUpsellModal(); return; }
      navigate(`aula/${row.dataset.lesson}`);
    });
  });
  document.querySelectorAll("[data-quiz]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      if(btn.disabled) return;
      openQuizModal(btn.dataset.quiz);
    });
  });
  const upsell = document.getElementById("btn-upsell-cursos");
  if(upsell) upsell.addEventListener("click", ()=> openUpsellModal());
}

/* ---------------- AULA ---------------- */
// Aulas pagas: o conteúdo NÃO está em js/data.js — ele vem do servidor
// (/api/aula) após verificação do pagamento. Sem acesso verificado, a aula
// mostra só o cadeado e o botão de liberação.
function viewAula(idStr){
  const id = parseInt(idStr, 10);
  const aula = COURSE_DATA.aulas.find(a => a.id === id);
  if(!aula) return `<p>Aula não encontrada.</p>`;

  if(aula.modulo === "pago" && !state.pago){
    setTimeout(()=> openUpsellModal(), 50);
    return `
      <button class="btn btn-outline" style="margin-bottom:18px;" onclick="navigate('cursos')">← Voltar aos cursos</button>
      <div class="card">
        <div class="eyebrow">Formação Completa · Aula ${aula.id}</div>
        <h1 class="font-display" style="font-size:1.5rem;margin:6px 0 8px;">${aula.titulo}</h1>
        <p style="color:var(--cinza);">${aula.resumo}</p>
        <p>Esta aula faz parte da <strong>Formação Profissional Completa</strong>. Libere o acesso para ver o conteúdo.</p>
        <button class="btn btn-gold" onclick="openUpsellModal()">Liberar Formação Completa — R$ 97,00</button>
      </div>
    `;
  }

  const idx = COURSE_DATA.aulas.findIndex(a=>a.id===id);
  const anterior = COURSE_DATA.aulas[idx-1];
  const proxima = COURSE_DATA.aulas[idx+1];
  const done = state.concluidas.includes(id);

  const corpoAula = aula.modulo === "pago"
    ? `<div id="conteudo-aula-paga"><p style="color:var(--cinza);">Carregando conteúdo da aula...</p></div>`
    : `
      ${aula.conteudo.map(p => `<p style="line-height:1.75;">${p}</p>`).join("")}

      ${aula.pontosChave ? `
        <div style="background:var(--nude);border-radius:14px;padding:16px 18px;margin-top:18px;">
          <strong>Pontos-chave</strong>
          <ul style="margin:8px 0 0;padding-left:20px;">
            ${aula.pontosChave.map(p=>`<li style="margin-bottom:4px;">${p}</li>`).join("")}
          </ul>
        </div>
      ` : ""}

      ${aula.hasCatalog ? `
        <div class="lash-divider"><div class="line"></div><span>✦</span><div class="line"></div></div>
        <div class="eyebrow">Demonstração animada</div>
        <h3 class="font-display" style="margin:6px 0 2px;">Veja a aplicação de cada modelo</h3>
        <p style="color:var(--cinza);font-size:0.9rem;margin-top:0;">Toque em "Repetir animação" para ver de novo a aplicação de cada técnica.</p>
        ${renderLashCatalogGrid()}
        <div style="margin-top:20px;">
          <button class="btn btn-outline" onclick="navigate('mapeamentos')">Ver Catálogo de Cílios completo →</button>
        </div>
      ` : ""}
    `;

  return `
    <button class="btn btn-outline" style="margin-bottom:18px;" onclick="navigate('cursos')">← Voltar aos cursos</button>
    <div class="eyebrow">${aula.modulo === "pago" ? "Formação Completa" : "Módulo Gratuito"} · Aula ${aula.id}</div>
    <h1 class="font-display" style="font-size:1.9rem;margin:6px 0 4px;">${aula.titulo}</h1>
    <p style="color:var(--cinza);">${aula.duracao} · +${aula.xp} XP ao concluir</p>
    <div class="lash-divider"><div class="line"></div><span>✦</span><div class="line"></div></div>

    <div class="card" style="margin-bottom:20px;">
      <p style="font-style:italic;color:var(--rosa-forte);margin-top:0;">${aula.resumo}</p>
      ${corpoAula}
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
      <div>${anterior ? `<button class="btn btn-outline" data-nav-aula="${anterior.id}">← Aula anterior</button>` : "<span></span>"}</div>
      <button class="btn ${done ? 'btn-outline':'btn-gold'}" id="btn-concluir-aula" ${done || aula.modulo === "pago" ? "disabled":""}>
        ${done ? "Aula concluída ✓" : `Concluir aula (+${aula.xp} XP)`}
      </button>
      <div>${proxima ? `<button class="btn btn-primary" data-nav-aula="${proxima.id}" id="btn-proxima">Próxima aula →</button>` : "<span></span>"}</div>
    </div>
  `;
}

function attachAulaEvents(idStr){
  const id = parseInt(idStr, 10);
  const aulaAtual = COURSE_DATA.aulas.find(a=>a.id===id);
  if(aulaAtual && aulaAtual.modulo === "pago" && state.pago){
    carregarConteudoAulaPaga(id);
  }
  const btnConcluir = document.getElementById("btn-concluir-aula");
  if(btnConcluir){
    btnConcluir.addEventListener("click", ()=>{
      const aula = COURSE_DATA.aulas.find(a=>a.id===id);
      if(!state.concluidas.includes(id)){
        state.concluidas.push(id);
        saveState();
        addXP(aula.xp);
        render();
      }
    });
  }
  document.querySelectorAll("[data-nav-aula]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const targetId = parseInt(btn.dataset.navAula,10);
      const target = COURSE_DATA.aulas.find(a=>a.id===targetId);
      if(target.modulo === "pago" && !state.pago){ openUpsellModal(); return; }
      navigate(`aula/${targetId}`);
    });
  });
}

// Busca o conteúdo de uma aula paga no servidor (com o ID do pagamento).
// O botão "Concluir aula" só é liberado depois que o conteúdo carrega.
async function carregarConteudoAulaPaga(id){
  const container = document.getElementById("conteudo-aula-paga");
  const btnConcluir = document.getElementById("btn-concluir-aula");
  if(!container) return;
  const aula = COURSE_DATA.aulas.find(a=>a.id===id);
  const paymentId = getPaymentId();
  if(!paymentId){
    container.innerHTML = `
      <p>Não foi possível confirmar seu pagamento. Libere a Formação novamente para continuar.</p>
      <button class="btn btn-gold" onclick="openUpsellModal()">Liberar Formação Completa — R$ 97,00</button>`;
    return;
  }
  try{
    const r = await fetch(`/api/aula?id=${id}&paymentId=${encodeURIComponent(paymentId)}`);
    const dados = await r.json();
    if(!r.ok || !dados.ok){
      state.pago = false; clearPaymentId(); saveState();
      container.innerHTML = `
        <p>Seu pagamento não foi confirmado. Se você já pagou, aguarde a confirmação do Pix e recarregue a página.</p>
        <button class="btn btn-gold" onclick="openUpsellModal()">Liberar Formação Completa — R$ 97,00</button>`;
      return;
    }
    container.innerHTML = `
      ${dados.conteudo.map(p => `<p style="line-height:1.75;">${escapeHtml(p)}</p>`).join("")}
      ${dados.pontosChave ? `
        <div style="background:var(--nude);border-radius:14px;padding:16px 18px;margin-top:18px;">
          <strong>Pontos-chave</strong>
          <ul style="margin:8px 0 0;padding-left:20px;">
            ${dados.pontosChave.map(p=>`<li style="margin-bottom:4px;">${escapeHtml(p)}</li>`).join("")}
          </ul>
        </div>
      ` : ""}
      ${aula.hasCalculator ? `
        <div style="margin-top:20px;">
          <button class="btn btn-outline" onclick="navigate('mapeamentos')">Abrir Calculadora de Secagem de Cola →</button>
        </div>
      ` : ""}
    `;
    if(btnConcluir && !state.concluidas.includes(id)) btnConcluir.disabled = false;
  }catch(e){
    container.innerHTML = `<p style="color:var(--cinza);">Não foi possível carregar a aula agora. Verifique sua conexão e recarregue a página.</p>`;
  }
}

/* ---------------- MAPEAMENTOS (Catálogo + Calculadora) ---------------- */
function viewMapeamentos(){
  return `
    ${headerBlock("Ferramentas da profissional", "Mapeamentos", "Catálogo de técnicas e calculadora de secagem de cola — suas ferramentas de consulta rápida no dia a dia.")}

    <div class="card" style="margin-bottom:24px;">
      <h3 class="font-display" style="margin-top:0;">Catálogo de Cílios</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin-top:14px;">
        ${COURSE_DATA.catalogo.map(c => `
          <div class="catalog-card">
            ${buildLashIllustration(ICONE_PARA_ILUSTRACAO[c.icone] || "fio-a-fio", { caption:false })}
            <div style="font-weight:700;font-family:'Playfair Display',serif;font-size:1.05rem;margin:12px 0 6px;">${c.tipo}</div>
            <div style="font-size:0.85rem;color:var(--cinza);margin-bottom:10px;">${c.proporcao}</div>
            <div style="margin-bottom:8px;"><strong style="font-size:0.8rem;">Espessura:</strong> <span style="font-size:0.85rem;">${c.espessura}</span></div>
            <div style="margin-bottom:8px;">
              <strong style="font-size:0.8rem;">Curvaturas:</strong>
              ${c.curvaturasIndicadas.map(cv=>`<span class="curve-pill">${cv}</span>`).join("")}
            </div>
            <div style="margin-bottom:8px;"><strong style="font-size:0.8rem;">Efeito:</strong> <span style="font-size:0.85rem;">${c.efeito}</span></div>
            <div style="font-size:0.85rem;color:var(--rosa-forte);"><strong>Indicado para:</strong> ${c.indicadoPara}</div>
          </div>
        `).join("")}
      </div>
    </div>

    <div class="card">
      <h3 class="font-display" style="margin-top:0;">Calculadora de Secagem de Cola</h3>
      <p style="color:var(--cinza);">Informe a umidade e a temperatura do ambiente para estimar o tempo de cura ideal.</p>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin:16px 0;">
        <div style="flex:1;min-width:160px;">
          <label style="font-size:0.85rem;font-weight:600;">Umidade relativa (%)</label>
          <input type="number" id="input-umidade" min="0" max="100" value="50" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid rgba(34,28,26,0.15);margin-top:6px;">
        </div>
        <div style="flex:1;min-width:160px;">
          <label style="font-size:0.85rem;font-weight:600;">Temperatura (°C)</label>
          <input type="number" id="input-temp" min="0" max="45" value="22" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid rgba(34,28,26,0.15);margin-top:6px;">
        </div>
      </div>
      <button class="btn btn-primary" id="btn-calcular">Calcular secagem ideal</button>
      <div id="resultado-calculadora" style="margin-top:18px;"></div>
    </div>
  `;
}

function attachMapeamentosEvents(){
  const btn = document.getElementById("btn-calcular");
  if(!btn) return;
  btn.addEventListener("click", ()=>{
    const umidade = parseFloat(document.getElementById("input-umidade").value) || 0;
    const temp = parseFloat(document.getElementById("input-temp").value) || 0;
    const resultado = calcularSecagem(umidade, temp);
    document.getElementById("resultado-calculadora").innerHTML = `
      <div style="background:var(--nude);border-radius:14px;padding:18px;">
        <div class="eyebrow">Resultado estimado</div>
        <div class="font-display" style="font-size:1.6rem;margin:6px 0;">${resultado.tempo}</div>
        <p style="margin:0;color:var(--cinza);">${resultado.mensagem}</p>
      </div>
    `;
  });
}

function calcularSecagem(umidade, temp){
  // Faixa ideal: 40-60% umidade, 20-24°C
  const umidadeIdeal = umidade >= 40 && umidade <= 60;
  const tempIdeal = temp >= 20 && temp <= 24;

  if(umidadeIdeal && tempIdeal){
    return { tempo: "0.5 a 1 segundo", mensagem: "Ambiente dentro da faixa ideal — cura rápida e uniforme. Ótimo para volumes e trabalhos de precisão." };
  }
  if(umidade < 40){
    return { tempo: "2 a 3 segundos (ou mais)", mensagem: "Ar seco: a cura será mais lenta. Considere usar um umidificador próximo à estação de trabalho." };
  }
  if(umidade > 60){
    return { tempo: "Menos de 0.5 segundo", mensagem: "Ar muito úmido: a cola cura rápido demais e pode 'flowerar' (esbranquiçar). Reduza a umidade do ambiente se possível." };
  }
  if(temp < 20){
    return { tempo: "1.5 a 2 segundos", mensagem: "Ambiente frio: a reação química fica mais lenta. Aqueça levemente o espaço de trabalho." };
  }
  return { tempo: "1 a 1.5 segundo", mensagem: "Temperatura acima do ideal: fique atenta ao ressecamento precoce da cola no pote." };
}

/* ---------------- EXTRAS (loja + carrinho) ---------------- */
function viewExtras(){
  const cards = COURSE_DATA.extras.map(extra => {
    const owned = possuiExtra(extra.id);
    const temConteudo = !!(extra.capitulos && extra.capitulos.length);

    // Todos os extras são pagos separadamente — nenhum é bônus.
    let acaoHtml = "";
    if(owned){
      acaoHtml = temConteudo
        ? `<button class="btn btn-primary" data-abrir-extra="${extra.id}" style="width:100%;">Ler agora →</button>`
        : `<span style="color:var(--rosa-forte);font-weight:600;font-size:0.85rem;">✓ Adquirido — conteúdo em breve</span>`;
    } else {
      acaoHtml = `
        <label style="display:flex;align-items:center;gap:8px;font-size:0.85rem;cursor:pointer;">
          <input type="checkbox" data-select-extra="${extra.id}" ${carrinhoExtras.has(extra.id) ? "checked":""}>
          Adicionar ao carrinho
        </label>
      `;
    }

    const precoTag = `<span class="font-display" style="font-size:1.3rem;color:var(--rosa-forte);">${formatarPreco(extra.precoAvulso)}</span>`;

    return `
      <div class="card" style="display:flex;flex-direction:column;gap:10px;">
        <div class="eyebrow">${extra.tipo === "ebook" ? "E-book" : "Material para imprimir"}</div>
        <h3 class="font-display" style="margin:0;font-size:1.1rem;">${extra.nome}</h3>
        <p style="color:var(--cinza);font-size:0.88rem;flex:1;margin:0;">${extra.resumo}</p>
        ${precoTag}
        <div style="margin-top:6px;">${acaoHtml}</div>
      </div>
    `;
  }).join("");

  const totalCarrinho = [...carrinhoExtras].reduce((sum,id)=>{
    const e = COURSE_DATA.extras.find(x=>x.id===id);
    return sum + (e ? e.precoAvulso : 0);
  }, 0);

  return `
    ${headerBlock("Loja da Academy", "Extras", "Materiais complementares para acelerar seus resultados como Lash Designer.")}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;${carrinhoExtras.size ? "margin-bottom:90px;":""}">
      ${cards}
    </div>
    ${carrinhoExtras.size ? `
      <div style="position:sticky;bottom:16px;background:var(--preto);color:var(--branco);border-radius:16px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;box-shadow:0 8px 24px rgba(0,0,0,0.25);">
        <div>${carrinhoExtras.size} ${carrinhoExtras.size===1 ? "item":"itens"} no carrinho — <strong>${formatarPreco(totalCarrinho)}</strong></div>
        <button class="btn btn-gold" id="btn-finalizar-carrinho">Finalizar compra →</button>
      </div>
    ` : ""}
  `;
}

function attachExtrasEvents(){
  document.querySelectorAll("[data-select-extra]").forEach(chk=>{
    chk.addEventListener("change", ()=>{
      const id = chk.dataset.selectExtra;
      if(chk.checked) carrinhoExtras.add(id); else carrinhoExtras.delete(id);
      render();
    });
  });
  document.querySelectorAll("[data-abrir-extra]").forEach(btn=>{
    btn.addEventListener("click", ()=> navigate(`extra/${btn.dataset.abrirExtra}`));
  });
  const btnFinalizar = document.getElementById("btn-finalizar-carrinho");
  if(btnFinalizar){
    btnFinalizar.addEventListener("click", ()=>{
      openCheckoutModal({ incluirFormacao: false, extraIdsPreSelecionados: [...carrinhoExtras] });
    });
  }
}

function viewExtraDetalhe(id){
  const extra = COURSE_DATA.extras.find(e => e.id === id);
  if(!extra) return `<p>Item não encontrado.</p>`;

  if(!possuiExtra(id)){
    return `
      <button class="btn btn-outline" style="margin-bottom:18px;" onclick="navigate('extras')">← Voltar aos Extras</button>
      <div class="card">
        <p>Você ainda não adquiriu <strong>${extra.nome}</strong>.</p>
        <button class="btn btn-gold" onclick="navigate('extras')">Ver na loja de Extras</button>
      </div>
    `;
  }

  if(!extra.capitulos || !extra.capitulos.length){
    return `
      <button class="btn btn-outline" style="margin-bottom:18px;" onclick="navigate('extras')">← Voltar aos Extras</button>
      <div class="card"><p>Conteúdo em preparação — em breve disponível aqui.</p></div>
    `;
  }

  return `
    <button class="btn btn-outline" style="margin-bottom:18px;" onclick="navigate('extras')">← Voltar aos Extras</button>
    ${headerBlock("E-book", extra.nome, extra.resumo)}
    <div class="card" id="extra-print">
      ${extra.capitulos.map(cap => `
        <h3 class="font-display" style="margin:18px 0 8px;">${cap.titulo}</h3>
        ${cap.paragrafos.map(p=>`<p style="line-height:1.75;">${p}</p>`).join("")}
      `).join("")}
      ${extra.checklist ? `
        <div style="background:var(--nude);border-radius:14px;padding:16px 18px;margin-top:18px;">
          <strong>Checklist rápido</strong>
          <ul style="margin:8px 0 0;padding-left:20px;">
            ${extra.checklist.map(i=>`<li style="margin-bottom:4px;">${i}</li>`).join("")}
          </ul>
        </div>
      ` : ""}
    </div>
    <div class="no-print" style="margin-top:16px;">
      <button class="btn btn-primary" onclick="window.print()">Imprimir / Salvar em PDF</button>
    </div>
  `;
}

function attachExtraDetalheEvents(){
  // sem eventos adicionais por enquanto — navegação usa onclick inline (mesmo padrão de viewAula)
}

/* ---------------- CONQUISTAS ---------------- */
function viewConquistas(){
  const nivel = getNivel(state.xp);
  const nivelIndex = COURSE_DATA.niveis.findIndex(n => n.nome === nivel.nome);
  const proximoNivel = COURSE_DATA.niveis[nivelIndex+1];
  const pctNivel = proximoNivel ? ((state.xp - nivel.min) / (proximoNivel.min - nivel.min)) * 100 : 100;

  return `
    ${headerBlock("Sua evolução", "Minhas Conquistas", "Acompanhe seu XP, nível e medalhas desbloqueadas ao longo da formação.")}

    <div class="card" style="margin-bottom:24px;display:flex;gap:24px;flex-wrap:wrap;align-items:center;">
      <div class="fan-meter" style="width:170px;height:120px;">${fanMeterSVG(nivelIndex)}</div>
      <div style="flex:1;min-width:220px;">
        <div class="eyebrow">Nível atual</div>
        <div class="font-display" style="font-size:1.7rem;">${nivel.nome}</div>
        <div style="margin:10px 0 6px;">${progressBar(pctNivel)}</div>
        <div style="font-size:0.82rem;color:var(--cinza);">
          ${proximoNivel ? `${state.xp} / ${proximoNivel.min} XP para virar <strong>${proximoNivel.nome}</strong>` : "Nível máximo atingido — Master Lash Designer!"}
        </div>
      </div>
    </div>

    <div class="card">
      <h3 class="font-display" style="margin-top:0;">Medalhas</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:14px;margin-top:14px;">
        ${COURSE_DATA.badges.map(b=>{
          const unlocked = state.badges.includes(b.id);
          return `
            <div class="badge-tile ${unlocked ? "":"locked"}">
              <span class="badge-emoji">${b.icone}</span>
              <div style="font-weight:600;font-size:0.88rem;">${b.nome}</div>
              <div style="font-size:0.72rem;color:var(--cinza);margin-top:2px;">${b.descricao}</div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

/* ---------------- PERFIL / CERTIFICADO ---------------- */
function viewPerfil(){
  const podeEmitir = cursoCompletoPago();
  return `
    ${headerBlock("Sua identidade na plataforma", "Perfil & Certificado", "Edite seu nome de exibição e emita seu certificado ao concluir a Formação Completa.")}

    <div class="card" style="margin-bottom:24px;max-width:460px;">
      <h3 class="font-display" style="margin-top:0;">Dados do perfil</h3>
      <label style="font-size:0.85rem;font-weight:600;">Nome de exibição</label>
      <input id="input-nome" type="text" value="${escapeHtml(state.perfil.nome)}" style="width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid rgba(34,28,26,0.15);margin:8px 0 14px;">
      <button class="btn btn-primary" id="btn-salvar-perfil">Salvar perfil</button>
      <p style="font-size:0.8rem;color:var(--cinza);margin:12px 0 0;">O nome que aparece no certificado é o do seu cadastro (abaixo), informado no checkout — não o nome de exibição.</p>
    </div>

    <div class="card" style="margin-bottom:24px;max-width:460px;">
      <h3 class="font-display" style="margin-top:0;">Seu cadastro e acesso</h3>
      <p style="font-size:0.88rem;color:var(--cinza);margin-top:0;">Dados registrados no checkout e confirmados no pagamento. Para alterar o nome ou o e-mail do cadastro, fale com o suporte.</p>
      <div style="font-size:0.92rem;line-height:2;">
        <div><strong>Nome no cadastro:</strong> ${state.perfil.nomeCadastro ? escapeHtml(state.perfil.nomeCadastro) : "—"}</div>
        <div><strong>E-mail:</strong> ${state.perfil.email ? escapeHtml(state.perfil.email) : "—"}</div>
        <div><strong>Nº do pagamento (ID):</strong> ${getPaymentId() ? `<span style="font-family:'JetBrains Mono',monospace;font-size:0.85rem;">${escapeHtml(getPaymentId())}</span>` : "—"}</div>
      </div>
      ${getPaymentId() ? `<p style="font-size:0.8rem;color:var(--cinza);margin:12px 0 0;">Guarde esse número: ele é a sua chave de acesso. Se trocar de aparelho, informe o ID do pagamento ao suporte para recuperar o acesso.</p>` : ""}
    </div>

    <div class="card">
      <h3 class="font-display" style="margin-top:0;">Certificado Oficial</h3>
      ${podeEmitir ? `
        <p>Parabéns! Você concluiu a Formação Profissional Completa e está apta a emitir seu certificado.</p>
        <button class="btn btn-gold" id="btn-emitir-certificado">Emitir Certificado</button>
      ` : `
        <p style="color:var(--cinza);">Para liberar seu certificado, conclua todas as aulas da <strong>Formação Profissional Completa</strong> e seja aprovada no quiz final.</p>
        <ul style="color:var(--cinza);font-size:0.9rem;">
          <li>${state.pago ? "✅" : "⬜"} Acesso à Formação Completa liberado</li>
          <li>${COURSE_DATA.aulas.filter(a=>a.modulo==="pago").every(a=>state.concluidas.includes(a.id)) ? "✅" : "⬜"} Todas as aulas pagas concluídas</li>
          <li>${state.quizzesAprovados.includes("pago") ? "✅" : "⬜"} Aprovação no quiz final</li>
        </ul>
      `}

      ${state.certificado ? renderCertificado() : ""}
    </div>
  `;
}

function renderCertificado(){
  // O certificado usa o nome do cadastro (confirmado no pagamento);
  // sem cadastro, usa o nome de exibição.
  const nomeCertificado = state.perfil.nomeCadastro || state.perfil.nome;
  return `
    <div class="lash-divider"><div class="line"></div><span>✦</span><div class="line"></div></div>
    <div class="certificate" id="certificado-print">
      <div style="text-align:center;">
        <div class="eyebrow" style="letter-spacing:0.3em;">Lash Academy</div>
        <h2 class="font-display" style="font-size:1.6rem;margin:14px 0 2px;">Certificado de Conclusão</h2>
        <div style="font-size:0.95rem;color:var(--cinza);margin-bottom:22px;">Formação Profissional em Lash Designer</div>

        <p style="font-size:0.95rem;">Certificamos que</p>
        <div class="font-display" style="font-size:1.9rem;margin:6px 0 6px;color:var(--rosa-forte);">${escapeHtml(nomeCertificado)}</div>
        <p style="font-size:0.95rem;max-width:480px;margin:0 auto 22px;">
          concluiu com aproveitamento a Formação Profissional Completa em Lash Designer,
          com carga horária de <strong>40 horas</strong>, contemplando técnicas de mapeamento,
          isolamento, aplicação, manutenção e precificação.
        </div>

        <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:36px;flex-wrap:wrap;gap:20px;">
          <div style="text-align:left;font-size:0.78rem;color:var(--cinza);">
            <div>Código de autenticidade</div>
            <div style="font-weight:700;color:var(--preto);">${state.certificado.codigo}</div>
            <div style="margin-top:6px;">Emitido em ${state.certificado.data}</div>
          </div>

          ${qrDecorativoSVG(state.certificado.codigo)}

          <div style="text-align:center;">
            <div style="font-family:'Playfair Display',serif;font-style:italic;font-size:1.1rem;border-bottom:1px solid var(--preto);padding:0 24px 4px;">Elite Digital IA</div>
            <div style="font-size:0.72rem;color:var(--cinza);margin-top:4px;">Conteúdo criado e estruturado pela Elite Digital IA</div>
          </div>
        </div>
      </div>
    </div>
    <div class="no-print" style="margin-top:16px;">
      <button class="btn btn-primary" onclick="window.print()">Imprimir / Salvar em PDF</button>
    </div>
  `;
}

function qrDecorativoSVG(seed){
  // Padrão pseudo-aleatório decorativo baseado no código — não é um QR code escaneável.
  let hash = 0;
  for(let i=0;i<seed.length;i++){ hash = (hash*31 + seed.charCodeAt(i)) >>> 0; }
  const size = 7;
  let cells = "";
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      hash = (hash * 1103515245 + 12345) >>> 0;
      if((hash >> 16) % 2 === 0){
        cells += `<rect x="${x*8}" y="${y*8}" width="7" height="7" fill="#221C1A"/>`;
      }
    }
  }
  return `<svg width="60" height="60" viewBox="0 0 56 56" style="flex-shrink:0;">${cells}</svg>`;
}

function attachPerfilEvents(){
  const btnSalvar = document.getElementById("btn-salvar-perfil");
  if(btnSalvar){
    btnSalvar.addEventListener("click", ()=>{
      const nome = document.getElementById("input-nome").value.trim();
      state.perfil.nome = nome || "";
      saveState();
      showToast("Perfil atualizado");
      render();
    });
  }
  const btnEmitir = document.getElementById("btn-emitir-certificado");
  if(btnEmitir){
    btnEmitir.addEventListener("click", ()=>{
      const codigo = gerarCodigoAutenticidade();
      const data = new Date().toLocaleDateString("pt-BR");
      state.certificado = { codigo, data };
      saveState();
      unlockBadge("certificado");
      render();
    });
  }
}

function gerarCodigoAutenticidade(){
  const rand = Math.random().toString(36).slice(2,8).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  return `LA-${ts}-${rand}`;
}

/* ---------------- MODAL: Checkout unificado (Formação + Extras) + Pix real ----------------
   openCheckoutModal({ incluirFormacao, extraIdsPreSelecionados })
   - incluirFormacao (default true): inclui a Formação Profissional Completa no carrinho
   - extraIdsPreSelecionados: array de ids de COURSE_DATA.extras já marcados ao abrir
   openUpsellModal() continua existindo como atalho para o fluxo de upsell da Formação. */
function openCheckoutModal(opts){
  opts = opts || {};
  const incluirFormacao = opts.incluirFormacao !== false;
  const selecaoExtras = new Set(opts.extraIdsPreSelecionados || []);

  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.id = "checkout-overlay";

  let pollTimer = null;

  const precoFormacao = COURSE_DATA.formacao.preco;

  function extrasCompraveis(){
    return COURSE_DATA.extras.filter(e => !possuiExtra(e.id));
  }
  function calcularTotal(){
    let total = incluirFormacao ? precoFormacao : 0;
    selecaoExtras.forEach(id=>{
      const e = COURSE_DATA.extras.find(x=>x.id===id);
      if(e) total += e.precoAvulso;
    });
    return total;
  }

  function stopPolling(){ if(pollTimer){ clearInterval(pollTimer); pollTimer = null; } }
  function fechar(){ stopPolling(); overlay.remove(); }

  function paintIntro(){
    const nomeAtual = (state.perfil.nome && state.perfil.nome !== "Sua Aluna") ? state.perfil.nome : "";
    const emailAtual = state.perfil.email || "";
    const compraveis = extrasCompraveis();
    const total = calcularTotal();
    const totalFormatado = formatarPreco(total);
    const precoFormacaoFormatado = formatarPreco(precoFormacao);

    overlay.innerHTML = `
      <div class="modal-box" style="max-width:480px;max-height:88vh;overflow:auto;">
        <button class="modal-close" aria-label="Fechar">✕</button>
        ${incluirFormacao ? `
          <div class="eyebrow">Você domina a teoria!</div>
          <h2 class="font-display" style="margin:8px 0 14px;">Libere a Formação Profissional Completa</h2>
          <p style="color:var(--cinza);line-height:1.6;">
            Isolamento perfeito, química da cola para retenção de 30 dias, mapeamentos avançados
            e <strong>certificado oficial</strong> de 40h.
          </p>
        ` : `
          <div class="eyebrow">Seu carrinho</div>
          <h2 class="font-display" style="margin:8px 0 14px;">Finalizar compra</h2>
        `}

        <div style="background:var(--nude);border-radius:14px;padding:16px 18px;margin-bottom:18px;">
          ${incluirFormacao ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
              <span>${COURSE_DATA.formacao.descricao}</span>
              <span style="text-align:right;white-space:nowrap;">
                <strong>${precoFormacaoFormatado}</strong>
              </span>
            </div>
          ` : ""}

          ${compraveis.map(e => `
            <label style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;padding-top:10px;border-top:1px dashed rgba(34,28,26,0.15);cursor:pointer;">
              <span style="display:flex;align-items:center;gap:8px;">
                <input type="checkbox" data-modal-extra="${e.id}" ${selecaoExtras.has(e.id) ? "checked":""}>
                ${e.nome}
              </span>
              <strong style="white-space:nowrap;">+ ${formatarPreco(e.precoAvulso)}</strong>
            </label>
          `).join("")}

          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:14px;padding-top:12px;border-top:1.5px solid var(--preto);">
            <span style="font-weight:700;">Total</span>
            <span class="font-display" style="font-size:1.7rem;color:var(--rosa-forte);">${totalFormatado}</span>
          </div>
          <div style="font-size:0.78rem;color:var(--cinza);margin-top:4px;">pagamento único via Pix · acesso liberado na hora</div>
        </div>

        <label style="font-size:0.85rem;font-weight:600;display:block;margin-bottom:6px;">
          Seu nome completo ${incluirFormacao ? `<span style="font-weight:400;color:var(--cinza);">(vai aparecer no seu certificado)</span>` : ""}
        </label>
        <input id="input-nome-checkout" type="text" placeholder="Digite seu nome completo aqui"
               value="${escapeHtml(nomeAtual)}"
               style="width:100%;padding:12px 14px;border-radius:10px;border:1.5px solid rgba(34,28,26,0.15);margin-bottom:12px;font-size:0.95rem;">

        <label style="font-size:0.85rem;font-weight:600;display:block;margin-bottom:6px;">
          Seu e-mail <span style="font-weight:400;color:var(--cinza);">(para o seu cadastro e contato sobre o curso)</span>
        </label>
        <input id="input-email-checkout" type="email" placeholder="voce@email.com"
               value="${escapeHtml(emailAtual)}"
               style="width:100%;padding:12px 14px;border-radius:10px;border:1.5px solid rgba(34,28,26,0.15);margin-bottom:18px;font-size:0.95rem;">

        <button class="btn btn-gold" id="btn-gerar-pix" style="width:100%;" ${total <= 0 ? "disabled" : ""}>
          Pagar ${totalFormatado} com Pix →
        </button>
        <p style="font-size:0.72rem;color:var(--cinza);margin-top:10px;text-align:center;">
          Seu acesso é liberado automaticamente após a confirmação do Pix.
        </p>
        <p style="font-size:0.72rem;color:var(--cinza);margin-top:6px;text-align:center;">
          Ao pagar, você concorda com os <a href="#/garantia" id="link-termos-checkout" style="color:var(--rosa-forte);">Termos de Uso e a Política de Privacidade</a>.
        </p>
      </div>
    `;

    overlay.querySelector(".modal-close").addEventListener("click", fechar);
    overlay.querySelectorAll("[data-modal-extra]").forEach(chk=>{
      chk.addEventListener("change", ()=>{
        const id = chk.dataset.modalExtra;
        if(chk.checked) selecaoExtras.add(id); else selecaoExtras.delete(id);
        paintIntro(); // repinta com o novo total
      });
    });
    overlay.querySelector("#btn-gerar-pix").addEventListener("click", () => {
      const nomeInput = overlay.querySelector("#input-nome-checkout");
      const nome = (nomeInput.value || "").trim();
      if(!nome){
        nomeInput.style.borderColor = "var(--rosa-forte)";
        nomeInput.focus();
        showToast("Digite seu nome completo para continuar");
        return;
      }
      const emailInput = overlay.querySelector("#input-email-checkout");
      const email = (emailInput.value || "").trim();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
        emailInput.style.borderColor = "var(--rosa-forte)";
        emailInput.focus();
        showToast("Digite um e-mail válido para continuar");
        return;
      }
      // Cadastro: nome e e-mail vão para o servidor junto com o pagamento
      // (create-pix registra no Mercado Pago) e valem para o certificado.
      state.perfil.nome = nome;
      state.perfil.email = email;
      saveState();
      gerarPix();
    });
    overlay.querySelector("#link-termos-checkout").addEventListener("click", fechar);
  }

  function paintCarregando(){
    overlay.innerHTML = `
      <div class="modal-box" style="text-align:center;">
        <button class="modal-close" aria-label="Fechar">✕</button>
        <div class="eyebrow">Gerando cobrança</div>
        <h2 class="font-display" style="margin:10px 0;">Preparando seu Pix...</h2>
        <p style="color:var(--cinza);">Isso leva só alguns segundos.</p>
      </div>
    `;
    overlay.querySelector(".modal-close").addEventListener("click", fechar);
  }

  function paintErro(msg){
    overlay.innerHTML = `
      <div class="modal-box">
        <button class="modal-close" aria-label="Fechar">✕</button>
        <div class="eyebrow">Não foi possível gerar o Pix</div>
        <h2 class="font-display" style="margin:10px 0;">Ocorreu um erro</h2>
        <p style="color:var(--cinza);line-height:1.6;">${escapeHtml(msg)}</p>
        <button class="btn btn-primary" id="btn-tentar-novamente" style="width:100%;margin-top:10px;">Tentar novamente</button>
      </div>
    `;
    overlay.querySelector(".modal-close").addEventListener("click", fechar);
    overlay.querySelector("#btn-tentar-novamente").addEventListener("click", paintIntro);
  }

  function paintAguardando(pix){
    const totalFormatado = formatarPreco(calcularTotal());
    overlay.innerHTML = `
      <div class="modal-box" style="text-align:center;max-width:420px;">
        <button class="modal-close" aria-label="Fechar">✕</button>
        <div class="eyebrow">Escaneie ou copie o código</div>
        <h2 class="font-display" style="margin:8px 0 4px;">Pague ${totalFormatado} via Pix</h2>
        <p id="status-texto" style="color:var(--cinza);font-size:0.88rem;margin-bottom:16px;">
          <span class="pix-pulse"></span> Aguardando confirmação do pagamento...
        </p>

        <img src="data:image/png;base64,${pix.qr_code_base64}" alt="QR Code Pix" style="width:200px;height:200px;margin:0 auto 16px;border-radius:12px;border:1px solid rgba(34,28,26,0.1);">

        <label style="font-size:0.78rem;font-weight:600;display:block;margin-bottom:6px;">Pix copia e cola</label>
        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <input id="pix-copia-cola" readonly value="${escapeHtml(pix.qr_code)}" style="flex:1;min-width:0;padding:10px 12px;border-radius:10px;border:1.5px solid rgba(34,28,26,0.15);font-size:0.78rem;">
          <button class="btn btn-outline" id="btn-copiar-pix" style="flex-shrink:0;">Copiar</button>
        </div>
        <p style="font-size:0.72rem;color:var(--cinza);">O acesso é liberado automaticamente assim que o pagamento for confirmado — não é preciso fazer nada aqui.</p>
      </div>
    `;
    overlay.querySelector(".modal-close").addEventListener("click", fechar);
    overlay.querySelector("#btn-copiar-pix").addEventListener("click", async ()=>{
      try{
        await navigator.clipboard.writeText(pix.qr_code);
        showToast("Código Pix copiado!");
      }catch(e){
        overlay.querySelector("#pix-copia-cola").select();
        showToast("Selecione e copie o código");
      }
    });

    pollTimer = setInterval(async ()=>{
      try{
        const r = await fetch(`/api/status-pagamento?id=${encodeURIComponent(pix.id)}`);
        const dados = await r.json();
        if(!r.ok){ return; }
        if(dados.status === "approved"){
          stopPolling();
          if(incluirFormacao){
            state.pago = true;
            // Guarda o comprovante (ID do pagamento) para verificar o acesso
            // no servidor nas próximas visitas.
            setPaymentId(pix.id);
            unlockBadge("desbloqueou_formacao");
          }
          const idsLiberados = [...selecaoExtras];
          idsLiberados.forEach(id=>{
            if(!state.extrasComprados.includes(id)) state.extrasComprados.push(id);
          });
          carrinhoExtras.clear();
          saveState();
          // O pagamento acabou de ser criado com nome e e-mail: busca o
          // cadastro confirmado no servidor para o perfil e o certificado.
          sincronizarCadastro();
          paintSucesso();
          render();
        }else if(["rejected","cancelled"].includes(dados.status)){
          stopPolling();
          paintErro("O pagamento foi cancelado ou recusado. Gere um novo Pix para tentar de novo.");
        }
      }catch(e){ /* mantém tentando no próximo intervalo */ }
    }, 4000);
  }

  function paintSucesso(){
    overlay.innerHTML = `
      <div class="modal-box" style="text-align:center;">
        <button class="modal-close" aria-label="Fechar">✕</button>
        <div style="font-size:2.4rem;">🎉</div>
        <h2 class="font-display" style="margin:10px 0;">Pagamento confirmado!</h2>
        <p style="color:var(--cinza);">${incluirFormacao ? "A Formação Profissional Completa já está liberada no seu acesso." : "Seus itens já estão disponíveis na aba Extras."}</p>
        <p style="font-size:0.8rem;color:var(--cinza);">Guarde o comprovante do Pix: o número do pagamento é a sua chave de acesso. Se trocar de aparelho, você recupera o acesso com ele.</p>
        <button class="btn btn-gold" id="btn-fechar-sucesso" style="width:100%;margin-top:16px;">Continuar</button>
      </div>
    `;
    overlay.querySelector(".modal-close").addEventListener("click", fechar);
    overlay.querySelector("#btn-fechar-sucesso").addEventListener("click", fechar);
  }

  async function gerarPix(){
    paintCarregando();
    const total = calcularTotal();
    const itens = [
      ...(incluirFormacao ? ["formacao"] : []),
      ...[...selecaoExtras]
    ];
    try{
      const resp = await fetch("/api/criar-pagamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: state.perfil.nome, email: state.perfil.email, valor: total, itens })
      });
      const dados = await resp.json();
      if(!resp.ok){
        paintErro(dados.error || "Não foi possível gerar a cobrança Pix agora.");
        return;
      }
      paintAguardando(dados);
    }catch(e){
      paintErro("Não foi possível conectar ao servidor de pagamentos. Verifique sua conexão e tente novamente.");
    }
  }

  document.body.appendChild(overlay);
  paintIntro();
  overlay.addEventListener("click", (e)=>{ if(e.target === overlay) fechar(); });
}

// Atalho mantido por compatibilidade — usado em toda a base de código sempre que
// uma aula paga é bloqueada, ou o botão "Liberar Formação Completa" é clicado.
function openUpsellModal(){
  openCheckoutModal({ incluirFormacao: true });
}

/* ---------------- MODAL: Quiz ---------------- */
// Quiz da Formação: as perguntas vêm do servidor após verificação do
// pagamento (não estão mais em js/data.js). O quiz gratuito usa data.js.
async function openQuizModal(moduloKey){
  let quiz = COURSE_DATA.quizzes[moduloKey];
  if(moduloKey === "pago"){
    const paymentId = getPaymentId();
    if(!paymentId || !state.pago){ openUpsellModal(); return; }
    try{
      const r = await fetch(`/api/aula?quiz=pago&paymentId=${encodeURIComponent(paymentId)}`);
      const dados = await r.json();
      if(!r.ok || !dados.ok){
        state.pago = false; clearPaymentId(); saveState();
        openUpsellModal();
        return;
      }
      quiz = dados.quiz;
    }catch(e){
      showToast("Não foi possível carregar o quiz agora. Tente novamente.");
      return;
    }
  }
  let respostas = new Array(quiz.perguntas.length).fill(null);
  let corrigido = false;

  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";

  function renderQuizBody(){
    return `
      <div class="modal-box" style="max-width:560px;max-height:85vh;overflow:auto;">
        <button class="modal-close" aria-label="Fechar">✕</button>
        <div class="eyebrow">Quiz de fixação</div>
        <h2 class="font-display" style="margin:6px 0 16px;">${quiz.titulo}</h2>
        ${quiz.perguntas.map((p, qi)=>`
          <div style="margin-bottom:20px;">
            <p style="font-weight:600;margin-bottom:8px;">${qi+1}. ${p.pergunta}</p>
            ${p.opcoes.map((op, oi)=>{
              let cls = "quiz-option";
              if(respostas[qi] === oi) cls += " selected";
              if(corrigido){
                if(oi === p.correta) cls += " correct";
                else if(respostas[qi] === oi) cls += " wrong";
              }
              return `<button class="${cls}" data-q="${qi}" data-o="${oi}" ${corrigido ? "disabled":""}>${op}</button>`;
            }).join("")}
          </div>
        `).join("")}
        <div id="quiz-feedback"></div>
        ${!corrigido ? `<button class="btn btn-primary" id="btn-corrigir" style="width:100%;">Corrigir respostas</button>` : `<button class="btn btn-gold" id="btn-fechar-quiz" style="width:100%;">Fechar</button>`}
      </div>
    `;
  }

  function paint(){
    overlay.innerHTML = renderQuizBody();
    overlay.querySelector(".modal-close").addEventListener("click", ()=> overlay.remove());
    overlay.querySelectorAll(".quiz-option").forEach(btn=>{
      btn.addEventListener("click", ()=>{
        respostas[parseInt(btn.dataset.q)] = parseInt(btn.dataset.o);
        paint();
      });
    });
    const btnCorrigir = overlay.querySelector("#btn-corrigir");
    if(btnCorrigir){
      btnCorrigir.addEventListener("click", ()=>{
        if(respostas.includes(null)){
          showToast("Responda todas as perguntas antes de corrigir");
          return;
        }
        corrigido = true;
        const acertos = respostas.filter((r,i)=> r === quiz.perguntas[i].correta).length;
        const pctAcerto = acertos / quiz.perguntas.length;
        paint();
        const fb = overlay.querySelector("#quiz-feedback");
        if(pctAcerto >= 0.7){
          fb.innerHTML = `<div style="background:#F2F8EC;border-radius:12px;padding:12px 16px;margin-bottom:14px;">Você acertou ${acertos}/${quiz.perguntas.length}! Quiz aprovado.</div>`;
          if(!state.quizzesAprovados.includes(moduloKey)){
            state.quizzesAprovados.push(moduloKey);
            saveState();
            addXP(100);
          }
        }else{
          fb.innerHTML = `<div style="background:#FBF0F0;border-radius:12px;padding:12px 16px;margin-bottom:14px;">Você acertou ${acertos}/${quiz.perguntas.length}. É preciso 70% para aprovação — revise a aula e tente novamente.</div>`;
        }
      });
    }
    const btnFechar = overlay.querySelector("#btn-fechar-quiz");
    if(btnFechar) btnFechar.addEventListener("click", ()=>{ overlay.remove(); render(); });
  }

  document.body.appendChild(overlay);
  paint();
  overlay.addEventListener("click", (e)=>{ if(e.target === overlay) overlay.remove(); });
}

/* ---------------- Utils ---------------- */
function escapeHtml(str){
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function toggleMobileSidebar(){
  document.getElementById("sidebar").classList.toggle("mobile-open");
}
