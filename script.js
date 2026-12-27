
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

  showToast("Projeto criado e salvo neste navegador.");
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
        <p class="agent-form-note">Gerado em ${escapeHTML(result.date)}. O resultado fica salvo neste navegador e é enviado automaticamente aos próximos agentes.</p>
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

  if (index === 15 && !project.videoApproved) {
    showToast("Aprove o vídeo para liberar este agente.");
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
          nome: project.name,
          categoria: project.category,
          nicho: niche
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
              <a class="secondary-button" href="${escapeHTML(url)}&baixar=1" target="_blank" rel="noopener">Baixar miniatura ${i}</a>
            </div>
          </div>
        `;
      }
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
// VIDEO COM O MEU MATERIAL (fotos e videos enviados por voce)
// ========================================

let material = { projectId: "", arquivos: [], job: null, envios: [], timer: null, falhas: 0, avisoReinicio: false, enviando: false };
let materialKeepAlive = null;

function dadosMaterial(project) {
  if (!project.material || typeof project.material !== "object") project.material = {};

  const m = project.material;

  if (typeof m.briefing !== "string") m.briefing = "";
  if (!m.duracaoSeg) m.duracaoSeg = 90;
  if (!m.orientacao) m.orientacao = "horizontal";
  if (m.somOriginal === undefined) m.somOriginal = false;
  if (!m.textos || typeof m.textos !== "object") m.textos = {};
  if (m.aprovado === undefined) m.aprovado = false;
  if (typeof m.divulgacao !== "string") m.divulgacao = "";
  if (!m.qtdEnviados) m.qtdEnviados = 0;
  if (m.plano === undefined) m.plano = null;
  if (m.video === undefined) m.video = null;

  return m;
}

function formatarTamanho(bytes) {
  const mb = (Number(bytes) || 0) / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round((Number(bytes) || 0) / 1024))} KB`;
}

function materialRodando() {
  return !!(material.job && material.job.status === "rodando");
}

function renderMaterialPage() {
  const container = document.getElementById("secondaryContent");
  const project = getSelectedProject();

  if (!container) return;

  if (!project) {
    container.innerHTML = `
      <div class="agent-placeholder">
        <h3>Crie um projeto primeiro</h3>
        <p>Depois envie as fotos e os vídeos que você quer usar.</p>
        <button type="button" class="primary-button" id="materialCreateProject">Criar projeto</button>
      </div>
    `;

    document.getElementById("materialCreateProject").addEventListener("click", openModal);
    return;
  }

  const m = dadosMaterial(project);

  if (material.projectId !== project.id) {
    clearTimeout(material.timer);
    material = { projectId: project.id, arquivos: [], job: null, envios: [], timer: null, falhas: 0, avisoReinicio: false, enviando: false };
  }

  container.innerHTML = `
    <div class="agents-workspace">
      <div class="agents-intro" style="text-align:left">
        <h2>🎞️ Vídeo com o meu material</h2>
        <p>Envie as fotos e os vídeos que você gravou. Os agentes analisam o material, criam a ideia, escrevem o roteiro, planejam as cenas e montam o vídeo com narração.</p>
      </div>

      <div class="agent-project-bar">
        <label for="materialProjectSelect">Projeto</label>
        <select id="materialProjectSelect">${getProjectOptions()}</select>
      </div>

      <div class="agents-intro" style="text-align:left">
        <h3>1. Seu pedido</h3>
        <div class="agent-form">
          <div>
            <label for="materialBriefing">Do que é este vídeo? (opcional)</label>
            <textarea id="materialBriefing" rows="3" maxlength="1500"
              placeholder="Ex.: lembranças de um dia na praia com a família, tom carinhoso. Se deixar em branco, os agentes sugerem uma ideia.">${escapeHTML(m.briefing)}</textarea>
          </div>
          <div class="agent-form-grid">
            <div>
              <label for="materialDuracao">Tamanho do vídeo</label>
              <select id="materialDuracao">
                ${[[45, "Curto (cerca de 45 s)"], [90, "Médio (cerca de 1 min 30)"], [150, "Longo (cerca de 2 min 30)"], [240, "Bem longo (cerca de 4 min)"]]
                  .map(([v, t]) => `<option value="${v}" ${Number(m.duracaoSeg) === v ? "selected" : ""}>${t}</option>`).join("")}
              </select>
            </div>
            <div>
              <label for="materialOrientacao">Formato</label>
              <select id="materialOrientacao">
                <option value="horizontal" ${m.orientacao === "horizontal" ? "selected" : ""}>Horizontal 16:9 (YouTube)</option>
                <option value="vertical" ${m.orientacao === "vertical" ? "selected" : ""}>Vertical 9:16 (Shorts)</option>
              </select>
            </div>
          </div>
          <label style="display:flex;gap:10px;align-items:center;font-weight:500">
            <input type="checkbox" id="materialSom" style="width:auto" ${m.somOriginal ? "checked" : ""}>
            Manter o som original dos meus vídeos (baixinho, junto com a narração)
          </label>
        </div>
      </div>

      <div class="agents-intro" style="text-align:left" id="materialFilesBox"></div>
      <div id="materialJobBox"></div>
    </div>
  `;

  document.getElementById("materialProjectSelect").addEventListener("change", event => {
    selectedProjectId = event.target.value;
    renderMaterialPage();
  });

  const guardar = (id, campo, converter, evento) => {
    document.getElementById(id).addEventListener(evento || "input", event => {
      m[campo] = converter(event.target);
      salvarProjetos();
    });
  };

  guardar("materialBriefing", "briefing", el => el.value);
  guardar("materialDuracao", "duracaoSeg", el => Number(el.value), "change");
  guardar("materialOrientacao", "orientacao", el => el.value, "change");
  guardar("materialSom", "somOriginal", el => el.checked, "change");

  renderMaterialFiles();
  renderMaterialJob();
  carregarMaterial();
  iniciarKeepAliveMaterial();
}

function iniciarKeepAliveMaterial() {
  if (materialKeepAlive) return;

  // O servidor gratuito dorme depois de uns 15 minutos sem uso e apaga os arquivos.
  materialKeepAlive = setInterval(() => {
    if (document.getElementById("materialFilesBox") || materialRodando()) {
      fetch(`${API_URL}/`).catch(() => {});
    }
  }, 4 * 60 * 1000);
}

// ---------- Arquivos ----------

function renderMaterialFiles() {
  const caixa = document.getElementById("materialFilesBox");
  const project = getSelectedProject();

  if (!caixa || !project) return;

  const ocupado = materialRodando() || material.enviando;

  caixa.innerHTML = `
    <h3>2. Fotos e vídeos</h3>
    <div class="agent-form">
      ${material.avisoReinicio ? `<p class="approval-warning" style="color:inherit">⚠ O servidor reiniciou e apagou o material enviado. Envie as fotos e os vídeos de novo.</p>` : ""}

      <div class="agent-actions">
        <label class="primary-button" for="materialInput" style="display:inline-flex;margin:0;${ocupado ? "opacity:.5;pointer-events:none" : ""}">
          ＋ Escolher fotos e vídeos
        </label>
        <input type="file" id="materialInput" multiple accept="image/jpeg,image/png,image/webp,video/*" style="display:none" ${ocupado ? "disabled" : ""}>
      </div>

      <p class="agent-form-note">
        Aceita JPG, PNG, WEBP, MP4, MOV e WEBM. Até 12 arquivos, 400 MB cada.
        Fotos em HEIC não funcionam: envie em JPG. Os arquivos ficam no servidor só por algumas horas.
      </p>

      ${material.envios.map(e => `
        <div class="agent-placeholder" style="text-align:left;padding:12px">
          <strong style="margin:0 0 6px">${escapeHTML(e.nome)}</strong>
          ${e.erro
            ? `<span>⚠ ${escapeHTML(e.erro)}</span>`
            : `<div style="height:8px;border-radius:5px;background:var(--surface2);overflow:hidden"><div style="height:100%;width:${e.pct}%;background:var(--accent);transition:width .3s"></div></div>
               <small>${e.pct >= 100 ? "Processando..." : `Enviando ${e.pct}%`}</small>`}
        </div>
      `).join("")}

      ${material.arquivos.length ? `
        <div class="project-list">
          ${material.arquivos.map(a => `
            <div class="project-row">
              <div class="project-thumb">${a.tipo === "video" ? "🎬" : "🖼"}</div>
              <div class="project-info">
                <strong>${escapeHTML(a.id)} • ${escapeHTML(a.nome)}</strong>
                <small>${a.tipo === "video" ? `Vídeo ${Math.round(a.duracao)} s${a.temAudio ? " com áudio" : ""}` : "Foto"} • ${formatarTamanho(a.tamanho)}</small>
              </div>
              <button type="button" class="text-button" data-remover="${escapeHTML(a.id)}" ${ocupado ? "disabled" : ""} aria-label="Remover">✕</button>
            </div>
          `).join("")}
        </div>
      ` : `<p class="agent-form-note">Nenhum arquivo enviado ainda.</p>`}
    </div>
  `;

  const entrada = document.getElementById("materialInput");

  if (entrada) {
    entrada.addEventListener("change", () => {
      const lista = Array.from(entrada.files || []);
      entrada.value = "";
      if (lista.length) enviarArquivosMaterial(lista);
    });
  }

  caixa.querySelectorAll("[data-remover]").forEach(botao => {
    botao.addEventListener("click", () => removerArquivoMaterial(botao.dataset.remover));
  });
}

function tokenOuLogin() {
  const token = sessionStorage.getItem("youtubeAIToken");

  if (!token) {
    mostrarLogin();
    return null;
  }

  return token;
}

function enviarParteXHR(url, blob, token, aoProgredir) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");

    xhr.upload.onprogress = evento => {
      if (evento.lengthComputable) aoProgredir(evento.loaded);
    };

    xhr.onload = () => {
      let dados = {};
      try { dados = JSON.parse(xhr.responseText); } catch { dados = {}; }
      resolve({ status: xhr.status, dados });
    };

    xhr.onerror = () => reject(new Error("Falha de conexão."));
    xhr.ontimeout = () => reject(new Error("Falha de conexão."));
    xhr.timeout = 180000;

    xhr.send(blob);
  });
}

async function enviarUmArquivo(project, arquivo, registro) {
  const token = tokenOuLogin();
  if (!token) throw new Error("Sessão expirada.");

  const TAMANHO_PARTE = 8 * 1024 * 1024;
  const total = Math.max(1, Math.ceil(arquivo.size / TAMANHO_PARTE));
  const envioId = "u" + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  let resultado = null;

  for (let i = 0; i < total; i++) {
    const parte = arquivo.slice(i * TAMANHO_PARTE, (i + 1) * TAMANHO_PARTE);
    const url =
      `${API_URL}/api/material/${encodeURIComponent(project.id)}/parte` +
      `?u=${envioId}&i=${i}&n=${total}&tam=${arquivo.size}&nome=${encodeURIComponent(arquivo.name)}`;

    let sucesso = false;
    let ultimoErro = "Falha de conexão.";

    for (let tentativa = 0; tentativa < 4 && !sucesso; tentativa++) {
      if (tentativa > 0) await new Promise(r => setTimeout(r, 1500 * tentativa));

      try {
        const resposta = await enviarParteXHR(url, parte, token, carregado => {
          registro.pct = Math.min(99, Math.round(((i * TAMANHO_PARTE + carregado) / arquivo.size) * 100));
          renderMaterialFiles();
        });

        if (resposta.status === 401) {
          mostrarLogin();
          throw new Error("Sessão expirada.");
        }

        if (resposta.status === 200) {
          sucesso = true;
          if (resposta.dados.finalizado) resultado = resposta.dados.arquivo;
        } else if (resposta.status >= 400 && resposta.status < 500) {
          throw Object.assign(new Error(resposta.dados.erro || "Não foi possível enviar."), { definitivo: true });
        } else {
          ultimoErro = resposta.dados.erro || "Erro no servidor.";
        }
      } catch (erro) {
        if (erro.definitivo || erro.message === "Sessão expirada.") throw erro;
        ultimoErro = erro.message;
      }
    }

    if (!sucesso) throw new Error(ultimoErro);
  }

  return resultado;
}

async function enviarArquivosMaterial(lista) {
  const project = getSelectedProject();

  if (!project || material.enviando) return;

  const m = dadosMaterial(project);
  material.enviando = true;
  material.avisoReinicio = false;

  for (const arquivo of lista) {
    const registro = { nome: arquivo.name, pct: 0, erro: "" };
    material.envios.push(registro);

    const nomeMinusculo = arquivo.name.toLowerCase();

    if (/\.(heic|heif)$/.test(nomeMinusculo)) {
      registro.erro = "Foto em HEIC não é aceita. Envie em JPG.";
      renderMaterialFiles();
      continue;
    }

    if (arquivo.size > 400 * 1024 * 1024) {
      registro.erro = "Arquivo maior que 400 MB.";
      renderMaterialFiles();
      continue;
    }

    renderMaterialFiles();

    try {
      const salvo = await enviarUmArquivo(project, arquivo, registro);

      material.envios = material.envios.filter(e => e !== registro);

      if (salvo) {
        material.arquivos.push(salvo);
        m.qtdEnviados = (m.qtdEnviados || 0) + 1;
        salvarProjetos();
      }
    } catch (erro) {
      registro.erro = erro.message === "Failed to fetch" ? "Não foi possível conectar ao servidor." : erro.message;
    }

    renderMaterialFiles();
  }

  material.enviando = false;
  renderMaterialFiles();
  renderMaterialJob();
}

async function removerArquivoMaterial(id) {
  const project = getSelectedProject();
  const token = tokenOuLogin();

  if (!project || !token) return;

  try {
    const resposta = await fetch(`${API_URL}/api/material/${encodeURIComponent(project.id)}/remover`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
      body: JSON.stringify({ arquivo: id })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      showToast(dados.erro || "Não foi possível remover.");
      return;
    }

    material.arquivos = dados.arquivos;
    renderMaterialFiles();
    renderMaterialJob();
  } catch {
    showToast("Não foi possível conectar ao servidor.");
  }
}

// ---------- Andamento da producao ----------

function agendarMaterial(espera) {
  clearTimeout(material.timer);
  material.timer = setTimeout(carregarMaterial, espera);
}

async function carregarMaterial() {
  const project = projects.find(p => p.id === material.projectId);
  const token = sessionStorage.getItem("youtubeAIToken");

  if (!project || !token) return;

  const m = dadosMaterial(project);

  try {
    const resposta = await fetch(
      `${API_URL}/api/material/${encodeURIComponent(project.id)}?tem=${Object.keys(m.textos).join(",")}`,
      { headers: { "Authorization": `Bearer ${token}` } }
    );

    if (resposta.status === 401) {
      mostrarLogin();
      return;
    }

    const dados = await resposta.json();
    material.falhas = 0;

    material.arquivos = dados.arquivos || [];
    material.avisoReinicio = material.arquivos.length === 0 && (m.qtdEnviados || 0) > 0 && !m.video;

    const job = dados.job || { status: "nenhum" };
    let mudou = false;

    for (const [indice, texto] of Object.entries(job.resultados || {})) {
      m.textos[indice] = texto;
      mudou = true;
    }

    if (job.plano) {
      m.plano = job.plano;
      mudou = true;
    }

    if (job.status === "concluido") {
      m.video = { pronto: true, duracao: job.duracao };
      mudou = true;
    }

    if (mudou) salvarProjetos();

    material.job = job;

    renderMaterialFiles();
    renderMaterialJob();

    if (job.status === "rodando") agendarMaterial(3000);

  } catch {
    material.falhas++;

    if (materialRodando() && material.falhas < 8) {
      agendarMaterial(6000);
    } else if (materialRodando()) {
      material.job = { status: "erro", erro: "Perdi a conexão com o servidor. Abra esta página de novo para verificar." };
      renderMaterialJob();
    }
  }
}

async function acaoMaterial(rota, corpo) {
  const project = getSelectedProject();
  const token = tokenOuLogin();

  if (!project || !token) return false;

  try {
    const resposta = await fetch(`${API_URL}/api/material/${encodeURIComponent(project.id)}/${rota}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
      body: JSON.stringify(corpo || {})
    });

    let dados = {};
    try { dados = await resposta.json(); } catch { dados = {}; }

    if (resposta.status === 401) {
      mostrarLogin();
      return false;
    }

    if (!resposta.ok && !(resposta.status === 409 && /já está em produção/i.test(dados.erro || ""))) {
      material.job = { status: "erro", erro: dados.erro || "Não foi possível continuar." };
      renderMaterialJob();
      return false;
    }

    return true;

  } catch (erro) {
    material.job = { status: "erro", erro: "Não foi possível conectar ao servidor. Ele pode estar acordando: aguarde um minuto e tente de novo." };
    renderMaterialJob();
    return false;
  }
}

async function iniciarMaterial(instrucoes) {
  const project = getSelectedProject();

  if (!project || materialRodando() || material.enviando) return;

  const m = dadosMaterial(project);

  m.textos = {};
  m.plano = null;
  m.video = null;
  m.aprovado = false;
  m.divulgacao = "";
  salvarProjetos();

  material.job = { status: "rodando", passo: 0, totalPassos: 8, mensagem: "Iniciando..." };
  renderMaterialFiles();
  renderMaterialJob();

  const ok = await acaoMaterial("iniciar", {
    nome: project.name,
    briefing: m.briefing,
    instrucoes: instrucoes || "",
    duracaoSeg: m.duracaoSeg,
    orientacao: m.orientacao,
    somOriginal: m.somOriginal
  });

  if (ok) agendarMaterial(1500);
  else renderMaterialFiles();
}

async function montarMaterial() {
  const project = getSelectedProject();

  if (!project || materialRodando()) return;

  const m = dadosMaterial(project);
  m.aprovado = false;
  m.video = null;
  salvarProjetos();

  material.job = { ...(material.job || {}), status: "rodando", passo: 5, totalPassos: 8, mensagem: "Iniciando a montagem..." };
  renderMaterialFiles();
  renderMaterialJob();

  const ok = await acaoMaterial("montar", {});

  if (ok) agendarMaterial(1500);
  else renderMaterialFiles();
}

async function cancelarMaterial() {
  const project = getSelectedProject();
  const token = tokenOuLogin();

  if (!project || !token) return;

  try {
    await fetch(`${API_URL}/api/producao/${encodeURIComponent(project.id + "-mat")}/cancelar`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` }
    });

    showToast("Cancelando...");
  } catch {
    showToast("Não foi possível cancelar agora.");
  }
}

async function gerarDivulgacaoMaterial() {
  const project = getSelectedProject();
  const token = tokenOuLogin();

  if (!project || !token) return;

  const m = dadosMaterial(project);

  if (!m.aprovado) {
    showToast("Aprove o vídeo primeiro.");
    return;
  }

  const botao = document.getElementById("materialDivulgacaoButton");

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Preparando...";
  }

  try {
    const resposta = await fetch(`${API_URL}/api/material/${encodeURIComponent(project.id)}/divulgacao`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
      body: JSON.stringify({ aprovado: true, nome: project.name })
    });

    const dados = await resposta.json();

    if (!resposta.ok) throw new Error(dados.erro || "Não foi possível gerar.");

    m.divulgacao = dados.resultado;
    salvarProjetos();
    showToast("Divulgação pronta!");

  } catch (erro) {
    showToast(erro.message === "Failed to fetch" ? "Não foi possível conectar ao servidor." : erro.message);
  }

  renderMaterialJob();
}

function textoMaterial(m, indice, titulo, aberto) {
  const texto = m.textos[indice];

  if (!texto) return "";

  return `
    <details style="margin-top:10px" ${aberto ? "open" : ""}>
      <summary style="cursor:pointer;font-weight:600">${escapeHTML(titulo)}</summary>
      <div style="white-space:pre-wrap;font-size:13px;line-height:1.55;margin-top:8px;color:var(--muted)">${escapeHTML(texto)}</div>
    </details>
  `;
}

function renderMaterialJob() {
  const caixa = document.getElementById("materialJobBox");
  const project = getSelectedProject();

  if (!caixa || !project) return;

  const m = dadosMaterial(project);
  const job = material.job || { status: "nenhum" };
  const pode = material.arquivos.length > 0 && !material.enviando;
  let corpo = "";

  const detalhes =
    textoMaterial(m, 0, "Análise do material") +
    textoMaterial(m, 1, "Ideia do vídeo") +
    textoMaterial(m, 3, "Roteiro final (narração)");

  if (job.status === "rodando") {
    const total = job.totalPassos || 8;
    const pct = Math.min(100, Math.round(((job.passo || 0) / total) * 100));

    corpo = `
      <p><strong>${escapeHTML(job.mensagem || "Trabalhando...")}</strong></p>
      <div style="height:10px;border-radius:6px;background:var(--surface2);overflow:hidden;margin:10px 0">
        <div style="height:100%;width:${pct}%;background:var(--accent);transition:width .4s"></div>
      </div>
      <p class="agent-form-note">Mantenha esta página aberta até terminar.</p>
      <div class="agent-actions">
        <button type="button" class="secondary-button" id="materialCancelButton">Cancelar</button>
      </div>
      ${detalhes}
    `;

  } else if (job.status === "aguardando_aprovacao" || job.status === "concluido") {
    const plano = job.plano || m.plano || [];
    const concluido = job.status === "concluido" || (m.video && m.video.pronto);

    corpo = `
      ${concluido ? `
        <div class="agent-placeholder" style="margin-bottom:14px">
          <p><strong>🎬 Vídeo pronto</strong>${m.video && m.video.duracao ? ` • ${escapeHTML(formatarDuracao(m.video.duracao))}` : ""}</p>
          <div id="materialVideoBox"></div>
          <div class="agent-actions" style="justify-content:center;margin-top:10px">
            <button type="button" class="primary-button" id="materialWatchButton">Assistir</button>
            <button type="button" class="secondary-button" id="materialDownloadVideoButton">Baixar vídeo</button>
            <button type="button" class="secondary-button" id="materialDownloadAudioButton">Baixar narração (MP3)</button>
          </div>
          <p class="agent-form-note" style="margin-top:12px">Os arquivos ficam no servidor só por algumas horas. Baixe o vídeo assim que ele ficar pronto.</p>
          ${m.aprovado
            ? `<p class="agent-form-note">✓ Vídeo aprovado.</p>
               <div class="agent-actions" style="justify-content:center">
                 <button type="button" class="primary-button" id="materialDivulgacaoButton">${m.divulgacao ? "Gerar divulgação de novo" : "Gerar título, descrição e hashtags"}</button>
               </div>`
            : `<div class="agent-actions" style="justify-content:center">
                 <button type="button" class="primary-button" id="materialApproveButton">Já assisti e aprovo o vídeo</button>
               </div>`}
          ${m.divulgacao ? `
            <div style="margin-top:12px;text-align:left">
              <label for="materialDivulgacaoText">Divulgação (você pode editar)</label>
              <textarea id="materialDivulgacaoText" rows="14">${escapeHTML(m.divulgacao)}</textarea>
              <div class="agent-actions" style="margin-top:8px">
                <button type="button" class="secondary-button" id="materialCopyDivulgacaoButton">Copiar texto</button>
              </div>
            </div>` : ""}
        </div>
      ` : `
        <p><strong>3. Confira o plano de cenas</strong></p>
        <p class="agent-form-note">Cada cena mostra qual foto ou vídeo entra enquanto o trecho da narração é falado. Se estiver bom, aprove para montar o vídeo.</p>
      `}

      <div style="margin-top:10px">
        ${plano.map(p => `
          <div class="project-row" style="margin-bottom:8px;align-items:flex-start">
            <div class="project-thumb">${p.tipo === "video" ? "🎬" : "🖼"}</div>
            <div class="project-info" style="white-space:normal">
              <strong style="white-space:normal">Cena ${p.n} • ${escapeHTML(p.arquivo)}${p.tipo === "video" ? ` (a partir de ${Number(p.inicio).toFixed(0)} s)` : ""}</strong>
              <small style="white-space:normal">${escapeHTML(p.texto.length > 220 ? p.texto.slice(0, 220) + "..." : p.texto)}</small>
            </div>
          </div>
        `).join("")}
      </div>

      ${!concluido ? `
        <div class="agent-actions">
          <button type="button" class="primary-button" id="materialMontarButton">Aprovar plano e montar o vídeo</button>
        </div>
      ` : ""}

      <div style="margin-top:14px">
        <label for="materialAjustes">Quer mudar algo? Descreva e refaça a ideia, o roteiro e o plano</label>
        <textarea id="materialAjustes" rows="2" maxlength="1000" placeholder="Ex.: comece pelo vídeo da praia, deixe o texto mais curto e divertido."></textarea>
        <div class="agent-actions" style="margin-top:8px">
          <button type="button" class="secondary-button" id="materialRefazerButton" ${pode ? "" : "disabled"}>Refazer com esses ajustes</button>
        </div>
      </div>
      ${detalhes}
    `;

  } else {
    corpo = `
      <p>Quando terminar de enviar o material, os agentes analisam tudo e preparam o plano. Você confere o plano antes da montagem do vídeo.</p>
      ${job.status === "erro" ? `<p class="approval-warning" style="color:inherit">⚠ ${escapeHTML(job.erro || "Ocorreu um erro.")}</p>` : ""}
      ${job.status === "cancelado" ? `<p class="agent-form-note">Cancelado. O que já foi analisado foi mantido.</p>` : ""}
      <div class="agent-actions">
        <button type="button" class="primary-button" id="materialStartButton" ${pode ? "" : "disabled"}>Analisar e criar o plano</button>
      </div>
      ${!pode && !material.enviando ? `<p class="agent-form-note">Envie pelo menos uma foto ou vídeo para começar.</p>` : ""}
      ${detalhes}
    `;
  }

  caixa.innerHTML = `
    <div class="agents-intro" style="text-align:left">
      <h3>${job.status === "aguardando_aprovacao" || job.status === "concluido" ? "Resultado" : "3. Criar o vídeo"}</h3>
      <div class="agent-form">${corpo}</div>
    </div>
  `;

  ligarMaterialJob(m);
}

function ligarMaterialJob(m) {
  const pegar = id => document.getElementById(id);

  const iniciar = pegar("materialStartButton");
  if (iniciar) iniciar.addEventListener("click", () => iniciarMaterial(""));

  const refazer = pegar("materialRefazerButton");
  if (refazer) {
    refazer.addEventListener("click", () => {
      const ajustes = pegar("materialAjustes");
      iniciarMaterial(ajustes ? ajustes.value.trim() : "");
    });
  }

  const montar = pegar("materialMontarButton");
  if (montar) montar.addEventListener("click", montarMaterial);

  const cancelar = pegar("materialCancelButton");
  if (cancelar) cancelar.addEventListener("click", cancelarMaterial);

  const abrir = async arquivo => {
    const project = getSelectedProject();
    return project ? pedirLinkArquivo({ id: project.id + "-mat" }, arquivo) : null;
  };

  const assistir = pegar("materialWatchButton");
  if (assistir) {
    assistir.addEventListener("click", async () => {
      const url = await abrir("video.mp4");
      const caixa = pegar("materialVideoBox");

      if (url && caixa) {
        caixa.innerHTML = `<video controls playsinline preload="metadata" style="width:100%;max-height:70vh;border-radius:10px;margin-top:10px;background:#000" src="${escapeHTML(url)}"></video>`;
      }
    });
  }

  const baixarVideo = pegar("materialDownloadVideoButton");
  if (baixarVideo) {
    baixarVideo.addEventListener("click", async () => {
      const url = await abrir("video.mp4");
      if (url) window.open(`${url}&baixar=1`, "_blank");
    });
  }

  const baixarAudio = pegar("materialDownloadAudioButton");
  if (baixarAudio) {
    baixarAudio.addEventListener("click", async () => {
      const url = await abrir("narracao.mp3");
      if (url) window.open(`${url}&baixar=1`, "_blank");
    });
  }

  const aprovar = pegar("materialApproveButton");
  if (aprovar) {
    aprovar.addEventListener("click", () => {
      if (confirm("Confirme: você já assistiu ao vídeo final e aprova a divulgação?")) {
        m.aprovado = true;
        salvarProjetos();
        renderMaterialJob();
        showToast("Vídeo aprovado.");
      }
    });
  }

  const divulgar = pegar("materialDivulgacaoButton");
  if (divulgar) divulgar.addEventListener("click", gerarDivulgacaoMaterial);

  const campo = pegar("materialDivulgacaoText");
  if (campo) {
    campo.addEventListener("input", () => {
      m.divulgacao = campo.value;
      salvarProjetos();
    });
  }

  const copiar = pegar("materialCopyDivulgacaoButton");
  if (copiar) {
    copiar.addEventListener("click", async () => {
      const texto = pegar("materialDivulgacaoText");
      if (!texto) return;

      try {
        await navigator.clipboard.writeText(texto.value);
      } catch {
        texto.select();
        document.execCommand("copy");
      }

      showToast("Texto copiado!");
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
  media: ["Vídeo com meu material", "Vídeo com o meu material", "Envie suas fotos e vídeos e os agentes criam o vídeo."],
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

  } else if (page === "media") {
    renderMaterialPage();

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

const navMaterial = document.querySelector('.nav-link[data-page="media"]');
if (navMaterial) navMaterial.innerHTML = "<span>▣</span> Vídeo com meu material";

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
