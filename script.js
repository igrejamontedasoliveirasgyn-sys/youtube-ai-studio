
// ========================================
// YOUTUBE AI STUDIO
// AUTENTICAÇÃO E PAINEL PRINCIPAL
// ========================================

const API_URL = "https://youtube-ai-studio-p7lr.onrender.com";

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
  document.getElementById(id).addEventListener("click", closeModal);
});

modal.addEventListener("click", event => {
  if (event.target === modal) closeModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

// ========================================
// EXIBIR PROJETOS
// ========================================

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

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
    name: document.getElementById("projectName").value.trim(),
    topic: document.getElementById("projectTopic").value.trim(),
    category: document.getElementById("projectCategory").value,
    date: new Date().toLocaleDateString("pt-BR")
  };

  if (!project.name || !project.topic) return;

  projects.unshift(project);

  localStorage.setItem(
    "youtubeAIProjects",
    JSON.stringify(projects)
  );

  renderProjects();
  form.reset();
  closeModal();

  showToast("Projeto criado e salvo neste navegador.");
});

renderProjects();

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
    "Os 16 especialistas serão configurados nas próximas etapas."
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

  document.getElementById("secondaryContent").innerHTML =
    page === "projects" && projects.length
      ? `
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
      `
      : `
        <div>
          <div class="empty-art" style="margin:0 auto 12px">✳</div>
          <strong>${page === "projects" ? "Nenhum projeto criado" : "Área preparada para a próxima etapa"}</strong>
          <p style="font-size:11px;margin:7px 0 0">
            Esta funcionalidade será construída e conectada depois.
          </p>
        </div>
      `;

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
