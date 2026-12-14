
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");
const crypto = require("crypto");
require("dotenv").config();

const app = express();

app.set("trust proxy", 1);

app.use(cors({
  origin: [
    "https://igrejamontedasoliveirasgyn-sys.github.io"
  ]
}));

app.use(express.json({ limit: "2mb" }));

// Página de verificação do servidor
app.get("/", (req, res) => {
  res.json({
    status: "online",
    sistema: "YouTube AI Studio",
    mensagem: "Servidor funcionando!"
  });
});

// Controle de tentativas de login
const tentativasLogin = new Map();
const LIMITE_TENTATIVAS = 5;
const TEMPO_BLOQUEIO = 15 * 60 * 1000;

// Criar token de sessão
function criarToken() {
  const validade = Date.now() + (12 * 60 * 60 * 1000);

  const payload = Buffer.from(
    JSON.stringify({ exp: validade })
  ).toString("base64url");

  const assinatura = crypto
    .createHmac("sha256", process.env.SESSION_SECRET)
    .update(payload)
    .digest("base64url");

  return `${payload}.${assinatura}`;
}

// Validar token de sessão
function validarToken(token) {
  try {
    if (!process.env.SESSION_SECRET) return false;

    const partes = token.split(".");
    if (partes.length !== 2) return false;

    const [payload, assinatura] = partes;

    const assinaturaEsperada = crypto
      .createHmac("sha256", process.env.SESSION_SECRET)
      .update(payload)
      .digest();

    const assinaturaRecebida = Buffer.from(
      assinatura,
      "base64url"
    );

    if (
      assinaturaRecebida.length !== assinaturaEsperada.length ||
      !crypto.timingSafeEqual(
        assinaturaRecebida,
        assinaturaEsperada
      )
    ) {
      return false;
    }

    const dados = JSON.parse(
      Buffer.from(payload, "base64url").toString()
    );

    return Number.isFinite(dados.exp) &&
      dados.exp > Date.now();

  } catch {
    return false;
  }
}

// Rota de entrada com senha
app.post("/api/login", (req, res) => {
  const senhaConfigurada = process.env.APP_PASSWORD;
  const segredoConfigurado = process.env.SESSION_SECRET;

  if (!senhaConfigurada || !segredoConfigurado) {
    return res.status(503).json({
      erro: "Configuração de acesso incompleta no servidor."
    });
  }

  const ip = req.ip;
  const agora = Date.now();
  const bloqueio = tentativasLogin.get(ip);

  if (bloqueio && bloqueio.ate > agora) {
    return res.status(429).json({
      erro: "Muitas tentativas. Aguarde 15 minutos."
    });
  }

  if (bloqueio && bloqueio.ate <= agora) {
    tentativasLogin.delete(ip);
  }

  const senhaRecebida = req.body?.senha;

  if (typeof senhaRecebida !== "string") {
    return res.status(400).json({
      erro: "Informe a senha."
    });
  }

  const senhaEsperada = Buffer.from(senhaConfigurada);
  const senhaInformada = Buffer.from(senhaRecebida);

  const senhaCorreta =
    senhaEsperada.length === senhaInformada.length &&
    crypto.timingSafeEqual(senhaEsperada, senhaInformada);

  if (!senhaCorreta) {
    const atual = tentativasLogin.get(ip) || {
      quantidade: 0,
      ate: agora + TEMPO_BLOQUEIO
    };

    atual.quantidade++;

    if (atual.quantidade >= LIMITE_TENTATIVAS) {
      atual.ate = agora + TEMPO_BLOQUEIO;
    }

    tentativasLogin.set(ip, atual);

    return res.status(401).json({
      erro: "Senha incorreta."
    });
  }

  tentativasLogin.delete(ip);

  return res.json({
    sucesso: true,
    token: criarToken()
  });
});

// Proteção das rotas que usam inteligência artificial
function exigirAutenticacao(req, res, next) {
  const autorizacao = req.headers.authorization || "";

  if (!autorizacao.startsWith("Bearer ")) {
    return res.status(401).json({
      erro: "Acesso não autorizado. Faça login."
    });
  }

  const token = autorizacao.slice(7);

  if (!validarToken(token)) {
    return res.status(401).json({
      erro: "Sessão inválida ou expirada. Entre novamente."
    });
  }

  next();
}

// Chat protegido
app.post("/api/chat", exigirAutenticacao, async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({
        erro: "Serviço de inteligência artificial não configurado."
      });
    }

    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        erro: "Envie uma lista de mensagens."
      });
    }

    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const resposta = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: messages,
      temperature: 0.7
    });

    return res.json({
      resposta: resposta.choices[0].message.content
    });

  } catch (erro) {
    console.error("Erro ao consultar a inteligência artificial.");

    return res.status(500).json({
      erro: "Não foi possível gerar a resposta."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`YouTube AI Studio online na porta ${PORT}`);
});
