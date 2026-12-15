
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

    if (apagouSeguintes) project.videoApproved = false;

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
