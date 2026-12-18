
// ========================================
// YOUTUBE AI STUDIO
// AUTENTICACAO, PROJETOS E 16 AGENTES
// ========================================

const API_URL = "https://youtube-ai-studio-p7lr.onrender.com";

// ========================================
// AUTENTICACAO
// ========================================

const loginScreen = document.getElementById("loginScreen");
const loginForm = document.getElementById("loginForm");
const loginPassword = document.getElementById("loginPassword");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");
const appShell = document.getElementById("appShell");

function abrirPainel() {
  loginScreen.style.display = "none";
  appShell.style.display = "";
  setTimeout(() => carregarProjetosNuvem(), 600);
}

function mostrarLogin() {
  sessionStorage.removeItem("youtubeAIToken");
  appShell.style.display = "none";
  loginScreen.style.display = "flex";
}

if (sessionStorage.getItem("youtubeAIToken")) {
  abrirPainel();
} else {
  mostrarLogin();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const senha = loginPassword.value.trim();

  if (!senha) {
    loginMessage.textContent = "Digite sua senha.";
    return;
  }

  loginButton.disabled = true;
  loginButton.textContent = "Verificando...";
  loginMessage.textContent = "";

  try {
    const resposta = await fetch(`${API_URL}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senha })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(dados.erro || "Não foi possível entrar.");
    }

    if (!dados.token) {
      throw new Error("O servidor não retornou o acesso.");
    }

    sessionStorage.setItem("youtubeAIToken", dados.token);
    loginPassword.value = "";
    abrirPainel();

  } catch (erro) {
    loginMessage.textContent =
      erro.message === "Failed to fetch"
        ? "Não foi possível conectar ao servidor."
        : erro.message;

  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Entrar no sistema";
  }
});

// ========================================
// TEMA CLARO E ESCURO
// ========================================

const root = document.documentElement;
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const themeText = document.getElementById("themeText");

function applyTheme(theme) {
  root.classList.toggle("light", theme === "light");
  themeIcon.textContent = theme === "light" ? "☀" : "☾";
  themeText.textContent = theme === "light" ? "Modo claro" : "Modo escuro";
  localStorage.setItem("youtubeAITheme", theme);
}

applyTheme(localStorage.getItem("youtubeAITheme") || "dark");

themeToggle.addEventListener("click", () => {
  applyTheme(root.classList.contains("light") ? "dark" : "light");
});

// ========================================
// PROJETOS
// ========================================

const modal = document.getElementById("projectModal");
const form = document.getElementById("projectForm");
const projectList = document.getElementById("projectList");
const toast = document.getElementById("toast");

let projects = [];

try {
  projects = JSON.parse(localStorage.getItem("youtubeAIProjects") || "[]");
  if (!Array.isArray(projects)) projects = [];
} catch {
  projects = [];
}

let houveMigracao = false;

projects.forEach(project => {
  if (!project.id) {
    project.id = `projeto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    houveMigracao = true;
  }

  if (!project.planning) project.planning = null;
  if (project.videoApproved === undefined) project.videoApproved = false;
  if (!project.results || typeof project.results !== "object") project.results = {};
});

if (houveMigracao) {
  localStorage.setItem("youtubeAIProjects", JSON.stringify(projects));
}

function salvarProjetos() {
  localStorage.setItem("youtubeAIProjects", JSON.stringify(projects));
  clearTimeout(salvarProjetos.timer);
  salvarProjetos.timer = setTimeout(sincronizarProjetosNuvem, 700);
}

async function sincronizarProjetosNuvem() {
  const token = sessionStorage.getItem("youtubeAIToken");
  if (!token) return;
  try {
    const resposta = await fetch(`${API_URL}/api/projetos`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
      body: JSON.stringify({ projetos })
    });
    if (!resposta.ok) {
      const dados = await resposta.json().catch(() => ({}));
      console.warn("Sincronização na nuvem não concluída:", dados.erro || resposta.status);
    }
  } catch (erro) {
    console.warn("Sem conexão para sincronizar projetos:", erro.message);
  }
}

async function carregarProjetosNuvem() {
  const token = sessionStorage.getItem("youtubeAIToken");
  if (!token) return;
  try {
    const resposta = await fetch(`${API_URL}/api/projetos`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    if (!resposta.ok) return;
    const dados = await resposta.json();
    if (Array.isArray(dados.projetos) && dados.projetos.length) {
      projects = dados.projetos;
      localStorage.setItem("youtubeAIProjects", JSON.stringify(projects));
      if (!projects.some(p => p.id === selectedProjectId)) selectedProjectId = projects[0].id;
      renderProjects();
      if (estaNaPaginaDeAgentes()) renderAgents();
    } else if (projects.length) {
      await sincronizarProjetosNuvem();
    }
  } catch (erro) {
    console.warn("Não foi possível carregar projetos da nuvem:", erro.message);
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 2800);
}

function openModal() {
  modal.classList.remove("hidden");
  document.getElementById("projectName").focus();
}

function closeModal() {
  modal.classList.add("hidden");
}

["newProjectButton", "emptyNewProject"].forEach(id => {
  const button = document.getElementById(id);
  if (button) button.addEventListener("click", openModal);
});

["modalClose", "cancelModal"].forEach(id => {
  const button = document.getElementById(id);
  if (button) button.addEventListener("click", closeModal);
});

modal.addEventListener("click", event => {
  if (event.target === modal) closeModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

// ========================================
// PROTECAO DE TEXTO
// ========================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

// ========================================
// LISTA DE PROJETOS
// ========================================

function renderProjects() {
  document.getElementById("projectCount").textContent = projects.length;
  document.getElementById("productionCount").textContent = projects.length;

  if (!projects.length) {
    projectList.innerHTML = `
      <div class="empty-state">
        <div class="empty-art">▧</div>
        <strong>Nenhum projeto por enquanto</strong>
        <p>Comece criando seu primeiro projeto de vídeo.</p>
        <button class="secondary-button" id="emptyNewProject">
          Criar primeiro projeto
        </button>
      </div>
    `;

    document.getElementById("emptyNewProject")
      .addEventListener("click", openModal);

    return;
  }

  projectList.innerHTML = projects.slice(0, 5).map(project => `
    <div class="project-row">
      <div class="project-thumb">▶</div>
      <div class="project-info">
        <strong>${escapeHTML(project.name)}</strong>
        <small>${escapeHTML(project.category)} • ${escapeHTML(project.date)}</small>
      </div>
      <span class="project-status">Planejado</span>
    </div>
  `).join("");
}

form.addEventListener("submit", event => {
  event.preventDefault();

  const project = {
    id: `projeto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: document.getElementById("projectName").value.trim(),
    topic: document.getElementById("projectTopic").value.trim(),
    category: document.getElementById("projectCategory").value,
    date: new Date().toLocaleDateString("pt-BR"),
    planning: null,
    videoApproved: false,
    results: {}
  };

  if (!project.name || !project.topic) return;

  projects.unshift(project);
  salvarProjetos();
  renderProjects();

  selectedProjectId = project.id;

  form.reset();
  closeModal();

  showToast("Projeto criado. Sincronizando com a nuvem...");
});

// ========================================
// 16 AGENTES
// ========================================

const agents = [
  {
    name: "Planejador de Conteúdo",
    role: "Escolhe o tema e cria o planejamento do vídeo.",
    task: "Analisar o nicho, escolher um tema e planejar o conteúdo."
  },
  {
    name: "Pesquisador",
    role: "Pesquisa informações e verifica os fatos.",
    task: "Pesquisar o tema e reunir informações confiáveis."
  },
  {
    name: "Estrategista de Vídeo",
    role: "Define a estratégia e a estrutura narrativa.",
    task: "Criar a estratégia para prender a atenção do público."
  },
  {
    name: "Roteirista",
    role: "Escreve o roteiro completo do vídeo.",
    task: "Preparar um roteiro de 15 a 20 minutos."
  },
  {
    name: "Revisor de Roteiro",
    role: "Revisa o texto e melhora sua qualidade.",
    task: "Verificar clareza, coerência, linguagem e conteúdo."
  },
  {
    name: "Diretor de Narração",
    role: "Define como a narração deverá ser apresentada.",
    task: "Preparar orientações de voz, ritmo e interpretação."
  },
  {
    name: "Produtor de Narração",
    role: "Produz o áudio narrado.",
    task: "Preparar a narração do roteiro aprovado."
  },
  {
    name: "Diretor Visual",
    role: "Define a identidade visual do vídeo.",
    task: "Planejar o estilo visual e as referências de imagem."
  },
  {
    name: "Criador de Imagens",
    role: "Prepara as imagens necessárias.",
    task: "Criar instruções visuais para cada imagem."
  },
  {
    name: "Planejador de Cenas",
    role: "Organiza a sequência das cenas.",
    task: "Montar o planejamento visual e a ordem das cenas."
  },
  {
    name: "Produtor de Vídeo",
    role: "Organiza os materiais para a produção.",
    task: "Preparar a composição do vídeo."
  },
  {
    name: "Editor de Vídeo",
    role: "Cuida da edição e do ritmo do vídeo.",
    task: "Organizar cortes, transições, áudio e ritmo."
  },
  {
    name: "Designer de Thumbnail",
    role: "Planeja a imagem de capa do vídeo.",
    task: "Criar o conceito visual da miniatura."
  },
  {
    name: "Revisor de Qualidade",
    role: "Verifica o vídeo antes da finalização.",
    task: "Conferir qualidade visual, áudio e conteúdo."
  },
  {
    name: "Finalizador de Vídeo",
    role: "Prepara a versão final para revisão.",
    task: "Organizar a entrega do vídeo para aprovação."
  },
  {
    name: "Divulgação no YouTube",
    role: "Prepara a divulgação depois da aprovação.",
    task: "Preparar título, descrição, palavras-chave e hashtags."
  }
];

let selectedAgent = 0;
let selectedProjectId = projects.length ? projects[0].id : "";

function getSelectedProject() {
  return projects.find(project => project.id === selectedProjectId) || null;
}

function getProjectOptions() {
  if (!projects.length) {
    return `<option value="">Nenhum projeto criado</option>`;
  }

  return projects.map(project => `
    <option value="${escapeHTML(project.id)}"
      ${project.id === selectedProjectId ? "selected" : ""}>
      ${escapeHTML(project.name)}
    </option>
  `).join("");
}

// ========================================
// EXECUCAO DOS AGENTES (INTEGRACAO COM A IA)
// ========================================

let agenteExecutando = null;

function getResult(project, index) {
  return (project && project.results && project.results[index]) || null;
}

function primeiroPendente(project, index) {
  for (let i = 0; i < index; i++) {
    const r = getResult(project, i);
    if (!r || !r.text || !r.text.trim()) return i;
  }
  return -1;
}

function avisoSequencia(project, index) {
  const pendente = primeiroPendente(project, index);
  if (pendente === -1) return "";
  return `Execute primeiro o Agente ${String(pendente + 1).padStart(2, "0")} (${agents[pendente].name}).`;
}

function contarResultadosSeguintes(project, index) {
  let total = 0;
  for (let i = index + 1; i < agents.length; i++) {
    if (getResult(project, i)) total++;
  }
  return total;
}

function renderRunnerOuAviso(project, index) {
  const aviso = avisoSequencia(project, index);
  if (aviso) {
    return `<p class="agent-form-note">🔒 ${escapeHTML(aviso)} Os agentes trabalham em sequência.</p>`;
  }
  return renderAgentRunner(project, index);
}

function estaNaPaginaDeAgentes() {
  return document.getElementById("breadcrumbPage").textContent === pageNames.agents[0];
}

function renderAgentRunner(project, index) {
  const result = getResult(project, index);
  const ocupado = !!agenteExecutando;
  const rodando = ocupado &&
    agenteExecutando.projectId === project.id &&
    agenteExecutando.index === index;

  let textoBotao = "Executar agente";
  if (rodando) textoBotao = "Executando... aguarde";
  else if (result) textoBotao = "Executar novamente";

  return `
    <div class="agent-form">
      <div>
        <label for="agentExtra">Instruções extras (opcional)</label>
        <textarea id="agentExtra" rows="2" maxlength="1000"
          placeholder="Ex.: deixe o tom mais emocionante, foque no público jovem..."></textarea>
      </div>

      <div class="agent-actions">
        <button type="button" class="primary-button" id="runAgentButton" ${ocupado ? "disabled" : ""}>
          ${textoBotao}
        </button>
      </div>

      ${result ? `
        <div>
          <label for="agentResultText">Resultado (você pode editar o texto)</label>
          <textarea id="agentResultText" rows="18">${escapeHTML(result.text)}</textarea>
        </div>
        <p class="agent-form-note">Gerado em ${escapeHTML(result.date)}. O resultado é salvo no navegador e sincronizado com a nuvem, sendo enviado automaticamente aos próximos agentes.</p>
        <div class="agent-actions">
          <button type="button" class="secondary-button" id="saveResultButton">Salvar edição</button>
          <button type="button" class="secondary-button" id="copyResultButton">Copiar texto</button>
        </div>
      ` : ""}
    </div>
  `;
}

async function runAgent(index) {
  const project = getSelectedProject();

  if (!project) {
    showToast("Selecione ou crie um projeto primeiro.");
    return;
  }

  if (agenteExecutando) return;

  const niche = project.planning && project.planning.niche;

  if (!niche) {
    showToast("Salve o nicho no Agente 1 primeiro.");
    return;
  }

  const avisoOrdem = avisoSequencia(project, index);

  if (avisoOrdem) {
    showToast(avisoOrdem);
    return;
  }

  if (index === 15 && (!project.videoApproved || !project.video || project.video.pronto !== true)) {
    showToast("O Agente 16 só é liberado depois que o MP4 final estiver pronto e você aprovar o vídeo.");
    return;
  }

  const token = sessionStorage.getItem("youtubeAIToken");

  if (!token) {
    mostrarLogin();
    return;
  }

  const seguintes = contarResultadosSeguintes(project, index);

  if (seguintes > 0 && !confirm(
    `Refazer este agente vai apagar os resultados dos ${seguintes} agente(s) seguinte(s), ` +
    `para não misturar informações antigas com novas. Deseja continuar?`
  )) {
    return;
  }

  const extraField = document.getElementById("agentExtra");
  const instrucoes = extraField ? extraField.value.trim() : "";

  const resultadosAnteriores = [];

  for (let i = 0; i < index; i++) {
    const anterior = getResult(project, i);
    if (anterior && anterior.text) {
      resultadosAnteriores.push({ nome: agents[i].name, texto: anterior.text });
    }
  }

  agenteExecutando = { projectId: project.id, index };

  const botao = document.getElementById("runAgentButton");
  if (botao) {
    botao.disabled = true;
    botao.textContent = "Executando... aguarde";
  }

  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), 170000);

  try {
    const resposta = await fetch(`${API_URL}/api/agente`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        agente: index,
        projeto: {
          id: project.id,
          nome: project.name,
          categoria: project.category,
          nicho: niche,
          videoPronto: project.video && project.video.pronto === true
        },
        resultadosAnteriores,
        instrucoes,
        aprovado: project.videoApproved === true
      }),
      signal: controle.signal
    });

    let dados = {};
    try { dados = await resposta.json(); } catch { dados = {}; }

    if (resposta.status === 401) {
      showToast("Sessão expirada. Entre novamente.");
      mostrarLogin();
      return;
    }

    if (!resposta.ok) {
      throw new Error(dados.erro || "Não foi possível executar o agente.");
    }

    if (!dados.resultado) {
      throw new Error("O servidor não retornou o resultado.");
    }

    if (!project.results) project.results = {};

    project.results[index] = {
      text: dados.resultado,
      date: new Date().toLocaleString("pt-BR")
    };

    let apagouSeguintes = false;

    for (let i = index + 1; i < agents.length; i++) {
      if (project.results[i]) {
        delete project.results[i];
        apagouSeguintes = true;
      }
    }

    if (index < 15) {
      project.videoApproved = false;
      project.video = null;
    }

    if (index === 0) {
      project.planning = {
        ...(project.planning || {}),
        status: "Planejamento gerado"
      };
    }

    salvarProjetos();
    showToast(
      apagouSeguintes
        ? `${agents[index].name} refeito. Resultados seguintes apagados.`
        : `${agents[index].name} concluído!`
    );

  } catch (erro) {
    let mensagem = erro.message;

    if (erro.name === "AbortError") {
      mensagem = "O servidor demorou demais. Tente novamente.";
    } else if (mensagem === "Failed to fetch") {
      mensagem = "Não foi possível conectar ao servidor.";
    }

    showToast(mensagem);

  } finally {
    clearTimeout(limite);
    agenteExecutando = null;

    if (estaNaPaginaDeAgentes()) renderAgents();
  }
}

function saveAgentResult() {
  const project = getSelectedProject();
  const field = document.getElementById("agentResultText");

  if (!project || !field || !getResult(project, selectedAgent)) return;

  project.results[selectedAgent].text = field.value;
  salvarProjetos();
  showToast("Edição salva.");
}

async function copyAgentResult() {
  const field = document.getElementById("agentResultText");
  if (!field) return;

  try {
    await navigator.clipboard.writeText(field.value);
  } catch {
    field.select();
    document.execCommand("copy");
  }

  showToast("Texto copiado!");
}

// ========================================
// PRODUCAO AUTOMATICA (TODOS OS AGENTES + AUDIO + IMAGENS + VIDEO)
// ========================================

let producao = null;
let producaoTimer = null;
let producaoFalhas = 0;
const projetosVerificados = new Set();

function formatarDuracao(segundos) {
  const total = Math.round(Number(segundos) || 0);
  const min = Math.floor(total / 60);
  const seg = total % 60;
  return `${min} min ${String(seg).padStart(2, "0")} s`;
}

function resultadosSequenciais(project) {
  const mapa = {};

  for (let i = 0; i < 15; i++) {
    const r = getResult(project, i);
    if (r && r.text && r.text.trim()) mapa[i] = r.text;
    else break;
  }

  return mapa;
}

function producaoRodando() {
  return !!(producao && producao.status === "rodando");
}

function renderProductionPanel(project) {
  if (!project) return "";

  const niche = project.planning && project.planning.niche;
  const live = producao && producao.projectId === project.id ? producao : null;
  const rodando = live && live.status === "rodando";
  const outroRodando = producaoRodando() && !rodando;
  const feitos = Object.keys(resultadosSequenciais(project)).length;

  let corpo = "";

  if (!niche) {
    corpo = `<p class="agent-form-note">Salve o nicho no Agente 01 para liberar a produção automática.</p>`;

  } else if (rodando) {
    const percentual = Math.min(100, Math.round(((live.passo || 0) / (live.totalPassos || 18)) * 100));

    corpo = `
      <p><strong>${escapeHTML(live.mensagem || "Produzindo...")}</strong></p>
      <div style="height:10px;border-radius:6px;background:var(--surface2);overflow:hidden;margin:10px 0">
        <div style="height:100%;width:${percentual}%;background:var(--accent);transition:width .4s"></div>
      </div>
      <p class="agent-form-note">
        Etapa ${Math.min(live.passo || 0, live.totalPassos || 18)} de ${live.totalPassos || 18} (${percentual}%).
        Mantenha esta página aberta até terminar. O vídeo pode levar vários minutos.
      </p>
      <div class="agent-actions">
        <button type="button" class="secondary-button" id="cancelProductionButton">Cancelar produção</button>
      </div>
    `;

  } else {
    const temVideo = project.video && project.video.pronto;

    let rotulo = "Produzir vídeo completo";
    if (temVideo) rotulo = "Produzir novamente (continua de onde parou)";
    else if (feitos > 0) rotulo = "Continuar produção";

    corpo = `
      <p>
        Um clique e os agentes 01 a 15 trabalham em sequência, a narração é gerada em áudio,
        as imagens são criadas e o vídeo é montado. O agente 16 (divulgação) só libera depois da sua aprovação.
      </p>

      ${feitos === 0 ? `
        <div>
          <label for="productionExtra">Instruções extras para o planejamento (opcional)</label>
          <textarea id="productionExtra" rows="2" maxlength="1000"
            placeholder="Ex.: foque em um tema sobre os patriarcas, tom emocionante..."></textarea>
        </div>
      ` : `<p class="agent-form-note">${feitos} de 15 agentes de texto já concluídos neste projeto.</p>`}

      ${live && live.erro ? `<p class="approval-warning" style="color:inherit">⚠ ${escapeHTML(live.erro)}</p>` : ""}
      ${live && live.status === "cancelado" ? `<p class="agent-form-note">Produção cancelada. O que já foi feito foi mantido.</p>` : ""}
      ${outroRodando ? `<p class="agent-form-note">Outro projeto está em produção. Aguarde terminar.</p>` : ""}

      <div class="agent-actions">
        <button type="button" class="primary-button" id="startProductionButton" ${outroRodando ? "disabled" : ""}>
          ${rotulo}
        </button>
        ${feitos > 0 || temVideo ? `<button type="button" class="secondary-button" id="restartProductionButton" ${outroRodando ? "disabled" : ""}>Refazer tudo do zero</button>` : ""}
      </div>

      ${temVideo ? `
        <div class="agent-placeholder" style="margin-top:14px">
          <p><strong>🎬 Vídeo pronto</strong>${project.video.duracao ? ` • ${escapeHTML(formatarDuracao(project.video.duracao))}` : ""}</p>
          <div id="productionVideoBox"></div>
          <div class="agent-actions" style="justify-content:center;margin-top:10px">
            <button type="button" class="primary-button" id="watchVideoButton">Assistir</button>
            <button type="button" class="secondary-button" id="downloadVideoButton">Baixar vídeo</button>
            <button type="button" class="secondary-button" id="downloadAudioButton">Baixar narração (MP3)</button>
            ${project.video.miniaturas ? `<button type="button" class="secondary-button" id="showThumbsButton">Ver miniaturas (${project.video.miniaturas})</button>` : ""}
          </div>
          <div id="productionThumbsBox"></div>
          <p class="agent-form-note" style="margin-top:12px">
            Os arquivos ficam guardados no servidor por poucas horas. Baixe o vídeo assim que ele ficar pronto.
          </p>
          ${project.videoApproved
            ? `<p class="agent-form-note">✓ Vídeo aprovado. Abra o Agente 16 para preparar a divulgação.</p>`
            : `<div class="agent-actions" style="justify-content:center">
                 <button type="button" class="primary-button" id="approveFromPanelButton">Já assisti e aprovo o vídeo</button>
               </div>`}
        </div>
      ` : ""}
    `;
  }

  return `
    <div class="agents-intro" style="text-align:left">
      <h2>🎬 Produção automática do vídeo</h2>
      <div class="agent-form">${corpo}</div>
    </div>
  `;
}

function atualizarPainelProducao() {
  const caixa = document.getElementById("productionPanel");
  const project = getSelectedProject();

  if (!caixa || !project) return;

  caixa.innerHTML = renderProductionPanel(project);
  ligarPainelProducao();
}

async function pedirLinkArquivo(project, arquivo) {
  const token = sessionStorage.getItem("youtubeAIToken");

  if (!token) {
    mostrarLogin();
    return null;
  }

  try {
    const resposta = await fetch(`${API_URL}/api/producao/${encodeURIComponent(project.id)}/link`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
      body: JSON.stringify({ arquivo })
    });

    let dados = {};
    try { dados = await resposta.json(); } catch { dados = {}; }

    if (resposta.status === 401) {
      mostrarLogin();
      return null;
    }

    if (!resposta.ok) {
      showToast(dados.erro || "Não foi possível abrir o arquivo.");
      return null;
    }

    return `${API_URL}${dados.url}`;

  } catch {
    showToast("Não foi possível conectar ao servidor.");
    return null;
  }
}

function ligarPainelProducao() {
  const iniciar = document.getElementById("startProductionButton");
  if (iniciar) iniciar.addEventListener("click", () => iniciarProducao(false));

  const refazer = document.getElementById("restartProductionButton");
  if (refazer) refazer.addEventListener("click", () => iniciarProducao(true));

  const cancelar = document.getElementById("cancelProductionButton");
  if (cancelar) cancelar.addEventListener("click", cancelarProducao);

  const assistir = document.getElementById("watchVideoButton");
  if (assistir) {
    assistir.addEventListener("click", async () => {
      const project = getSelectedProject();
      const caixa = document.getElementById("productionVideoBox");
      if (!project || !caixa) return;

      const url = await pedirLinkArquivo(project, "video.mp4");
      if (!url) return;

      caixa.innerHTML = `<video controls playsinline preload="metadata" style="width:100%;border-radius:10px;margin-top:10px;background:#000" src="${escapeHTML(url)}"></video>`;
    });
  }

  const baixarVideo = document.getElementById("downloadVideoButton");
  if (baixarVideo) {
    baixarVideo.addEventListener("click", async () => {
      const project = getSelectedProject();
      if (!project) return;
      const url = await pedirLinkArquivo(project, "video.mp4");
      if (url) window.open(`${url}&baixar=1`, "_blank");
    });
  }

  const baixarAudio = document.getElementById("downloadAudioButton");
  if (baixarAudio) {
    baixarAudio.addEventListener("click", async () => {
      const project = getSelectedProject();
      if (!project) return;
      const url = await pedirLinkArquivo(project, "narracao.mp3");
      if (url) window.open(`${url}&baixar=1`, "_blank");
    });
  }

  const miniaturas = document.getElementById("showThumbsButton");
  if (miniaturas) {
    miniaturas.addEventListener("click", async () => {
      const project = getSelectedProject();
      const caixa = document.getElementById("productionThumbsBox");
      if (!project || !caixa) return;

      caixa.innerHTML = "";

      for (let i = 1; i <= 3; i++) {
        const url = await pedirLinkArquivo(project, `miniatura${i}.jpg`);
        if (!url) continue;

        caixa.innerHTML += `
          <div style="margin-top:12px">
            <img src="${escapeHTML(url)}" alt="Miniatura ${i}" style="width:100%;border-radius:10px">
            <div class="agent-actions" style="justify-content:center;margin-top:6px">
              <button type="button" class="secondary-button" data-select-thumb="${i}">${project.selectedThumbnail === i ? "Miniatura escolhida" : "Escolher esta miniatura"}</button>
              <a class="secondary-button" href="${escapeHTML(url)}&baixar=1" target="_blank" rel="noopener">Baixar miniatura ${i}</a>
            </div>
          </div>
        `;
      }
      caixa.querySelectorAll("[data-select-thumb]").forEach(botao => {
        botao.addEventListener("click", () => {
          project.selectedThumbnail = Number(botao.dataset.selectThumb);
          caixa.querySelectorAll("[data-select-thumb]").forEach(item => {
            item.textContent = Number(item.dataset.selectThumb) === project.selectedThumbnail
              ? "Miniatura escolhida" : "Escolher esta miniatura";
          });
          salvarProjetos();
          showToast(`Miniatura ${project.selectedThumbnail} escolhida para este projeto.`);
        });
      });
    });
  }

  const aprovar = document.getElementById("approveFromPanelButton");
  if (aprovar) {
    aprovar.addEventListener("click", () => {
      const project = getSelectedProject();
      if (!project) return;

      if (confirm("Confirme: você já assistiu ao vídeo final e aprova a divulgação?")) {
        project.videoApproved = true;
        salvarProjetos();
        renderAgents();
        showToast("Vídeo aprovado. Agente 16 liberado.");
      }
    });
  }
}

async function iniciarProducao(reiniciar) {
  const project = getSelectedProject();

  if (!project) {
    showToast("Selecione ou crie um projeto primeiro.");
    return;
  }

  if (producaoRodando()) return;

  const niche = project.planning && project.planning.niche;

  if (!niche) {
    showToast("Salve o nicho no Agente 01 primeiro.");
    return;
  }

  const token = sessionStorage.getItem("youtubeAIToken");

  if (!token) {
    mostrarLogin();
    return;
  }

  if (reiniciar) {
    if (!confirm("Refazer tudo do zero vai apagar os resultados dos agentes e o vídeo deste projeto, e gastar crédito da OpenAI de novo. Continuar?")) {
      return;
    }

    project.results = {};
    project.video = null;
    project.videoApproved = false;
    salvarProjetos();
  }

  const extraField = document.getElementById("productionExtra");
  const instrucoes = extraField ? extraField.value.trim() : "";

  producao = {
    projectId: project.id,
    status: "rodando",
    passo: 0,
    totalPassos: 18,
    mensagem: "Iniciando a produção...",
    erro: null
  };

  producaoFalhas = 0;
  atualizarPainelProducao();

  try {
    const resposta = await fetch(`${API_URL}/api/producao`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
      body: JSON.stringify({
        projeto: { id: project.id, nome: project.name, categoria: project.category, nicho: niche },
        resultados: resultadosSequenciais(project),
        reiniciar: reiniciar === true,
        instrucoes
      })
    });

    let dados = {};
    try { dados = await resposta.json(); } catch { dados = {}; }

    if (resposta.status === 401) {
      producao = null;
      showToast("Sessão expirada. Entre novamente.");
      mostrarLogin();
      return;
    }

    const jaRodando = resposta.status === 409 && /já está em produção/i.test(dados.erro || "");

    if (!resposta.ok && !jaRodando) {
      throw new Error(dados.erro || "Não foi possível iniciar a produção.");
    }

    agendarConsultaProducao(1500);

  } catch (erro) {
    producao = {
      projectId: project.id,
      status: "erro",
      erro: erro.message === "Failed to fetch"
        ? "Não foi possível conectar ao servidor. Ele pode estar acordando: aguarde um minuto e tente de novo."
        : erro.message
    };

    atualizarPainelProducao();
  }
}

function agendarConsultaProducao(espera) {
  clearTimeout(producaoTimer);
  producaoTimer = setTimeout(consultarProducao, espera);
}

async function consultarProducao() {
  if (!producao || producao.status !== "rodando") return;

  const project = projects.find(p => p.id === producao.projectId);

  if (!project) {
    producao = null;
    return;
  }

  const token = sessionStorage.getItem("youtubeAIToken");

  if (!token) {
    producao = null;
    mostrarLogin();
    return;
  }

  try {
    const tem = Object.keys(project.results || {}).join(",");

    const resposta = await fetch(
      `${API_URL}/api/producao/${encodeURIComponent(project.id)}?tem=${tem}`,
      { headers: { "Authorization": `Bearer ${token}` } }
    );

    if (resposta.status === 401) {
      producao = null;
      showToast("Sessão expirada. Entre novamente.");
      mostrarLogin();
      return;
    }

    const dados = await resposta.json();
    producaoFalhas = 0;

    if (dados.status === "nenhum") {
      producao = {
        projectId: project.id,
        status: "erro",
        erro: "O servidor reiniciou durante a produção. Toque em \"Continuar produção\" para retomar de onde parou."
      };

      atualizarPainelProducao();
      renderAgents();
      return;
    }

    let novos = false;

    if (dados.resultados) {
      if (!project.results) project.results = {};

      for (const [indice, texto] of Object.entries(dados.resultados)) {
        project.results[indice] = {
          text: texto,
          date: new Date().toLocaleString("pt-BR")
        };
        novos = true;
      }
    }

    if (novos) {
      if (project.planning) project.planning.status = "Planejamento gerado";
      salvarProjetos();
    }

    producao = {
      projectId: project.id,
      status: dados.status,
      passo: dados.passo,
      totalPassos: dados.totalPassos,
      mensagem: dados.mensagem,
      erro: dados.erro,
      temVideo: dados.temVideo
    };

    if (dados.status === "rodando") {
      atualizarPainelProducao();
      agendarConsultaProducao(4000);
      return;
    }

    if (dados.status === "concluido") {
      project.video = {
        pronto: true,
        miniaturas: dados.miniaturas || 0,
        duracao: dados.duracao,
        date: new Date().toLocaleString("pt-BR")
      };
      project.videoApproved = false;
      salvarProjetos();
      showToast("Vídeo pronto! Assista e aprove.");
    } else if (dados.status === "erro") {
      showToast("A produção parou. Veja o aviso no painel.");
    }

    if (estaNaPaginaDeAgentes()) renderAgents();

  } catch {
    producaoFalhas++;

    if (producaoFalhas >= 6) {
      producao = {
        projectId: project.id,
        status: "erro",
        erro: "Perdi a conexão com o servidor. A produção pode ter continuado: toque em \"Continuar produção\" para verificar e retomar."
      };

      atualizarPainelProducao();
      return;
    }

    agendarConsultaProducao(6000);
  }
}

async function cancelarProducao() {
  if (!producaoRodando()) return;

  const token = sessionStorage.getItem("youtubeAIToken");
  if (!token) return;

  try {
    await fetch(`${API_URL}/api/producao/${encodeURIComponent(producao.projectId)}/cancelar`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` }
    });

    producao.mensagem = "Cancelando...";
    atualizarPainelProducao();
  } catch {
    showToast("Não foi possível cancelar agora.");
  }
}

// Ao abrir a página, reconecta com uma produção que ainda esteja rodando no servidor
async function verificarProducaoAtiva(project) {
  if (!project || projetosVerificados.has(project.id) || producaoRodando()) return;

  projetosVerificados.add(project.id);

  const token = sessionStorage.getItem("youtubeAIToken");
  if (!token) return;

  try {
    const resposta = await fetch(
      `${API_URL}/api/producao/${encodeURIComponent(project.id)}?tem=0,1,2,3,4,5,6,7,8,9,10,11,12,13,14`,
      { headers: { "Authorization": `Bearer ${token}` } }
    );

    if (!resposta.ok) return;

    const dados = await resposta.json();

    if (dados.status === "rodando") {
      producao = {
        projectId: project.id,
        status: "rodando",
        passo: dados.passo,
        totalPassos: dados.totalPassos,
        mensagem: dados.mensagem
      };

      atualizarPainelProducao();
      agendarConsultaProducao(500);
    }
  } catch {
    // sem conexão agora: o painel continua funcionando normalmente
  }
}

// ========================================
// AGENTE 1 - PLANEJADOR DE CONTEUDO
// ========================================

function renderPlanningAgent(project) {
  if (!project) {
    return `
      <div class="agent-placeholder">
        <h3>Crie um projeto primeiro</h3>
        <p>Depois informe o nicho que deseja trabalhar.</p>
        <button type="button" class="primary-button" id="agentCreateProject">
          Criar projeto
        </button>
      </div>
    `;
  }

  const planning = project.planning || {};

  return `
    <div class="agent-form">
      <h3>Planejamento inteligente do canal</h3>

      <p>
        Informe apenas o nicho do canal. O agente escolhe um tema
        e desenvolve o planejamento completo.
      </p>

      <form id="planningForm">
        <div>
          <label for="planningNiche">Qual é o nicho do canal?</label>
          <input
            id="planningNiche"
            value="${escapeHTML(planning.niche || project.topic || "")}"
            placeholder="Ex.: UNIVERSO"
            required
          >
        </div>

        <div class="agent-actions">
          <button type="submit" class="primary-button">
            Salvar nicho
          </button>
        </div>
      </form>

      <div class="agent-placeholder">
        <h3>O que este agente deverá fazer</h3>
        <p>1. Analisar o nicho informado.</p>
        <p>2. Escolher um tema interessante para o vídeo.</p>
        <p>3. Definir o público-alvo.</p>
        <p>4. Estabelecer o objetivo do conteúdo.</p>
        <p>5. Escolher a abordagem e o estilo.</p>
        <p>6. Definir a duração entre 15 e 20 minutos.</p>
        <p>7. Preparar o planejamento completo para sua aprovação.</p>
      </div>

      ${planning.niche ? `
        <p class="agent-form-note">
          Nicho salvo: ${escapeHTML(planning.niche)}
        </p>
      ` : ""}

      ${planning.niche
        ? renderAgentRunner(project, 0)
        : `<p class="agent-form-note">Salve o nicho para liberar a execução do agente.</p>`}
    </div>
  `;
}

function savePlanning(event) {
  event.preventDefault();

  const project = getSelectedProject();

  if (!project) {
    showToast("Selecione ou crie um projeto primeiro.");
    return;
  }

  const niche = document.getElementById("planningNiche").value.trim();

  if (!niche) {
    showToast("Informe o nicho do canal.");
    return;
  }

  project.topic = niche;

  project.planning = {
    ...(project.planning || {}),
    niche,
    status: (project.planning && project.planning.status) || "Nicho salvo",
    savedAt: new Date().toLocaleString("pt-BR")
  };

  salvarProjetos();
  renderProjects();
  renderAgents();

  showToast("Nicho salvo! Agora execute o agente.");
}

// ========================================
// AGENTE 2 - PESQUISADOR
// ========================================

function renderResearchAgent(project) {
  if (!project || !project.planning || !project.planning.niche) {
    return `
      <div class="agent-placeholder">
        <h3>Aguardando o Agente 1</h3>
        <p>O pesquisador receberá o planejamento depois que o Agente 1 concluir sua tarefa.</p>
      </div>
    `;
  }

  return `
    <div class="agent-form">
      <h3>Informação recebida do Agente 1</h3>
      <div class="agent-placeholder">
        <p><strong>Nicho:</strong> ${escapeHTML(project.planning.niche)}</p>
        <p><strong>Projeto:</strong> ${escapeHTML(project.name)}</p>
        <p>O Agente 2 usa o planejamento do Agente 1 para pesquisar o tema.</p>
      </div>
      ${renderRunnerOuAviso(project, 1)}
    </div>
  `;
}

// ========================================
// AGENTES 3 A 15
// ========================================

function renderPendingAgent(project, index) {
  const agent = agents[index];

  if (!project) {
    return `
      <div class="agent-placeholder">
        <h3>Nenhum projeto selecionado</h3>
        <p>Crie um projeto para utilizar esta área.</p>
      </div>
    `;
  }

  return `
    <div class="agent-form">
      <h3>Área de trabalho</h3>
      <p>${escapeHTML(agent.task)}</p>

      <div class="agent-placeholder">
        <p><strong>Projeto:</strong> ${escapeHTML(project.name)}</p>
        <p><strong>Nicho:</strong> ${escapeHTML(project.planning?.niche || project.topic)}</p>
        <p>Este agente recebe automaticamente o resultado das etapas anteriores.</p>
      </div>

      ${renderRunnerOuAviso(project, index)}
    </div>
  `;
}

// ========================================
// AGENTE 16 - DIVULGACAO
// ========================================

function renderPromotionAgent(project) {
  if (!project) {
    return `
      <div class="agent-placeholder">
        <h3>Nenhum projeto selecionado</h3>
        <p>Selecione um projeto.</p>
      </div>
    `;
  }

  if (!project.videoApproved) {
    return `
      <div class="agent-placeholder">
        <h3>Agente bloqueado</h3>
        <p>Este agente só será liberado depois que você assistir e aprovar o vídeo final.</p>
        <p><strong>Projeto:</strong> ${escapeHTML(project.name)}</p>
        <p>Nenhuma publicação será feita sem sua autorização.</p>
        <div class="agent-actions" style="justify-content:center;margin-top:14px">
          <button type="button" class="primary-button" id="approveVideoButton">
            Já assisti e aprovo o vídeo
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div class="agent-form">
      <h3>Preparação da divulgação</h3>
      <p>O vídeo foi aprovado. Esta área prepara os materiais de publicação: título, descrição, palavras-chave, hashtags e comentário fixado.</p>
      ${renderRunnerOuAviso(project, 15)}
      <p class="agent-form-note">
        A publicação nunca será feita automaticamente.
      </p>
      <div class="agent-actions">
        <button type="button" class="secondary-button" id="revokeApprovalButton">
          Remover aprovação
        </button>
      </div>
    </div>
  `;
}

// ========================================
// EXIBIR OS AGENTES
// ========================================

function renderAgents() {
  const container = document.getElementById("secondaryContent");
  if (!container) return;

  const project = getSelectedProject();
  const agent = agents[selectedAgent];

  const agentButtons = agents.map((item, index) => `
    <button
      type="button"
      class="agent-list-item ${index === selectedAgent ? "active" : ""}"
      data-agent="${index}">
      <span class="agent-number">${String(index + 1).padStart(2, "0")}</span>
      <span>
        <strong>${escapeHTML(item.name)}</strong>
        <small>${escapeHTML(item.role)}</small>
      </span>
      ${getResult(project, index)
        ? `<span class="agent-status">✓ Concluído</span>`
        : (project && primeiroPendente(project, index) !== -1 ? `<span class="agent-status">🔒</span>` : "")}
    </button>
  `).join("");

  let detailContent;

  if (selectedAgent === 0) {
    detailContent = renderPlanningAgent(project);
  } else if (selectedAgent === 1) {
    detailContent = renderResearchAgent(project);
  } else if (selectedAgent === 15) {
    detailContent = renderPromotionAgent(project);
  } else {
    detailContent = renderPendingAgent(project, selectedAgent);
  }

  container.innerHTML = `
    <div class="agents-workspace">
      <div class="agents-intro">
        <p>Equipe de produção</p>
        <h2>Seus 16 agentes de IA</h2>
        <span>Uma equipe organizada para produzir seus vídeos.</span>
      </div>

      <div class="agent-project-bar">
        <label for="agentProjectSelect">Projeto em produção</label>
        <select id="agentProjectSelect">
          ${getProjectOptions()}
        </select>
      </div>

      <div id="productionPanel">${renderProductionPanel(project)}</div>

      <div class="agents-layout">
        <div class="agents-list-panel">
          <h3>Equipe de agentes</h3>
          <div class="agents-list">
            ${agentButtons}
          </div>
        </div>

        <div class="agent-detail-panel">
          <div class="agent-detail-header">
            <span>AGENTE ${String(selectedAgent + 1).padStart(2, "0")} DE 16</span>
            <h2>${escapeHTML(agent.name)}</h2>
            <p>${escapeHTML(agent.role)}</p>
          </div>
          ${detailContent}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll("[data-agent]").forEach(button => {
    button.addEventListener("click", () => {
      selectedAgent = Number(button.dataset.agent);
      renderAgents();
    });
  });

  ligarPainelProducao();
  verificarProducaoAtiva(project);

  document.getElementById("agentProjectSelect").addEventListener("change", event => {
    selectedProjectId = event.target.value;
    renderAgents();
  });

  const planningForm = document.getElementById("planningForm");

  if (planningForm) {
    planningForm.addEventListener("submit", savePlanning);
  }

  const createProjectButton = document.getElementById("agentCreateProject");

  if (createProjectButton) {
    createProjectButton.addEventListener("click", openModal);
  }

  const runButton = document.getElementById("runAgentButton");
  if (runButton) {
    runButton.addEventListener("click", () => runAgent(selectedAgent));
  }

  const saveButton = document.getElementById("saveResultButton");
  if (saveButton) saveButton.addEventListener("click", saveAgentResult);

  const copyButton = document.getElementById("copyResultButton");
  if (copyButton) copyButton.addEventListener("click", copyAgentResult);

  const approveButton = document.getElementById("approveVideoButton");
  if (approveButton) {
    approveButton.addEventListener("click", () => {
      const current = getSelectedProject();
      if (!current) return;

      if (confirm("Confirme: você já assistiu ao vídeo final e aprova a divulgação?")) {
        current.videoApproved = true;
        salvarProjetos();
        renderAgents();
        showToast("Vídeo aprovado. Agente de divulgação liberado.");
      }
    });
  }

  const revokeButton = document.getElementById("revokeApprovalButton");
  if (revokeButton) {
    revokeButton.addEventListener("click", () => {
      const current = getSelectedProject();
      if (!current) return;

      current.videoApproved = false;
      salvarProjetos();
      renderAgents();
      showToast("Aprovação removida.");
    });
  }
}

// ========================================
// NAVEGACAO
// ========================================

const pageNames = {
  dashboard: ["Painel principal", "Painel principal", ""],
  projects: ["Meus projetos", "Meus projetos", "Aqui ficarão os projetos que você criar."],
  agents: ["Agentes de IA", "Equipe de agentes de IA", "Os 16 agentes do YouTube AI Studio."],
  scripts: ["Roteiros", "Biblioteca de roteiros", "Os roteiros criados ficarão organizados aqui."],
  media: ["Imagens e narração", "Imagens e narração", "Materiais visuais e narrações dos projetos."],
  settings: ["Configurações", "Configurações do estúdio", "Configurações e integrações do sistema."]
};

function openPage(page) {
  const data = pageNames[page] || pageNames.dashboard;

  document.getElementById("breadcrumbPage").textContent = data[0];

  document.getElementById("dashboardPage")
    .classList.toggle("hidden", page !== "dashboard");

  document.getElementById("secondaryPage")
    .classList.toggle("hidden", page === "dashboard");

  document.getElementById("secondaryTitle").textContent = data[1];
  document.getElementById("secondaryDescription").textContent = data[2];

  const content = document.getElementById("secondaryContent");

  if (page === "agents") {
    renderAgents();

  } else if (page === "projects" && projects.length) {
    content.innerHTML = `
      <div class="project-list">
        ${projects.map(project => `
          <div class="project-row">
            <div class="project-thumb">▶</div>
            <div class="project-info">
              <strong>${escapeHTML(project.name)}</strong>
              <small>${escapeHTML(project.category)} • ${escapeHTML(project.date)}</small>
            </div>
            <span class="project-status">Planejado</span>
          </div>
        `).join("")}
      </div>
    `;

  } else if (page === "projects") {
    content.innerHTML = `
      <div>
        <div class="empty-art" style="margin:0 auto 12px">✳</div>
        <strong>Nenhum projeto criado</strong>
        <p style="font-size:11px;margin:7px 0 0">Crie seu primeiro projeto para começar.</p>
      </div>
    `;

  } else {
    content.innerHTML = `
      <div>
        <div class="empty-art" style="margin:0 auto 12px">✳</div>
        <strong>Área preparada para a próxima etapa</strong>
        <p style="font-size:11px;margin:7px 0 0">
          Esta funcionalidade será construída posteriormente.
        </p>
      </div>
    `;
  }

  document.querySelectorAll(".nav-link[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  document.getElementById("sidebar").classList.remove("open");
}

// ========================================
// BOTOES DO MENU
// ========================================

document.querySelectorAll(".nav-link[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

document.getElementById("viewProjects").addEventListener("click", () => {
  openPage("projects");
});

document.getElementById("agentsButton").addEventListener("click", () => {
  openPage("agents");
});

document.getElementById("mobileMenu").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});

document.getElementById("helpButton").addEventListener("click", () => {
  showToast("O guia de produção será adicionado nas próximas etapas.");
});

document.getElementById("noticeClose").addEventListener("click", () => {
  const notice = document.querySelector(".notice");
  if (notice) notice.remove();
});

// ========================================
// INICIALIZACAO
// ========================================

renderProjects();
