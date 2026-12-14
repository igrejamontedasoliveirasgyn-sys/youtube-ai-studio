
// ========================================
// YOUTUBE AI STUDIO
// AUTENTICAÇÃO, PROJETOS E 16 AGENTES
// ========================================

const API_URL = "https://youtube-ai-studio-p7lr.onrender.com";

// ========================================
// ELEMENTOS PRINCIPAIS
// ========================================

const loginScreen = document.getElementById("loginScreen");
const loginForm = document.getElementById("loginForm");
const loginPassword = document.getElementById("loginPassword");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");
const appShell = document.getElementById("appShell");

// ========================================
// AUTENTICAÇÃO
// ========================================

function abrirPainel() {
  loginScreen.style.display = "none";
  appShell.style.display = "";
}

function mostrarLogin() {
  sessionStorage.removeItem("youtubeAIToken");
  appShell.style.display = "none";
  loginScreen.style.display = "flex";
}

const tokenSalvo = sessionStorage.getItem("youtubeAIToken");

if (tokenSalvo) {
  abrirPainel();
} else {
  mostrarLogin();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const senha = loginPassword.value;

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
      headers: {
        "Content-Type": "application/json"
      },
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
        ? "Não foi possível conectar ao servidor. Tente novamente."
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
  projects = JSON.parse(
    localStorage.getItem("youtubeAIProjects") || "[]"
  );

  if (!Array.isArray(projects)) projects = [];
} catch {
  projects = [];
}

// Adiciona identificadores aos projetos antigos,
// sem apagar os dados que já estavam salvos.
let houveMigracao = false;

projects.forEach(project => {
  if (!project.id) {
    project.id = `projeto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    houveMigracao = true;
  }

  if (!project.planning) {
    project.planning = null;
  }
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

  window.clearTimeout(showToast.timer);

  showToast.timer = window.setTimeout(() => {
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

  if (button) {
    button.addEventListener("click", openModal);
  }
});

["modalClose", "cancelModal"].forEach(id => {
  const button = document.getElementById(id);

  if (button) {
    button.addEventListener("click", closeModal);
  }
});

modal.addEventListener("click", event => {
  if (event.target === modal) closeModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

// ========================================
// SEGURANÇA DE TEXTO HTML
// ========================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

// ========================================
// EXIBIR PROJETOS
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
    videoApproved: false
  };

  if (!project.name || !project.topic) return;

  projects.unshift(project);

  salvarProjetos();
  renderProjects();

  form.reset();
  closeModal();

  showToast("Projeto criado e salvo neste navegador.");
});

// ========================================
// 16 AGENTES DO YOUTUBE AI STUDIO
// ========================================

const agents = [
  {
    name: "Planejador de Conteúdo",
    role: "Define a ideia, o público e o objetivo do vídeo.",
    task: "Organizar o planejamento inicial do projeto."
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
    task: "Preparar um roteiro para um vídeo de 15 a 20 minutos."
  },
  {
    name: "Revisor de Roteiro",
    role: "Revisa o texto e melhora sua qualidade.",
    task: "Verificar clareza, coerência, linguagem e conteúdo."
  },
  {
    name: "Diretor de Narração",
    role: "Define como a narração deverá ser apresentada.",
    task: "Preparar as orientações de voz, ritmo e interpretação."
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
    role: "Prepara as imagens necessárias para o vídeo.",
    task: "Criar as instruções visuais para cada imagem."
  },
  {
    name: "Planejador de Cenas",
    role: "Organiza a sequência das cenas.",
    task: "Montar o planejamento visual e a ordem das cenas."
  },
  {
    name: "Produtor de Vídeo",
    role: "Organiza os materiais para a produção.",
    task: "Preparar a composição do vídeo com os materiais disponíveis."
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
    role: "Prepara a versão final para revisão do usuário.",
    task: "Organizar a entrega do vídeo para aprovação."
  },
  {
    name: "Divulgação no YouTube",
    role: "Prepara a divulgação depois da aprovação do vídeo.",
    task: "Preparar título, descrição, palavras-chave, hashtags e comentário fixado."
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
// ÁREA DOS AGENTES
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
    </button>
  `).join("");

  let detailContent = "";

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
        <span>Uma equipe organizada para conduzir cada etapa da produção do vídeo.</span>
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

  const projectSelect = document.getElementById("agentProjectSelect");

  projectSelect.addEventListener("change", () => {
    selectedProjectId = projectSelect.value;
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
}

// ========================================
// AGENTE 1 - PLANEJADOR DE CONTEÚDO
// ========================================

function renderPlanningAgent(project) {
  if (!project) {
    return `
      <div class="agent-placeholder">
        <h3>Primeiro, crie um projeto</h3>
        <p>O planejamento será salvo dentro do projeto escolhido.</p>
        <button type="button" class="primary-button" id="agentCreateProject">
          Criar projeto
        </button>
      </div>
    `;
  }

  const planning = project.planning || {};

  return `
    <div class="agent-form">
      <h3>Planejamento do vídeo</h3>
      <p>Preencha as informações iniciais para orientar os próximos agentes.</p>

      <form id="planningForm">
        <div class="agent-form-grid">
          <div>
            <label for="planningTopic">Tema principal</label>
            <input id="planningTopic" value="${escapeHTML(planning.topic || project.topic || "")}" required>
          </div>

          <div>
            <label for="planningAudience">Público-alvo</label>
            <input id="planningAudience" value="${escapeHTML(planning.audience || "")}" placeholder="Ex.: adultos interessados no tema">
          </div>

          <div>
            <label for="planningObjective">Objetivo do vídeo</label>
            <input id="planningObjective" value="${escapeHTML(planning.objective || "")}" placeholder="O que o vídeo deve transmitir?">
          </div>

          <div>
            <label for="planningApproach">Abordagem do conteúdo</label>
            <input id="planningApproach" value="${escapeHTML(planning.approach || "")}" placeholder="Ex.: documental, educativo, histórico">
          </div>

          <div>
            <label for="planningDuration">Duração desejada</label>
            <select id="planningDuration">
              <option value="15 a 20 minutos" ${planning.duration === "15 a 20 minutos" || !planning.duration ? "selected" : ""}>15 a 20 minutos</option>
              <option value="20 a 25 minutos" ${planning.duration === "20 a 25 minutos" ? "selected" : ""}>20 a 25 minutos</option>
              <option value="25 a 30 minutos" ${planning.duration === "25 a 30 minutos" ? "selected" : ""}>25 a 30 minutos</option>
            </select>
          </div>

          <div>
            <label for="planningTone">Tom do vídeo</label>
            <select id="planningTone">
              <option value="Sério e documental" ${planning.tone === "Sério e documental" || !planning.tone ? "selected" : ""}>Sério e documental</option>
              <option value="Educativo" ${planning.tone === "Educativo" ? "selected" : ""}>Educativo</option>
              <option value="Inspirador" ${planning.tone === "Inspirador" ? "selected" : ""}>Inspirador</option>
              <option value="Narrativo e envolvente" ${planning.tone === "Narrativo e envolvente" ? "selected" : ""}>Narrativo e envolvente</option>
            </select>
          </div>
        </div>

        <div>
          <label for="planningInstructions">Orientações adicionais</label>
          <textarea id="planningInstructions" rows="4" placeholder="Escreva detalhes importantes para a produção...">${escapeHTML(planning.instructions || "")}</textarea>
        </div>

        <div class="agent-actions">
          <button type="submit" class="primary-button">Salvar planejamento</button>
        </div>
      </form>

      ${planning.savedAt ? `
        <p class="agent-form-note">Último planejamento salvo: ${escapeHTML(planning.savedAt)}</p>
      ` : ""}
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

  project.planning = {
    topic: document.getElementById("planningTopic").value.trim(),
    audience: document.getElementById("planningAudience").value.trim(),
    objective: document.getElementById("planningObjective").value.trim(),
    approach: document.getElementById("planningApproach").value.trim(),
    duration: document.getElementById("planningDuration").value,
    tone: document.getElementById("planningTone").value,
    instructions: document.getElementById("planningInstructions").value.trim(),
    savedAt: new Date().toLocaleString("pt-BR")
  };

  project.topic = project.planning.topic;

  salvarProjetos();
  renderProjects();
  renderAgents();

  showToast("Planejamento salvo no projeto!");
}

// ========================================
// AGENTE 2 - PESQUISADOR
// ========================================

function renderResearchAgent(project) {
  if (!project) {
    return `
      <div class="agent-placeholder">
        <h3>Nenhum projeto selecionado</h3>
        <p>Crie um projeto para iniciar a sequência de produção.</p>
      </div>
    `;
  }

  if (!project.planning) {
    return `
      <div class="agent-placeholder">
        <h3>Aguardando o Agente 1</h3>
        <p>O pesquisador receberá o tema e as orientações depois que o planejamento inicial for salvo.</p>
        <p><strong>Projeto:</strong> ${escapeHTML(project.name)}</p>
      </div>
    `;
  }

  return `
    <div class="agent-form">
      <h3>Informações recebidas do Agente 1</h3>
      <p>Este é o contexto que será encaminhado para a pesquisa.</p>

      <div class="agent-placeholder">
        <p><strong>Tema:</strong> ${escapeHTML(project.planning.topic)}</p>
        <p><strong>Público-alvo:</strong> ${escapeHTML(project.planning.audience || "Não informado")}</p>
        <p><strong>Objetivo:</strong> ${escapeHTML(project.planning.objective || "Não informado")}</p>
        <p><strong>Abordagem:</strong> ${escapeHTML(project.planning.approach || "Não informada")}</p>
        <p><strong>Duração:</strong> ${escapeHTML(project.planning.duration)}</p>
        <p><strong>Tom:</strong> ${escapeHTML(project.planning.tone)}</p>
        <p><strong>Orientações:</strong> ${escapeHTML(project.planning.instructions || "Nenhuma orientação adicional.")}</p>
      </div>

      <p class="agent-form-note">
        A pesquisa automática e a consulta de fontes serão conectadas na etapa de integração com a IA.
      </p>
    </div>
  `;
}

// ========================================
// AGENTES 3 A 15 - ÁREAS DE TRABALHO
// ========================================

function renderPendingAgent(project, index) {
  const agent = agents[index];

  if (!project) {
    return `
      <div class="agent-placeholder">
        <h3>Nenhum projeto selecionado</h3>
        <p>Crie um projeto para utilizar esta área de trabalho.</p>
      </div>
    `;
  }

  const planningStatus = project.planning
    ? "O planejamento inicial já está salvo."
    : "O planejamento inicial ainda precisa ser preenchido pelo Agente 1.";

  return `
    <div class="agent-form">
      <h3>Área de trabalho</h3>
      <p>${escapeHTML(agent.task)}</p>

      <div class="agent-placeholder">
        <p><strong>Projeto:</strong> ${escapeHTML(project.name)}</p>
        <p><strong>Tema:</strong> ${escapeHTML(project.topic)}</p>
        <p>${escapeHTML(planningStatus)}</p>
      </div>

      <p class="agent-form-note">
        Esta etapa será ativada quando a conexão entre os agentes e os serviços de IA for implementada.
        As informações do projeto serão encaminhadas automaticamente, sem precisar digitá-las novamente.
      </p>
    </div>
  `;
}

// ========================================
// AGENTE 16 - DIVULGAÇÃO NO YOUTUBE
// ========================================

function renderPromotionAgent(project) {
  if (!project) {
    return `
      <div class="agent-placeholder">
        <h3>Nenhum projeto selecionado</h3>
        <p>Selecione um projeto para consultar sua situação.</p>
      </div>
    `;
  }

  if (!project.videoApproved) {
    return `
      <div class="agent-placeholder">
        <h3>Etapa bloqueada até a aprovação do vídeo</h3>
        <p>Este agente só será liberado depois que você assistir e aprovar o vídeo final.</p>
        <p><strong>Projeto:</strong> ${escapeHTML(project.name)}</p>
        <p>Quando chegar a hora, você poderá revisar o vídeo antes de autorizar a preparação da divulgação.</p>
      </div>
    `;
  }

  return `
    <div class="agent-form">
      <h3>Preparação da divulgação</h3>
      <p>O vídeo foi marcado como aprovado. Esta área será usada para preparar os materiais de publicação.</p>

      <div class="agent-placeholder">
        <p><strong>Projeto:</strong> ${escapeHTML(project.name)}</p>
        <p>Serão preparados título, descrição, palavras-chave, hashtags, comentário fixado e sugestões de divulgação.</p>
      </div>

      <p class="agent-form-note">
        A publicação no YouTube nunca será feita automaticamente. Você deverá revisar e autorizar qualquer ação de publicação.
      </p>
    </div>
  `;
}

// ========================================
// NAVEGAÇÃO DO SISTEMA
// ========================================

const pageNames = {
  dashboard: [
    "Painel principal",
    "Painel principal",
    ""
  ],
  projects: [
    "Meus projetos",
    "Meus projetos",
    "Aqui ficarão os projetos que você criar."
  ],
  agents: [
    "Agentes de IA",
    "Equipe de agentes de IA",
    "Os 16 agentes do YouTube AI Studio."
  ],
  scripts: [
    "Roteiros",
    "Biblioteca de roteiros",
    "Os roteiros criados para seus vídeos ficarão organizados aqui."
  ],
  media: [
    "Imagens e narração",
    "Imagens e narração",
    "Aqui serão reunidos os materiais visuais e as narrações dos projetos."
  ],
  settings: [
    "Configurações",
    "Configurações do estúdio",
    "As integrações com serviços de IA serão configuradas nas próximas etapas."
  ]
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
        <p style="font-size:11px;margin:7px 0 0">
          Crie seu primeiro projeto para começar.
        </p>
      </div>
    `;

  } else {
    content.innerHTML = `
      <div>
        <div class="empty-art" style="margin:0 auto 12px">✳</div>
        <strong>Área preparada para a próxima etapa</strong>
        <p style="font-size:11px;margin:7px 0 0">
          Esta funcionalidade será construída e conectada depois.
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
// BOTÕES DO MENU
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
// INICIALIZAÇÃO
// ========================================

renderProjects();
