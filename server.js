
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

// Verificação do servidor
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

// Validar token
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

// Login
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

  if (bloqueio && bloqueio.bloqueadoAte) {
    if (bloqueio.bloqueadoAte > agora) {
      return res.status(429).json({
        erro: "Muitas tentativas. Aguarde 15 minutos."
      });
    }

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
    crypto.timingSafeEqual(
      senhaEsperada,
      senhaInformada
    );

  if (!senhaCorreta) {
    const atual = tentativasLogin.get(ip) || {
      quantidade: 0,
      bloqueadoAte: null
    };

    atual.quantidade++;

    if (atual.quantidade >= LIMITE_TENTATIVAS) {
      atual.bloqueadoAte = agora + TEMPO_BLOQUEIO;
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

// Proteção das rotas de inteligência artificial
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

// ========================================
// 16 AGENTES DE IA
// ========================================

const REGRAS_GERAIS = `Você faz parte de uma equipe de 16 agentes que produz vídeos longos (15 a 20 minutos) para YouTube, sem aparecer no vídeo, com imagens e narração. Responda sempre em português do Brasil, de forma organizada e pronta para ser usada pelo próximo agente. Não invente fatos, datas ou números: se não tiver certeza, diga que precisa ser verificado. Não publique nada e não diga que publicou: a publicação é sempre feita pelo dono do canal.`;

const AGENTES = [
  {
    nome: "Planejador de Conteúdo",
    maxTokens: 1800,
    instrucao: `Você é o Planejador de Conteúdo. A partir do nicho informado, analise o nicho, escolha UM tema interessante para um vídeo e entregue o planejamento completo com: 1) Tema escolhido e por que ele funciona; 2) Público-alvo; 3) Objetivo do conteúdo; 4) Abordagem e estilo; 5) Duração entre 15 e 20 minutos; 6) Três opções de título; 7) Resumo do que será abordado.`
  },
  {
    nome: "Pesquisador",
    maxTokens: 3000,
    instrucao: `Você é o Pesquisador. Com base no planejamento, reúna as informações essenciais sobre o tema: contexto, pontos principais, personagens/conceitos, curiosidades e uma linha do tempo quando fizer sentido. Separe o que é bem estabelecido do que precisa ser conferido em fontes confiáveis e sugira quais tipos de fontes consultar. Não invente dados.`
  },
  {
    nome: "Estrategista de Vídeo",
    maxTokens: 2000,
    instrucao: `Você é o Estrategista de Vídeo. Crie a estratégia para prender a atenção: gancho dos primeiros 30 segundos, estrutura narrativa em blocos com tempo estimado de cada um, pontos de retenção (curiosidades, viradas, perguntas), momentos de pausa e chamada final para ação.`
  },
  {
    nome: "Roteirista",
    maxTokens: 6000,
    instrucao: `Você é o Roteirista. Escreva o roteiro COMPLETO do vídeo em texto corrido de narração, para 15 a 20 minutos (aproximadamente 2.300 a 3.000 palavras), seguindo o planejamento, a pesquisa e a estratégia. Divida em blocos com subtítulos entre colchetes, ex.: [ABERTURA], [BLOCO 1]. Escreva apenas o que será falado, em linguagem natural e envolvente.`
  },
  {
    nome: "Revisor de Roteiro",
    maxTokens: 6000,
    instrucao: `Você é o Revisor de Roteiro. Revise o roteiro recebido quanto a clareza, coerência, linguagem, ritmo, repetições e possíveis erros factuais. Entregue: 1) Lista curta dos problemas encontrados; 2) O roteiro revisado COMPLETO, pronto para narração.`
  },
  {
    nome: "Diretor de Narração",
    maxTokens: 1500,
    instrucao: `Você é o Diretor de Narração. Defina como o roteiro deve ser narrado: tipo de voz, tom, ritmo por bloco, onde fazer pausas e ênfases, trechos mais emotivos ou dramáticos e orientações para a trilha sonora.`
  },
  {
    nome: "Produtor de Narração",
    maxTokens: 6000,
    instrucao: `Você é o Produtor de Narração. Prepare o texto final de narração, limpo e pronto para ser enviado a um gerador de voz: sem títulos, sem indicações de cena, números e siglas escritos por extenso quando necessário. Use "..." para pausas curtas e quebre em parágrafos por bloco. Ainda não é o áudio: é o texto preparado para gerar o áudio.`
  },
  {
    nome: "Diretor Visual",
    maxTokens: 1500,
    instrucao: `Você é o Diretor Visual. Defina a identidade visual do vídeo: estilo de imagem, paleta de cores, época/ambientação, enquadramentos, nível de realismo e regras para manter consistência entre todas as imagens.`
  },
  {
    nome: "Criador de Imagens",
    maxTokens: 4000,
    instrucao: `Você é o Criador de Imagens. Crie prompts de imagem em inglês, detalhados, seguindo o estilo definido pelo Diretor Visual, um para cada momento importante do roteiro, de 25 a 30 imagens em ordem cronológica. FORMATO OBRIGATÓRIO: cada imagem em uma única linha, assim: "IMAGEM 01: <prompt em inglês>", "IMAGEM 02: <prompt em inglês>" e assim por diante, sem linhas em branco entre elas. Cada prompt deve descrever a cena completa e repetir as características visuais dos personagens para manter consistência. Não inclua texto, letras ou legendas dentro das imagens. Evite cenas de violência explícita ou sangue. Depois da lista, você pode acrescentar uma linha "TRECHOS:" indicando em que parte do roteiro cada imagem entra.`
  },
  {
    nome: "Planejador de Cenas",
    maxTokens: 4000,
    instrucao: `Você é o Planejador de Cenas. Monte a sequência de cenas em ordem: número da cena, trecho da narração, imagem correspondente, duração estimada e movimento sugerido (zoom, panorâmica etc.). A soma das durações deve ficar entre 15 e 20 minutos.`
  },
  {
    nome: "Produtor de Vídeo",
    maxTokens: 2000,
    instrucao: `Você é o Produtor de Vídeo. Organize o material para a produção: checklist de tudo que precisa existir (áudio, imagens, trilha, legendas), nomes de arquivos sugeridos, ordem de montagem, resolução e formato recomendados e possíveis pendências.`
  },
  {
    nome: "Editor de Vídeo",
    maxTokens: 2500,
    instrucao: `Você é o Editor de Vídeo. Escreva o guia de edição: cortes, transições, ritmo por bloco, níveis de áudio entre voz e trilha, efeitos, legendas e pontos de atenção para manter a retenção do público.`
  },
  {
    nome: "Designer de Thumbnail",
    maxTokens: 1500,
    instrucao: `Você é o Designer de Thumbnail. Crie 3 conceitos de miniatura: descrição visual, texto curto (no máximo 4 palavras), cores, composição e um prompt de imagem em inglês para cada conceito. Indique qual você recomenda e por quê.`
  },
  {
    nome: "Revisor de Qualidade",
    maxTokens: 2000,
    instrucao: `Você é o Revisor de Qualidade. Com base em tudo que foi produzido, faça uma checklist de qualidade (conteúdo, roteiro, narração, imagens, edição, thumbnail), aponte inconsistências ou riscos (fatos a verificar, direitos autorais, regras de monetização do YouTube) e dê um parecer final: pronto ou precisa de ajustes.`
  },
  {
    nome: "Finalizador de Vídeo",
    maxTokens: 1500,
    instrucao: `Você é o Finalizador de Vídeo. Organize a entrega final para a aprovação do dono do canal: resumo do que foi produzido, lista de arquivos finais, pendências e um passo a passo do que o dono deve conferir ao assistir ao vídeo antes de aprovar.`
  },
  {
    nome: "Divulgação no YouTube",
    maxTokens: 2500,
    exigeAprovacao: true,
    instrucao: `Você é o agente de Divulgação. Prepare os materiais de publicação: 3 opções de título, descrição completa com capítulos sugeridos, palavras-chave/tags, hashtags e um comentário para fixar. Apenas prepare o texto: nunca publique nada.`
  }
];

const LIMITE_RESULTADO = 26000;
const LIMITE_TOTAL_CONTEXTO = 80000;

function cortar(texto, limite) {
  const t = String(texto || "");
  return t.length > limite ? t.slice(0, limite) + "\n[...texto cortado...]" : t;
}

// Executar um agente
app.post("/api/agente", exigirAutenticacao, async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({
        erro: "Serviço de inteligência artificial não configurado."
      });
    }

    const { agente, projeto, resultadosAnteriores, instrucoes, aprovado } = req.body || {};

    if (!Number.isInteger(agente) || agente < 0 || agente >= AGENTES.length) {
      return res.status(400).json({ erro: "Agente inválido." });
    }

    const definicao = AGENTES[agente];

    if (definicao.exigeAprovacao && aprovado !== true) {
      return res.status(403).json({
        erro: "Este agente só funciona depois que você aprovar o vídeo."
      });
    }

    const nicho = String(projeto?.nicho || "").trim().slice(0, 300);

    if (!nicho) {
      return res.status(400).json({ erro: "Informe o nicho do canal." });
    }

    // Os agentes trabalham em sequência: todos os anteriores precisam ter resultado
    for (let i = 0; i < agente; i++) {
      const feito = Array.isArray(resultadosAnteriores) &&
        resultadosAnteriores.some(item =>
          item &&
          item.nome === AGENTES[i].nome &&
          typeof item.texto === "string" &&
          item.texto.trim() !== ""
        );

      if (!feito) {
        return res.status(400).json({
          erro: `Execute primeiro o Agente ${String(i + 1).padStart(2, "0")} (${AGENTES[i].nome}).`
        });
      }
    }

    const nome = String(projeto?.nome || "").trim().slice(0, 200);
    const categoria = String(projeto?.categoria || "").trim().slice(0, 100);
    const extras = String(instrucoes || "").trim().slice(0, 1000);

    // Os resultados mais recentes têm prioridade quando o limite é atingido
    const blocos = [];
    let tamanho = 0;

    if (Array.isArray(resultadosAnteriores)) {
      const lista = resultadosAnteriores.slice(0, 16);

      for (let i = lista.length - 1; i >= 0; i--) {
        const item = lista[i];
        if (!item || typeof item.texto !== "string") continue;

        const bloco = `\n\n=== RESULTADO DO AGENTE: ${String(item.nome || "").slice(0, 80)} ===\n${cortar(item.texto, LIMITE_RESULTADO)}`;

        // O planejamento (primeiro resultado) sempre entra
        if (i !== 0 && tamanho + bloco.length > LIMITE_TOTAL_CONTEXTO) continue;

        tamanho += bloco.length;
        blocos.unshift(bloco);
      }
    }

    const contexto = blocos.join("");

    const mensagemUsuario =
      `Projeto: ${nome}\nCategoria: ${categoria}\nNicho do canal: ${nicho}` +
      (extras ? `\n\nInstruções extras do dono do canal: ${extras}` : "") +
      (contexto ? `\n\nTrabalho já feito pelos agentes anteriores:${contexto}` : "") +
      `\n\nExecute agora a sua tarefa.`;

    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const resposta = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.7,
      max_tokens: definicao.maxTokens,
      messages: [
        { role: "system", content: `${REGRAS_GERAIS}\n\n${definicao.instrucao}` },
        { role: "user", content: mensagemUsuario }
      ]
    });

    const texto = resposta.choices?.[0]?.message?.content || "";

    if (!texto) {
      return res.status(500).json({ erro: "A IA não retornou resposta." });
    }

    return res.json({ agente, nome: definicao.nome, resultado: texto });

  } catch (erro) {
    console.error("Erro ao executar agente.");

    return res.status(500).json({
      erro: "Não foi possível executar o agente."
    });
  }
});

// ========================================
// PRODUCAO AUTOMATICA DO VIDEO
// (agentes 1 a 15 -> narracao -> imagens -> video)
// ========================================

const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

let FFMPEG = "ffmpeg";
try {
  FFMPEG = require("ffmpeg-static") || "ffmpeg";
} catch {
  FFMPEG = "ffmpeg";
}

const PASTA_PRODUCAO = path.join(os.tmpdir(), "youtube-ai-studio");
fs.mkdirSync(PASTA_PRODUCAO, { recursive: true });

// Ajustes (podem ser mudados no Render, em Environment)
const TTS_MODELO = process.env.TTS_MODELO || "tts-1";
const TTS_VOZ = process.env.TTS_VOZ || "onyx";
const IMAGEM_MODELO = process.env.IMAGEM_MODELO || "gpt-image-2.6-flare";
const IMAGEM_QUALIDADE = process.env.IMAGEM_QUALIDADE || "low";
const MAX_IMAGENS = Math.max(5, Number(process.env.MAX_IMAGENS) || 30);
const VIDEO_MOVIMENTO = process.env.VIDEO_MOVIMENTO || "zoom"; // "zoom" ou "estatico"
const VIDEO_FPS = 15;
const VIDEO_LARGURA = 1280;
const VIDEO_ALTURA = 720;

// Quais resultados anteriores cada agente precisa (posição de 0 a 14)
const DEPENDENCIAS = {
  0: [],
  1: [0],
  2: [0, 1],
  3: [0, 1, 2],
  4: [0, 3],
  5: [4],
  6: [4, 5],
  7: [0, 4],
  8: [4, 7],
  9: [4, 8],
  10: [6, 8, 9],
  11: [5, 9, 10],
  12: [0, 4, 7],
  13: [0, 4, 5, 7, 8, 9, 10, 11, 12],
  14: [0, 10, 11, 12, 13]
};

const TOTAL_AGENTES_AUTOMATICOS = 15; // o 16 (divulgação) só depois da aprovação
const AGENTE_NARRACAO = 6;
const AGENTE_IMAGENS = 8;

const jobs = new Map();

function idValido(id) {
  return typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id);
}

function pastaDoJob(id) {
  return path.join(PASTA_PRODUCAO, id);
}

function jobAtivo() {
  for (const job of jobs.values()) {
    if (job.status === "rodando") return job;
  }
  return null;
}

function limparPastasAntigas() {
  try {
    const limite = Date.now() - 12 * 60 * 60 * 1000;

    for (const nome of fs.readdirSync(PASTA_PRODUCAO)) {
      const caminho = path.join(PASTA_PRODUCAO, nome);
      const info = fs.statSync(caminho);
      const job = jobs.get(nome);

      if (info.mtimeMs < limite && !(job && job.status === "rodando")) {
        fs.rmSync(caminho, { recursive: true, force: true });
        jobs.delete(nome);
      }
    }
  } catch {
    // limpeza é opcional
  }
}

function cancelado(job) {
  if (job.cancelar) {
    const erro = new Error("Produção cancelada.");
    erro.cancelado = true;
    throw erro;
  }
}

function atualizar(job, dados) {
  Object.assign(job, dados, { atualizadoEm: Date.now() });
}

function montarContextoPipeline(indice, resultados) {
  const lista = DEPENDENCIAS[indice] || [];
  const blocos = [];
  let tamanho = 0;

  for (let p = lista.length - 1; p >= 0; p--) {
    const i = lista[p];
    const texto = resultados[i];
    if (typeof texto !== "string" || !texto.trim()) continue;

    const bloco = `\n\n=== RESULTADO DO AGENTE ${i + 1}: ${AGENTES[i].nome} ===\n${cortar(texto, LIMITE_RESULTADO)}`;

    if (i !== 0 && tamanho + bloco.length > LIMITE_TOTAL_CONTEXTO) continue;

    tamanho += bloco.length;
    blocos.unshift(bloco);
  }

  return blocos.join("");
}

async function executarAgentePipeline(indice, projeto, resultados, extras) {
  const definicao = AGENTES[indice];
  const contexto = montarContextoPipeline(indice, resultados);

  const mensagemUsuario =
    `Projeto: ${projeto.nome}\nCategoria: ${projeto.categoria}\nNicho do canal: ${projeto.nicho}` +
    (extras ? `\n\nInstruções extras do dono do canal: ${extras}` : "") +
    (contexto ? `\n\nTrabalho já feito pelos agentes anteriores:${contexto}` : "") +
    `\n\nExecute agora a sua tarefa.`;

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 4 });

  const resposta = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.7,
    max_tokens: definicao.maxTokens,
    messages: [
      { role: "system", content: `${REGRAS_GERAIS}\n\n${definicao.instrucao}` },
      { role: "user", content: mensagemUsuario }
    ]
  });

  const texto = resposta.choices?.[0]?.message?.content || "";

  if (!texto.trim()) {
    throw new Error(`O Agente ${indice + 1} não retornou texto.`);
  }

  return texto;
}

// ---------- Texto da narração ----------

function limparTextoNarracao(texto) {
  return String(texto || "")
    .replace(/\r/g, "")
    .split("\n")
    .filter(linha => !/^\s*#{1,6}\s/.test(linha))
    .join("\n")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[*_`#>]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function dividirTexto(texto, limite) {
  const partes = [];
  let atual = "";

  const pedacos = texto
    .split(/\n{2,}/)
    .flatMap(par => {
      if (par.length <= limite) return [par];
      return par.match(new RegExp(`[^.!?\\n]+[.!?]*\\s*`, "g")) || [par];
    });

  for (const pedaco of pedacos) {
    let item = pedaco.trim();
    if (!item) continue;

    while (item.length > limite) {
      partes.push(item.slice(0, limite));
      item = item.slice(limite);
    }

    if ((atual + "\n\n" + item).length > limite) {
      if (atual) partes.push(atual);
      atual = item;
    } else {
      atual = atual ? atual + "\n\n" + item : item;
    }
  }

  if (atual) partes.push(atual);
  return partes;
}

async function gerarNarracao(job, texto, pasta) {
  const limpo = limparTextoNarracao(texto);

  if (limpo.length < 200) {
    throw new Error("O texto da narração (Agente 7) ficou curto demais para gerar o áudio.");
  }

  const hash = crypto.createHash("sha256").update(`${TTS_MODELO}|${TTS_VOZ}|${limpo}`).digest("hex");
  const arquivoAudio = path.join(pasta, "narracao.mp3");
  const arquivoHash = path.join(pasta, "narracao.hash");

  if (fs.existsSync(arquivoAudio) && fs.existsSync(arquivoHash) &&
      fs.readFileSync(arquivoHash, "utf8") === hash) {
    return arquivoAudio;
  }

  const partes = dividirTexto(limpo, 3800);
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 4 });
  const buffers = [];

  for (let i = 0; i < partes.length; i++) {
    cancelado(job);
    atualizar(job, { mensagem: `Gerando a voz da narração (${i + 1} de ${partes.length})...` });

    const resposta = await openai.audio.speech.create({
      model: TTS_MODELO,
      voice: TTS_VOZ,
      input: partes[i],
      response_format: "mp3"
    });

    buffers.push(Buffer.from(await resposta.arrayBuffer()));
  }

  fs.writeFileSync(arquivoAudio, Buffer.concat(buffers));
  fs.writeFileSync(arquivoHash, hash);
  return arquivoAudio;
}

// ---------- Imagens ----------

function extrairPromptsImagens(texto) {
  const prompts = [];
  const regex = /^\s*[*_#>\-\s]*(?:IMAGEM|IMAGE|IMG)\s*\d+\s*[*_]*\s*[:：\-–]\s*(.+)$/gim;
  let m;

  while ((m = regex.exec(String(texto || ""))) !== null) {
    const prompt = m[1].replace(/[*_`]/g, "").trim();
    if (prompt.length > 15) prompts.push(prompt);
  }

  return prompts;
}

function escolherDistribuidas(lista, maximo) {
  if (lista.length <= maximo) return lista;

  const resultado = [];
  for (let i = 0; i < maximo; i++) {
    resultado.push(lista[Math.floor((i * lista.length) / maximo)]);
  }
  return resultado;
}

async function gerarUmaImagem(openai, prompt, destino, estilo) {
  const pedido = {
    model: IMAGEM_MODELO,
    prompt: `${prompt}\n\n${estilo || "Style: cinematic, high quality, no text, no letters, no watermark, no captions."}`,
    n: 1
  };

  if (IMAGEM_MODELO.startsWith("gpt-image")) {
    pedido.size = "1536x1024";
    pedido.quality = IMAGEM_QUALIDADE;
  } else if (IMAGEM_MODELO === "dall-e-3") {
    pedido.size = "1792x1024";
    pedido.response_format = "b64_json";
  } else {
    pedido.size = "1024x1024";
    pedido.response_format = "b64_json";
  }

  const resposta = await openai.images.generate(pedido);
  const item = resposta.data && resposta.data[0];

  if (!item) throw new Error("Imagem vazia.");

  if (item.b64_json) {
    fs.writeFileSync(destino, Buffer.from(item.b64_json, "base64"));
  } else if (item.url) {
    const download = await fetch(item.url);
    fs.writeFileSync(destino, Buffer.from(await download.arrayBuffer()));
  } else {
    throw new Error("Imagem vazia.");
  }
}

async function gerarImagens(job, prompts, pasta) {
  const pastaImagens = path.join(pasta, "imagens");
  fs.mkdirSync(pastaImagens, { recursive: true });

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 6, timeout: 180000 });
  const arquivos = new Array(prompts.length).fill(null);
  let concluidas = 0;
  let falhas = 0;
  let ultimoErro = "";
  let proximo = 0;

  const nomeArquivo = i => path.join(pastaImagens, `img_${String(i + 1).padStart(2, "0")}.png`);
  const nomePrompt = i => path.join(pastaImagens, `img_${String(i + 1).padStart(2, "0")}.txt`);

  async function trabalhador() {
    while (true) {
      cancelado(job);
      const i = proximo++;
      if (i >= prompts.length) return;

      const arq = nomeArquivo(i);
      const arqPrompt = nomePrompt(i);

      const jaExiste = fs.existsSync(arq) && fs.existsSync(arqPrompt) &&
        fs.readFileSync(arqPrompt, "utf8") === prompts[i];

      if (!jaExiste) {
        try {
          try {
            await gerarUmaImagem(openai, prompts[i], arq);
          } catch (erro) {
            if (erro && erro.name === "AbortError") throw erro;
            await gerarUmaImagem(openai, prompts[i], arq);
          }
          fs.writeFileSync(arqPrompt, prompts[i]);
        } catch (erro) {
          falhas++;
          ultimoErro = (erro && erro.message) || "erro desconhecido";
          console.error(`Falha ao gerar a imagem ${i + 1}.`);
          concluidas++;
          atualizar(job, { mensagem: `Criando imagens (${concluidas} de ${prompts.length})...` });
          continue;
        }
      }

      arquivos[i] = arq;
      concluidas++;
      atualizar(job, { mensagem: `Criando imagens (${concluidas} de ${prompts.length})...` });
    }
  }

  atualizar(job, { mensagem: `Criando imagens (0 de ${prompts.length})...` });
  await Promise.all([trabalhador(), trabalhador()]);
  cancelado(job);

  if (falhas > Math.ceil(prompts.length * 0.3)) {
    throw new Error(
      `Não foi possível criar as imagens (${falhas} de ${prompts.length} falharam). ` +
      `Último erro: ${ultimoErro}. Se o erro falar de verificação da organização, ` +
      `verifique sua conta na OpenAI. Se falar que o modelo não existe, defina IMAGEM_MODELO ` +
      `no Render com o nome atual do modelo de imagem da OpenAI.`
    );
  }

  // Imagem que falhou repete a anterior (ou a próxima) para não quebrar o vídeo
  for (let i = 0; i < arquivos.length; i++) {
    if (!arquivos[i]) {
      let alt = null;
      for (let j = i - 1; j >= 0 && !alt; j--) alt = arquivos[j];
      for (let j = i + 1; j < arquivos.length && !alt; j++) alt = arquivos[j];
      arquivos[i] = alt;
    }
  }

  if (arquivos.some(a => !a)) {
    throw new Error("Nenhuma imagem pôde ser criada.");
  }

  return arquivos;
}

// ---------- Miniaturas (thumbnails) ----------

async function gerarMiniaturas(job, textoAgente13, projeto, pasta) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 6, timeout: 180000 });

  atualizar(job, { mensagem: "Criando as miniaturas do vídeo..." });

  // Extrai do texto do Agente 13 os prompts finais, de forma tolerante ao formato
  const extracao = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.4,
    max_tokens: 900,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          'Você recebe o trabalho de um designer de miniaturas do YouTube. Extraia 3 prompts finais de imagem, em inglês, um para cada conceito. ' +
          'Cada prompt deve descrever a cena completa (16:9, composição para miniatura, alto contraste, cores fortes) e incluir o texto curto em português (no máximo 4 palavras) que deve aparecer na imagem, escrito entre aspas duplas simples, ex.: with the bold text "O INÍCIO DE TUDO". ' +
          'Evite violência explícita. Responda somente JSON no formato {"prompts":["...","...","..."]}.'
      },
      {
        role: "user",
        content: `Vídeo: ${projeto.nome} (${projeto.nicho})\n\nTrabalho do designer:\n${cortar(textoAgente13, 8000)}`
      }
    ]
  });

  let prompts = [];

  try {
    const dados = JSON.parse(extracao.choices?.[0]?.message?.content || "{}");
    if (Array.isArray(dados.prompts)) {
      prompts = dados.prompts.filter(p => typeof p === "string" && p.trim().length > 15).slice(0, 3);
    }
  } catch {
    prompts = [];
  }

  if (!prompts.length) {
    throw new Error("Não foi possível extrair os prompts das miniaturas.");
  }

  const estilo =
    "Style: eye-catching YouTube thumbnail, 16:9 composition, bold high contrast, vibrant colors, " +
    "dramatic lighting, subject clearly visible, render the quoted text exactly as written in large bold readable letters, no watermark.";

  let criadas = 0;

  for (let i = 0; i < prompts.length; i++) {
    cancelado(job);

    const png = path.join(pasta, `miniatura${i + 1}.png`);
    const jpg = path.join(pasta, `miniatura${i + 1}.jpg`);
    const arqPrompt = path.join(pasta, `miniatura${i + 1}.txt`);

    const pronta = fs.existsSync(jpg) && fs.existsSync(arqPrompt) &&
      fs.readFileSync(arqPrompt, "utf8") === prompts[i];

    if (!pronta) {
      try {
        await gerarUmaImagem(openai, prompts[i], png, estilo);
        await rodarFfmpeg([
          "-y", "-i", png,
          "-vf", "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720",
          "-q:v", "3", jpg
        ], job);
        fs.rmSync(png, { force: true });
        fs.writeFileSync(arqPrompt, prompts[i]);
      } catch (erro) {
        if (erro && erro.cancelado) throw erro;
        console.error(`Falha ao criar a miniatura ${i + 1}.`);
        continue;
      }
    }

    criadas++;
  }

  return criadas;
}

// ---------- Video (ffmpeg) ----------

function rodarFfmpeg(args, job) {
  return new Promise((resolve, reject) => {
    const processo = spawn(FFMPEG, args, { stdio: ["ignore", "ignore", "pipe"] });
    let saida = "";

    processo.stderr.on("data", dados => {
      saida = (saida + dados.toString()).slice(-4000);
    });

    const vigia = job ? setInterval(() => {
      if (job.cancelar) processo.kill("SIGKILL");
    }, 1000) : null;

    processo.on("error", erro => {
      if (vigia) clearInterval(vigia);
      reject(new Error(`Não foi possível iniciar o ffmpeg: ${erro.message}`));
    });

    processo.on("close", codigo => {
      if (vigia) clearInterval(vigia);
      if (job && job.cancelar) return reject(Object.assign(new Error("Produção cancelada."), { cancelado: true }));
      if (codigo === 0) return resolve(saida);
      reject(new Error(`O ffmpeg falhou: ${saida.split("\n").slice(-4).join(" ").trim()}`));
    });
  });
}

function duracaoDoAudio(arquivo) {
  return new Promise((resolve, reject) => {
    const processo = spawn(FFMPEG, ["-i", arquivo, "-f", "null", "-"], { stdio: ["ignore", "ignore", "pipe"] });
    let saida = "";

    processo.stderr.on("data", d => { saida += d.toString(); });
    processo.on("error", erro => reject(new Error(`Não foi possível iniciar o ffmpeg: ${erro.message}`)));
    processo.on("close", () => {
      const tempos = [...saida.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
      const ultimo = tempos[tempos.length - 1];

      if (!ultimo) return reject(new Error("Não foi possível medir a duração do áudio."));

      resolve(Number(ultimo[1]) * 3600 + Number(ultimo[2]) * 60 + Number(ultimo[3]));
    });
  });
}

async function montarVideo(job, imagens, audio, pasta) {
  const duracao = await duracaoDoAudio(audio);
  const totalQuadros = Math.max(imagens.length, Math.round(duracao * VIDEO_FPS));
  const pastaClipes = path.join(pasta, "clipes");

  fs.rmSync(pastaClipes, { recursive: true, force: true });
  fs.mkdirSync(pastaClipes, { recursive: true });

  const clipes = [];
  let quadrosAntes = 0;

  for (let i = 0; i < imagens.length; i++) {
    cancelado(job);
    atualizar(job, { mensagem: `Montando o vídeo (cena ${i + 1} de ${imagens.length})...` });

    const quadrosAte = Math.round(((i + 1) * totalQuadros) / imagens.length);
    const quadros = Math.max(1, quadrosAte - quadrosAntes);
    quadrosAntes = quadrosAte;

    const clipe = path.join(pastaClipes, `clipe_${String(i + 1).padStart(3, "0")}.mp4`);
    const tamanho = `${VIDEO_LARGURA}x${VIDEO_ALTURA}`;
    let args;

    if (VIDEO_MOVIMENTO === "estatico") {
      args = [
        "-y", "-loop", "1", "-i", imagens[i],
        "-vf", `scale=${VIDEO_LARGURA}:${VIDEO_ALTURA}:force_original_aspect_ratio=increase,crop=${VIDEO_LARGURA}:${VIDEO_ALTURA},fps=${VIDEO_FPS},format=yuv420p`,
        "-frames:v", String(quadros),
        "-c:v", "libx264", "-tune", "stillimage", "-preset", "ultrafast", "-crf", "30",
        clipe
      ];
    } else {
      const zoom = i % 2 === 0
        ? `1+0.15*on/${quadros}`
        : `1.15-0.15*on/${quadros}`;

      args = [
        "-y", "-i", imagens[i],
        "-vf",
        `scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,` +
        `zoompan=z='${zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${quadros}:s=${tamanho}:fps=${VIDEO_FPS},format=yuv420p`,
        "-frames:v", String(quadros),
        "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28",
        clipe
      ];
    }

    await rodarFfmpeg(args, job);
    clipes.push(clipe);
  }

  cancelado(job);
  atualizar(job, { mensagem: "Juntando imagens e narração no vídeo final..." });

  const lista = path.join(pasta, "lista.txt");
  fs.writeFileSync(lista, clipes.map(c => `file '${c.replace(/'/g, "'\\''")}'`).join("\n"));

  const saidaVideo = path.join(pasta, "video.mp4");

  await rodarFfmpeg([
    "-y",
    "-f", "concat", "-safe", "0", "-i", lista,
    "-i", audio,
    "-map", "0:v:0", "-map", "1:a:0",
    "-c:v", "copy", "-c:a", "aac", "-b:a", "128k",
    "-shortest", "-movflags", "+faststart",
    saidaVideo
  ], job);

  fs.rmSync(pastaClipes, { recursive: true, force: true });
  return { arquivo: saidaVideo, duracao };
}

// ---------- Orquestração ----------

async function executarProducao(job, projeto, resultadosIniciais, extras) {
  const pasta = pastaDoJob(job.id);

  try {
    const resultados = {};

    // Mantém só os resultados em sequência a partir do agente 1
    for (let i = 0; i < TOTAL_AGENTES_AUTOMATICOS; i++) {
      const t = resultadosIniciais[i];
      if (typeof t === "string" && t.trim()) resultados[i] = t;
      else break;
    }

    job.resultados = { ...resultados };

    // Etapa 1: agentes de texto
    for (let i = 0; i < TOTAL_AGENTES_AUTOMATICOS; i++) {
      cancelado(job);

      if (resultados[i]) continue;

      atualizar(job, {
        etapa: "agentes",
        agenteAtual: i,
        passo: i,
        mensagem: `Agente ${String(i + 1).padStart(2, "0")}: ${AGENTES[i].nome} trabalhando...`
      });

      resultados[i] = await executarAgentePipeline(i, projeto, resultados, i === 0 ? extras : "");
      job.resultados[i] = resultados[i];
      atualizar(job, { passo: i + 1 });
    }

    // Etapa 2: narração
    cancelado(job);
    atualizar(job, { etapa: "narracao", agenteAtual: AGENTE_NARRACAO, passo: TOTAL_AGENTES_AUTOMATICOS, mensagem: "Gerando a voz da narração..." });
    const audio = await gerarNarracao(job, resultados[AGENTE_NARRACAO], pasta);
    job.temAudio = true;

    // Etapa 3: imagens
    cancelado(job);
    const todosPrompts = extrairPromptsImagens(resultados[AGENTE_IMAGENS]);

    if (todosPrompts.length < 5) {
      throw new Error(
        "Não encontrei os prompts de imagem no resultado do Agente 9. " +
        "Refaça o Agente 9 (ele deve listar as imagens como IMAGEM 01: ..., IMAGEM 02: ...)."
      );
    }

    const prompts = escolherDistribuidas(todosPrompts, MAX_IMAGENS);
    atualizar(job, { etapa: "imagens", agenteAtual: AGENTE_IMAGENS, passo: TOTAL_AGENTES_AUTOMATICOS + 1 });
    const imagens = await gerarImagens(job, prompts, pasta);

    // Etapa 4: video
    cancelado(job);
    atualizar(job, { etapa: "video", passo: TOTAL_AGENTES_AUTOMATICOS + 2, mensagem: "Montando o vídeo..." });
    const video = await montarVideo(job, imagens, audio, pasta);

    // Etapa 5: miniaturas (se falhar, o vídeo continua válido)
    let miniaturas = 0;
    let aviso = "";

    try {
      miniaturas = await gerarMiniaturas(job, resultados[12], projeto, pasta);
      if (!miniaturas) aviso = " Não foi possível criar as miniaturas.";
    } catch (erro) {
      if (erro && erro.cancelado) throw erro;
      console.error("Erro ao criar miniaturas:", (erro && erro.message) || erro);
      aviso = " Não foi possível criar as miniaturas.";
    }

    atualizar(job, {
      miniaturas,
      status: "concluido",
      etapa: "pronto",
      passo: TOTAL_AGENTES_AUTOMATICOS + 3,
      temVideo: true,
      duracao: video.duracao,
      imagensUsadas: imagens.length,
      mensagem: "Vídeo pronto! Assista e aprove para liberar a divulgação." + aviso
    });

  } catch (erro) {
    if (erro && erro.cancelado) {
      atualizar(job, { status: "cancelado", mensagem: "Produção cancelada." });
    } else {
      console.error("Erro na produção automática:", (erro && erro.message) || erro);
      atualizar(job, {
        status: "erro",
        erro: (erro && erro.message) || "Erro desconhecido na produção."
      });
    }
  }
}

const PASSOS_TOTAIS = TOTAL_AGENTES_AUTOMATICOS + 3;

app.post("/api/producao", exigirAutenticacao, (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ erro: "Serviço de inteligência artificial não configurado." });
    }

    const { projeto, resultados, reiniciar, instrucoes } = req.body || {};
    const id = projeto && projeto.id;

    if (!idValido(id)) {
      return res.status(400).json({ erro: "Projeto inválido." });
    }

    const nicho = String((projeto && projeto.nicho) || "").trim().slice(0, 300);

    if (!nicho) {
      return res.status(400).json({ erro: "Informe o nicho do canal." });
    }

    const ativo = jobAtivo();

    if (ativo) {
      return res.status(409).json({
        erro: ativo.id === id
          ? "Este projeto já está em produção."
          : "Já existe outro projeto em produção. Aguarde terminar."
      });
    }

    limparPastasAntigas();

    const pasta = pastaDoJob(id);

    if (reiniciar === true) {
      fs.rmSync(pasta, { recursive: true, force: true });
    }

    fs.mkdirSync(pasta, { recursive: true });

    const iniciais = {};

    if (reiniciar !== true && resultados && typeof resultados === "object") {
      for (let i = 0; i < TOTAL_AGENTES_AUTOMATICOS; i++) {
        const t = resultados[i];
        if (typeof t === "string") iniciais[i] = t.slice(0, 60000);
      }
    }

    const job = {
      id,
      status: "rodando",
      etapa: "inicio",
      passo: 0,
      agenteAtual: 0,
      mensagem: "Iniciando a produção...",
      erro: null,
      cancelar: false,
      resultados: {},
      temAudio: false,
      temVideo: false,
      duracao: 0,
      iniciadoEm: Date.now(),
      atualizadoEm: Date.now()
    };

    jobs.set(id, job);

    const dadosProjeto = {
      nome: String(projeto.nome || "").trim().slice(0, 200),
      categoria: String(projeto.categoria || "").trim().slice(0, 100),
      nicho
    };

    executarProducao(job, dadosProjeto, iniciais, String(instrucoes || "").trim().slice(0, 1000));

    return res.status(202).json({ sucesso: true });

  } catch (erro) {
    console.error("Erro ao iniciar produção.");
    return res.status(500).json({ erro: "Não foi possível iniciar a produção." });
  }
});

app.get("/api/producao/:id", exigirAutenticacao, (req, res) => {
  const id = req.params.id;

  if (!idValido(id)) {
    return res.status(400).json({ erro: "Projeto inválido." });
  }

  const job = jobs.get(id);

  if (!job) {
    return res.json({ status: "nenhum" });
  }

  const jaTem = new Set(
    String(req.query.tem || "").split(",").filter(n => n.trim() !== "").map(n => Number(n)).filter(Number.isInteger)
  );

  const novos = {};

  for (const [i, texto] of Object.entries(job.resultados)) {
    if (!jaTem.has(Number(i))) novos[i] = texto;
  }

  return res.json({
    status: job.status,
    etapa: job.etapa,
    passo: job.passo,
    totalPassos: PASSOS_TOTAIS,
    agenteAtual: job.agenteAtual,
    mensagem: job.mensagem,
    erro: job.erro,
    temAudio: job.temAudio,
    temVideo: job.temVideo,
    miniaturas: job.miniaturas || 0,
    duracao: job.duracao,
    resultados: novos
  });
});

app.post("/api/producao/:id/cancelar", exigirAutenticacao, (req, res) => {
  const job = jobs.get(req.params.id);

  if (job && job.status === "rodando") {
    job.cancelar = true;
    atualizar(job, { mensagem: "Cancelando..." });
  }

  return res.json({ sucesso: true });
});

// Link temporário para assistir ou baixar os arquivos
const ARQUIVOS_PERMITIDOS = {
  "video.mp4": "video/mp4",
  "narracao.mp3": "audio/mpeg",
  "miniatura1.jpg": "image/jpeg",
  "miniatura2.jpg": "image/jpeg",
  "miniatura3.jpg": "image/jpeg"
};

function assinarArquivo(id, nome, exp) {
  return crypto
    .createHmac("sha256", process.env.SESSION_SECRET)
    .update(`${id}|${nome}|${exp}`)
    .digest("base64url");
}

app.post("/api/producao/:id/link", exigirAutenticacao, (req, res) => {
  const id = req.params.id;
  const nome = req.body && req.body.arquivo;

  if (!idValido(id) || !ARQUIVOS_PERMITIDOS[nome]) {
    return res.status(400).json({ erro: "Arquivo inválido." });
  }

  if (!fs.existsSync(path.join(pastaDoJob(id), nome))) {
    return res.status(404).json({ erro: "Arquivo não encontrado. Produza o vídeo novamente." });
  }

  const exp = Date.now() + 60 * 60 * 1000;
  const t = assinarArquivo(id, nome, exp);

  return res.json({
    url: `/api/arquivo/${id}/${nome}?exp=${exp}&t=${t}`
  });
});

app.get("/api/arquivo/:id/:nome", (req, res) => {
  try {
    const { id, nome } = req.params;
    const exp = Number(req.query.exp);
    const t = String(req.query.t || "");

    if (!process.env.SESSION_SECRET || !idValido(id) || !ARQUIVOS_PERMITIDOS[nome] ||
        !Number.isFinite(exp) || exp < Date.now()) {
      return res.status(403).send("Link inválido ou expirado.");
    }

    const esperado = Buffer.from(assinarArquivo(id, nome, exp));
    const recebido = Buffer.from(t);

    if (esperado.length !== recebido.length || !crypto.timingSafeEqual(esperado, recebido)) {
      return res.status(403).send("Link inválido ou expirado.");
    }

    const arquivo = path.join(pastaDoJob(id), nome);

    if (!fs.existsSync(arquivo)) {
      return res.status(404).send("Arquivo não encontrado.");
    }

    res.type(ARQUIVOS_PERMITIDOS[nome]);

    if (req.query.baixar === "1") {
      res.attachment(
        nome === "video.mp4" ? "video-youtube-ai-studio.mp4" :
        nome === "narracao.mp3" ? "narracao-youtube-ai-studio.mp3" :
        nome.replace("miniatura", "miniatura-youtube-ai-studio-")
      );
    }

    return res.sendFile(arquivo);

  } catch {
    return res.status(500).send("Erro ao enviar o arquivo.");
  }
});

// ========================================
// MODO "VIDEO COM O MEU MATERIAL"
// (fotos e videos enviados -> analise -> ideia -> roteiro -> plano -> narracao -> video)
// ========================================

const TRANSCRICAO_MODELO = process.env.TRANSCRICAO_MODELO || "gpt-transcribe";
const VISAO_MODELO = process.env.VISAO_MODELO || "gpt-4o-mini";
const MAX_ARQUIVOS_MATERIAL = 12;
const MAX_ARQUIVO_MB = 400;
const MAX_TOTAL_MATERIAL_MB = 900;
const MAX_PARTE_BYTES = 30 * 1024 * 1024;
const FPS_MATERIAL = 25;

const EXT_IMAGEM = [".jpg", ".jpeg", ".png", ".webp"];
const EXT_VIDEO = [".mp4", ".mov", ".m4v", ".webm", ".3gp", ".mkv"];

const AGENTES_MATERIAL = [
  { nome: "Analista de Material" },
  {
    nome: "Criador de Ideia",
    maxTokens: 1500,
    instrucao: `Você é o Criador de Ideia. Com base no catálogo do material (fotos e vídeos) e no pedido do dono, proponha UMA ideia de vídeo: 1) Título provisório; 2) Ângulo/história que será contada; 3) Tom; 4) Público; 5) Frase de abertura (apresentação) que prende a atenção; 6) Estrutura em 3 a 5 momentos, dizendo qual material entra em cada um. Use SOMENTE o que existe no material e no pedido. Não invente nomes, datas, lugares ou fatos.`
  },
  {
    nome: "Roteirista",
    maxTokens: 3000,
    instrucao: `Você é o Roteirista. Escreva o roteiro de NARRAÇÃO do vídeo, seguindo a ideia aprovada e o tamanho pedido. Comece com uma abertura que apresente o vídeo e prenda a atenção, desenvolva a história na ordem do material e termine com um fechamento. Texto corrido, em português do Brasil, linguagem natural, parágrafos curtos. Não invente nomes, datas, lugares ou fatos que não estejam no material ou no pedido do dono. Se o pedido não disser quem narra, use um tom acolhedor e neutro.`
  },
  {
    nome: "Revisor de Roteiro",
    maxTokens: 3000,
    instrucao: `Você é o Revisor de Roteiro. Revise o roteiro quanto a clareza, ritmo, repetições e fatos inventados (remova qualquer nome, data ou fato que não esteja no material ou no pedido). Mantenha o tamanho aproximado. Entregue SOMENTE o texto final da narração, pronto para ser lido em voz alta: sem títulos, sem comentários, sem colchetes, sem listas, sem marcações.`
  },
  { nome: "Diretor de Cenas" },
  {
    nome: "Divulgação no YouTube",
    maxTokens: 1800,
    instrucao: `Você é o agente de Divulgação. Prepare os materiais de publicação: 3 opções de título, descrição completa, palavras-chave/tags, hashtags e um comentário para fixar. Apenas prepare o texto: nunca publique nada.`
  }
];

const PASSOS_MATERIAL = 8;

function idMaterial(pid) {
  return `${pid}-mat`;
}

function pastaMaterial(pid) {
  return path.join(pastaDoJob(idMaterial(pid)), "material");
}

function lerMeta(pid) {
  try {
    const dados = JSON.parse(fs.readFileSync(path.join(pastaMaterial(pid), "meta.json"), "utf8"));
    if (dados && Array.isArray(dados.arquivos)) return dados;
  } catch {
    // ainda não existe
  }
  return { arquivos: [] };
}

function salvarMeta(pid, meta) {
  fs.mkdirSync(pastaMaterial(pid), { recursive: true });
  fs.writeFileSync(path.join(pastaMaterial(pid), "meta.json"), JSON.stringify(meta));
}

function lerEstado(idm) {
  try {
    return JSON.parse(fs.readFileSync(path.join(pastaDoJob(idm), "estado.json"), "utf8"));
  } catch {
    return null;
  }
}

function salvarEstado(idm, estado) {
  fs.mkdirSync(pastaDoJob(idm), { recursive: true });
  fs.writeFileSync(path.join(pastaDoJob(idm), "estado.json"), JSON.stringify(estado));
}

function dadosPublicosArquivo(a) {
  return {
    id: a.id,
    nome: a.nome,
    tipo: a.tipo,
    tamanho: a.tamanho,
    duracao: a.duracao || 0,
    temAudio: !!a.temAudio,
    analisado: !!a.analise
  };
}

// ---------- Leitura de informacoes de midia ----------

function inspecionarMidia(arquivo) {
  return new Promise(resolve => {
    const processo = spawn(FFMPEG, ["-i", arquivo], { stdio: ["ignore", "ignore", "pipe"] });
    let saida = "";

    processo.stderr.on("data", d => { saida = (saida + d.toString()).slice(-20000); });
    processo.on("error", () => resolve({ duracao: 0, temAudio: false, temVideo: false }));
    processo.on("close", () => {
      const m = saida.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      const duracao = m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;

      resolve({
        duracao,
        temAudio: /Stream #\d+:\d+.*Audio:/.test(saida),
        temVideo: /Stream #\d+:\d+.*Video:/.test(saida)
      });
    });
  });
}

// Fotos de celular guardam a rotacao no EXIF: lemos e giramos para a foto ficar em pe
function orientacaoExif(buf) {
  try {
    if (buf[0] !== 0xFF || buf[1] !== 0xD8) return 1;
    let off = 2;

    while (off + 4 < buf.length) {
      if (buf[off] !== 0xFF) break;

      const marcador = buf[off + 1];
      const tamanho = buf.readUInt16BE(off + 2);

      if (marcador === 0xE1 && buf.toString("ascii", off + 4, off + 8) === "Exif") {
        const t = off + 10;
        const le = buf.toString("ascii", t, t + 2) === "II";
        const r16 = o => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
        const r32 = o => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
        const ifd = t + r32(t + 4);
        const n = r16(ifd);

        for (let i = 0; i < n; i++) {
          const e = ifd + 2 + i * 12;
          if (r16(e) === 0x0112) return r16(e + 8);
        }

        return 1;
      }

      off += 2 + tamanho;
    }
  } catch {
    return 1;
  }

  return 1;
}

const FILTRO_EXIF = {
  2: "hflip",
  3: "hflip,vflip",
  4: "vflip",
  5: "transpose=0",
  6: "transpose=1",
  7: "transpose=3",
  8: "transpose=2"
};

async function normalizarImagem(origem, destino) {
  let orientacao = 1;

  try {
    const fd = fs.openSync(origem, "r");
    const buf = Buffer.alloc(131072);
    const lidos = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    orientacao = orientacaoExif(buf.subarray(0, lidos));
  } catch {
    orientacao = 1;
  }

  const giro = FILTRO_EXIF[orientacao];
  const filtro =
    (giro ? giro + "," : "") +
    "scale='min(2560,iw)':'min(2560,ih)':force_original_aspect_ratio=decrease";

  await rodarFfmpeg(["-y", "-noautorotate", "-i", origem, "-vf", filtro, "-frames:v", "1", "-q:v", "2", destino]);
}

// ---------- Envio dos arquivos em partes ----------

const envios = new Map();
const enviosFinalizados = new Map();

function proximoIdArquivo(meta, prefixo) {
  let maior = 0;

  for (const a of meta.arquivos) {
    if (a.id.startsWith(prefixo)) maior = Math.max(maior, Number(a.id.slice(1)) || 0);
  }

  return `${prefixo}${maior + 1}`;
}

function tamanhoTotalMaterial(meta) {
  return meta.arquivos.reduce((soma, a) => soma + (a.tamanho || 0), 0);
}

app.post("/api/material/:id/parte", exigirAutenticacao, (req, res) => {
  const pid = req.params.id;
  const envioId = String(req.query.u || "");
  const indice = Number(req.query.i);
  const total = Number(req.query.n);
  const tamanhoDeclarado = Number(req.query.tam);
  const nome = String(req.query.nome || "arquivo").replace(/[^\w.\- ()À-ÿ]/g, "_").slice(0, 120);

  const responder = (codigo, corpo) => {
    req.resume();
    return res.status(codigo).json(corpo);
  };

  if (!idValido(pid) || !/^[A-Za-z0-9_-]{6,60}$/.test(envioId) ||
      !Number.isInteger(indice) || !Number.isInteger(total) ||
      indice < 0 || total < 1 || total > 200 || indice >= total) {
    return responder(400, { erro: "Envio inválido." });
  }

  const ativo = jobs.get(idMaterial(pid));
  if (ativo && ativo.status === "rodando") {
    return responder(409, { erro: "Aguarde a produção terminar para enviar mais arquivos." });
  }

  let registro = envios.get(envioId);

  if (indice === 0) {
    const ext = path.extname(nome).toLowerCase();
    const tipo = EXT_IMAGEM.includes(ext) ? "imagem" : EXT_VIDEO.includes(ext) ? "video" : null;

    if (!tipo) {
      const heic = [".heic", ".heif"].includes(ext);
      return responder(400, {
        erro: heic
          ? "Fotos em formato HEIC não são aceitas. Envie em JPG ou PNG."
          : "Formato não aceito. Use JPG, PNG, WEBP, MP4, MOV ou WEBM."
      });
    }

    const meta = lerMeta(pid);

    if (meta.arquivos.length >= MAX_ARQUIVOS_MATERIAL) {
      return responder(400, { erro: `Limite de ${MAX_ARQUIVOS_MATERIAL} arquivos por projeto.` });
    }

    if (!Number.isFinite(tamanhoDeclarado) || tamanhoDeclarado <= 0 ||
        tamanhoDeclarado > MAX_ARQUIVO_MB * 1024 * 1024) {
      return responder(400, { erro: `Cada arquivo pode ter até ${MAX_ARQUIVO_MB} MB.` });
    }

    if (tamanhoTotalMaterial(meta) + tamanhoDeclarado > MAX_TOTAL_MATERIAL_MB * 1024 * 1024) {
      return responder(400, { erro: `O material deste projeto pode ter até ${MAX_TOTAL_MATERIAL_MB} MB no total.` });
    }

    fs.mkdirSync(pastaMaterial(pid), { recursive: true });

    registro = {
      pid, nome, ext, tipo, total,
      tamanhoDeclarado,
      esperado: 0,
      bytes: 0,
      caminho: path.join(pastaMaterial(pid), `_envio_${envioId}.tmp`)
    };

    fs.writeFileSync(registro.caminho, "");
    envios.set(envioId, registro);
  }

  if (!registro && enviosFinalizados.has(envioId) && enviosFinalizados.get(envioId).pid === pid) {
    return responder(200, { ok: true, finalizado: true, arquivo: enviosFinalizados.get(envioId).arquivo });
  }

  if (!registro || registro.pid !== pid || registro.total !== total) {
    return responder(404, { erro: "Envio não encontrado. Comece o envio deste arquivo de novo." });
  }

  // Parte repetida (a resposta anterior se perdeu): aceita sem gravar de novo
  if (indice === registro.esperado - 1) {
    return responder(200, { ok: true, proximo: registro.esperado });
  }

  if (indice !== registro.esperado) {
    return responder(409, { erro: "Parte fora de ordem.", proximo: registro.esperado });
  }

  const saida = fs.createWriteStream(registro.caminho, { flags: "a" });
  let recebidos = 0;
  let estourou = false;
  let falhou = false;

  req.on("data", pedaco => {
    recebidos += pedaco.length;
    if (recebidos > MAX_PARTE_BYTES) estourou = true;
  });

  req.on("error", () => {
    falhou = true;
    saida.destroy();
  });

  req.on("aborted", () => {
    falhou = true;
    saida.destroy();
  });

  saida.on("error", () => {
    falhou = true;
    if (!res.headersSent) res.status(500).json({ erro: "Não foi possível gravar o arquivo." });
  });

  req.pipe(saida);

  saida.on("finish", async () => {
    try {
      if (falhou) return;

      if (estourou || registro.bytes + recebidos > MAX_ARQUIVO_MB * 1024 * 1024) {
        fs.rmSync(registro.caminho, { force: true });
        envios.delete(envioId);
        return res.status(413).json({ erro: "Arquivo grande demais." });
      }

      registro.bytes += recebidos;
      registro.esperado++;

      if (indice < total - 1) {
        return res.json({ ok: true, proximo: registro.esperado });
      }

      // Última parte: finaliza o arquivo
      envios.delete(envioId);

      const meta = lerMeta(pid);
      const prefixo = registro.tipo === "imagem" ? "F" : "V";
      const id = proximoIdArquivo(meta, prefixo);
      const pasta = pastaMaterial(pid);
      let arquivoFinal = `${id}${registro.ext}`;
      const caminhoFinal = () => path.join(pasta, arquivoFinal);

      if (registro.tipo === "imagem") {
        arquivoFinal = `${id}.jpg`;

        try {
          await normalizarImagem(registro.caminho, caminhoFinal());
        } catch {
          fs.rmSync(registro.caminho, { force: true });
          return res.status(400).json({ erro: "Não foi possível ler esta imagem." });
        }

        fs.rmSync(registro.caminho, { force: true });
      } else {
        fs.renameSync(registro.caminho, caminhoFinal());
      }

      const info = await inspecionarMidia(caminhoFinal());

      if (!info.temVideo) {
        fs.rmSync(caminhoFinal(), { force: true });
        return res.status(400).json({ erro: "Não foi possível ler este arquivo. Ele pode estar corrompido." });
      }

      if (registro.tipo === "video" && info.duracao > 15 * 60) {
        fs.rmSync(caminhoFinal(), { force: true });
        return res.status(400).json({ erro: "Vídeo longo demais. Use vídeos de até 15 minutos." });
      }

      const novo = {
        id,
        nome: registro.nome,
        arquivo: arquivoFinal,
        tipo: registro.tipo,
        tamanho: fs.statSync(caminhoFinal()).size,
        duracao: registro.tipo === "video" ? info.duracao : 0,
        temAudio: registro.tipo === "video" ? info.temAudio : false
      };

      meta.arquivos.push(novo);
      salvarMeta(pid, meta);

      enviosFinalizados.set(envioId, { pid, arquivo: dadosPublicosArquivo(novo) });
      setTimeout(() => enviosFinalizados.delete(envioId), 10 * 60 * 1000).unref();

      return res.json({ ok: true, finalizado: true, arquivo: dadosPublicosArquivo(novo) });

    } catch (erro) {
      console.error("Erro ao finalizar o envio do material.");
      if (!res.headersSent) res.status(500).json({ erro: "Não foi possível salvar o arquivo." });
    }
  });
});

app.post("/api/material/:id/remover", exigirAutenticacao, (req, res) => {
  const pid = req.params.id;

  if (!idValido(pid)) return res.status(400).json({ erro: "Projeto inválido." });

  const ativo = jobs.get(idMaterial(pid));
  if (ativo && ativo.status === "rodando") {
    return res.status(409).json({ erro: "Aguarde a produção terminar." });
  }

  const meta = lerMeta(pid);
  const alvo = meta.arquivos.find(a => a.id === (req.body && req.body.arquivo));

  if (alvo) {
    fs.rmSync(path.join(pastaMaterial(pid), alvo.arquivo), { force: true });
    meta.arquivos = meta.arquivos.filter(a => a.id !== alvo.id);
    salvarMeta(pid, meta);
  }

  return res.json({ ok: true, arquivos: meta.arquivos.map(dadosPublicosArquivo) });
});

// ---------- Analise do material (visao + transcricao) ----------

async function transcreverAudio(openai, arquivoMp3) {
  const modelos = [TRANSCRICAO_MODELO, "gpt-4o-mini-transcribe"];

  for (const modelo of [...new Set(modelos)]) {
    const fluxo = fs.createReadStream(arquivoMp3);
    fluxo.on("error", () => {});

    try {
      const resposta = await openai.audio.transcriptions.create({
        file: fluxo,
        model: modelo
      });

      return String((resposta && resposta.text) || "").trim();
    } catch (erro) {
      console.error(`Transcrição indisponível com o modelo ${modelo}.`);
    } finally {
      fluxo.destroy();
    }
  }

  return "";
}

async function analisarArquivo(job, pid, arq, openai) {
  const pasta = pastaMaterial(pid);
  const caminho = path.join(pasta, arq.arquivo);
  const temp = path.join(pasta, `_tmp_${arq.id}`);
  fs.rmSync(temp, { recursive: true, force: true });
  fs.mkdirSync(temp, { recursive: true });

  const conteudo = [];
  let fala = "";

  try {
    if (arq.tipo === "imagem") {
      const reduzida = path.join(temp, "img.jpg");
      await rodarFfmpeg([
        "-y", "-i", caminho,
        "-vf", "scale='min(1024,iw)':'min(1024,ih)':force_original_aspect_ratio=decrease",
        "-q:v", "4", reduzida
      ], job);

      conteudo.push({
        type: "image_url",
        image_url: { url: `data:image/jpeg;base64,${fs.readFileSync(reduzida).toString("base64")}`, detail: "low" }
      });

    } else {
      const quadros = Math.max(3, Math.min(8, Math.ceil((arq.duracao || 10) / 8)));

      for (let k = 0; k < quadros; k++) {
        cancelado(job);

        const t = Math.max(0, (arq.duracao || 0) * (k + 0.5) / quadros);
        const quadro = path.join(temp, `q${k}.jpg`);

        try {
          await rodarFfmpeg([
            "-y", "-ss", t.toFixed(2), "-i", caminho,
            "-frames:v", "1",
            "-vf", "scale='min(768,iw)':'min(768,ih)':force_original_aspect_ratio=decrease",
            "-q:v", "5", quadro
          ], job);
        } catch (erro) {
          if (erro && erro.cancelado) throw erro;
          continue;
        }

        if (!fs.existsSync(quadro)) continue;

        conteudo.push({ type: "text", text: `Quadro no segundo ${t.toFixed(1)}:` });
        conteudo.push({
          type: "image_url",
          image_url: { url: `data:image/jpeg;base64,${fs.readFileSync(quadro).toString("base64")}`, detail: "low" }
        });
      }

      if (arq.temAudio) {
        const mp3 = path.join(temp, "fala.mp3");

        try {
          await rodarFfmpeg([
            "-y", "-i", caminho, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "32k", mp3
          ], job);

          if (fs.existsSync(mp3) && fs.statSync(mp3).size > 2000) {
            fala = (await transcreverAudio(openai, mp3)).slice(0, 1500);
          }
        } catch (erro) {
          if (erro && erro.cancelado) throw erro;
        }
      }
    }

    if (!conteudo.length) {
      arq.analise = { descricao: "Não foi possível analisar este arquivo.", momentos: [], clima: "", fala };
      return;
    }

    const resposta = await openai.chat.completions.create({
      model: VISAO_MODELO,
      temperature: 0.2,
      max_tokens: 700,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Você analisa material pessoal (fotos e vídeos) para um editor de vídeo. Descreva de forma objetiva, em português do Brasil, o que aparece. " +
            "Não identifique pessoas pelo rosto e não invente nomes: use termos como 'uma pessoa', 'duas crianças'. " +
            'Responda somente JSON: {"descricao":"resumo do que aparece","momentos":[{"tempo":0.0,"descricao":"o que acontece neste ponto"}],"clima":"emoção ou atmosfera","qualidade":"boa, escura, tremida, etc."}. ' +
            "Para fotos, use momentos vazio."
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text:
                `Arquivo: ${arq.nome} (${arq.tipo === "video" ? `vídeo de ${Math.round(arq.duracao)} segundos` : "foto"}).` +
                (fala ? ` Fala transcrita do áudio: "${fala}".` : "")
            },
            ...conteudo
          ]
        }
      ]
    });

    let dados = {};

    try {
      dados = JSON.parse(resposta.choices?.[0]?.message?.content || "{}");
    } catch {
      dados = {};
    }

    arq.analise = {
      descricao: String(dados.descricao || "Sem descrição.").slice(0, 600),
      momentos: Array.isArray(dados.momentos)
        ? dados.momentos.slice(0, 8).map(m => ({
            tempo: Number(m && m.tempo) || 0,
            descricao: String((m && m.descricao) || "").slice(0, 200)
          }))
        : [],
      clima: String(dados.clima || "").slice(0, 100),
      qualidade: String(dados.qualidade || "").slice(0, 100),
      fala
    };

  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function textoCatalogo(meta) {
  return meta.arquivos.map(a => {
    const an = a.analise || {};
    const base = a.tipo === "video"
      ? `${a.id} — VÍDEO "${a.nome}", ${Math.round(a.duracao)} s${a.temAudio ? ", com áudio" : ", sem áudio"}`
      : `${a.id} — FOTO "${a.nome}"`;

    const momentos = (an.momentos || []).map(m => `   • ${Number(m.tempo).toFixed(0)} s: ${m.descricao}`).join("\n");

    return `${base}\n   Descrição: ${an.descricao || ""}` +
      (an.clima ? `\n   Clima: ${an.clima}` : "") +
      (an.fala ? `\n   Fala no áudio: "${an.fala}"` : "") +
      (momentos ? `\n${momentos}` : "");
  }).join("\n\n");
}

// ---------- Chamadas de IA ----------

async function chamarLLM(sistema, usuario, maxTokens, json) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 4 });

  const pedido = {
    model: "gpt-4o-mini",
    temperature: json ? 0.3 : 0.7,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: sistema },
      { role: "user", content: usuario }
    ]
  };

  if (json) pedido.response_format = { type: "json_object" };

  const resposta = await openai.chat.completions.create(pedido);
  const texto = resposta.choices?.[0]?.message?.content || "";

  if (!texto.trim()) throw new Error("A IA não retornou resposta.");

  return texto;
}

function dividirEmCenasTexto(texto, quantidade) {
  const limpo = String(texto || "").replace(/\s*\n+\s*/g, " ").trim();
  const frases = (limpo.match(/[^.!?…]+[.!?…]+["”')]*\s*|[^.!?…]+$/g) || [limpo])
    .map(f => f.trim())
    .filter(Boolean);

  const total = frases.reduce((soma, f) => soma + f.length + 1, 0);
  const alvo = total / Math.max(1, quantidade);
  const cenas = [];
  let atual = "";

  for (const frase of frases) {
    atual = atual ? `${atual} ${frase}` : frase;

    if (atual.length >= alvo && cenas.length < quantidade - 1) {
      cenas.push(atual);
      atual = "";
    }
  }

  if (atual) cenas.push(atual);

  return cenas.map((t, i) => ({ n: i + 1, texto: t }));
}

function corrigirPlano(bruto, cenas, meta) {
  const porId = new Map(meta.arquivos.map(a => [a.id, a]));
  const itens = Array.isArray(bruto) ? bruto : [];
  const plano = [];

  for (let i = 0; i < cenas.length; i++) {
    const cena = cenas[i];
    const item = itens.find(x => Number(x && x.n) === cena.n) || {};
    let arq = porId.get(String(item.arquivo || "").toUpperCase());

    if (!arq) arq = meta.arquivos[i % meta.arquivos.length];

    const estimada = Math.max(2, cena.texto.length / 15);
    let inicio = 0;

    if (arq.tipo === "video") {
      inicio = Math.max(0, Number(item.inicio) || 0);
      const limite = Math.max(0, (arq.duracao || 0) - estimada);
      if (inicio > limite) inicio = limite;
    }

    plano.push({
      n: cena.n,
      texto: cena.texto,
      arquivo: arq.id,
      nome: arq.nome,
      tipo: arq.tipo,
      inicio: Number(inicio.toFixed(1))
    });
  }

  return plano;
}

function textoDoPlano(plano) {
  return plano.map(p =>
    `Cena ${p.n}: ${p.arquivo} (${p.tipo === "video" ? `vídeo a partir de ${p.inicio} s` : "foto"}) — "${p.texto.slice(0, 140)}${p.texto.length > 140 ? "..." : ""}"`
  ).join("\n");
}

// ---------- Fase 1: analise, ideia, roteiro e plano ----------

async function executarMaterialFase1(job, pid, params) {
  const idm = job.id;

  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 4 });
    const meta = lerMeta(pid);
    const resultados = {};

    // 1) Analista de Material
    atualizar(job, { etapa: "analise", passo: 0, mensagem: "Agente 01: analisando as suas fotos e vídeos..." });

    for (let i = 0; i < meta.arquivos.length; i++) {
      cancelado(job);
      const arq = meta.arquivos[i];

      if (!arq.analise) {
        atualizar(job, { mensagem: `Agente 01: analisando ${arq.id} (${i + 1} de ${meta.arquivos.length})...` });
        await analisarArquivo(job, pid, arq, openai);
        salvarMeta(pid, meta);
      }
    }

    const catalogo = textoCatalogo(meta);
    resultados[0] = catalogo;
    job.resultados[0] = catalogo;

    const cabecalho =
      `Projeto: ${params.nome}\n` +
      `Pedido do dono do vídeo: ${params.briefing || "(sem pedido específico: sugira a melhor ideia para este material)"}` +
      (params.instrucoes ? `\nAjustes pedidos: ${params.instrucoes}` : "") +
      `\nDuração desejada do vídeo: cerca de ${params.duracaoSeg} segundos.` +
      `\n\nMATERIAL DISPONÍVEL:\n${catalogo}`;

    const palavras = Math.round(params.duracaoSeg * 2.4);

    // 2) Criador de Ideia
    cancelado(job);
    atualizar(job, { etapa: "ideia", passo: 1, mensagem: "Agente 02: criando a ideia do vídeo..." });
    resultados[1] = await chamarLLM(`${REGRAS_GERAIS}\n\n${AGENTES_MATERIAL[1].instrucao}`, cabecalho, AGENTES_MATERIAL[1].maxTokens);
    job.resultados[1] = resultados[1];

    // 3) Roteirista
    cancelado(job);
    atualizar(job, { etapa: "roteiro", passo: 2, mensagem: "Agente 03: escrevendo o roteiro..." });
    resultados[2] = await chamarLLM(
      `${REGRAS_GERAIS}\n\n${AGENTES_MATERIAL[2].instrucao}`,
      `${cabecalho}\n\nIDEIA APROVADA:\n${resultados[1]}\n\nEscreva a narração com cerca de ${palavras} palavras.`,
      AGENTES_MATERIAL[2].maxTokens
    );
    job.resultados[2] = resultados[2];

    // 4) Revisor de Roteiro
    cancelado(job);
    atualizar(job, { etapa: "revisao", passo: 3, mensagem: "Agente 04: revisando o roteiro..." });
    resultados[3] = await chamarLLM(
      `${REGRAS_GERAIS}\n\n${AGENTES_MATERIAL[3].instrucao}`,
      `${cabecalho}\n\nROTEIRO PARA REVISAR:\n${resultados[2]}`,
      AGENTES_MATERIAL[3].maxTokens
    );
    job.resultados[3] = resultados[3];

    // 5) Diretor de Cenas
    cancelado(job);
    atualizar(job, { etapa: "plano", passo: 4, mensagem: "Agente 05: montando o plano de cenas..." });

    const narracao = limparTextoNarracao(resultados[3]);

    if (narracao.length < 100) {
      throw new Error("O roteiro final ficou curto demais. Tente de novo.");
    }

    const quantidade = Math.max(4, Math.min(16, Math.round(params.duracaoSeg / 7)));
    const cenas = dividirEmCenasTexto(narracao, quantidade);

    const listaCenas = cenas.map(c => `CENA ${c.n} (cerca de ${Math.round(c.texto.length / 15)} s): ${c.texto}`).join("\n\n");

    let planoBruto = null;

    try {
      const resposta = await chamarLLM(
        `${REGRAS_GERAIS}\n\nVocê é o Diretor de Cenas. Escolha qual material (foto ou vídeo) ilustra cada cena da narração. ` +
        `Regras: 1) Use apenas os arquivos do catálogo, pelo código (ex.: V1, F2). 2) Escolha o material que melhor combina com o que a cena diz. ` +
        `3) Pode repetir um arquivo, mas prefira variar e use todo o material pelo menos uma vez quando fizer sentido. ` +
        `4) Para vídeos, informe "inicio" em segundos, escolhendo o momento certo; inicio + duração estimada da cena não pode passar da duração do vídeo. ` +
        `5) Para fotos, inicio é 0. 6) Nunca invente material. ` +
        `Responda somente JSON: {"cenas":[{"n":1,"arquivo":"V1","inicio":0}]}`,
        `MATERIAL:\n${catalogo}\n\nCENAS DA NARRAÇÃO:\n${listaCenas}`,
        3000,
        true
      );

      planoBruto = JSON.parse(resposta).cenas;
    } catch (erro) {
      if (erro && erro.cancelado) throw erro;
      planoBruto = null;
    }

    const plano = corrigirPlano(planoBruto, cenas, meta);
    resultados[4] = textoDoPlano(plano);
    job.resultados[4] = resultados[4];
    job.plano = plano;
    job.cenas = cenas;
    job.params = params;

    salvarEstado(idm, { params, cenas, plano, resultados });

    atualizar(job, {
      status: "aguardando_aprovacao",
      etapa: "plano",
      passo: 5,
      mensagem: "Plano pronto. Confira as cenas e aprove para montar o vídeo."
    });

  } catch (erro) {
    if (erro && erro.cancelado) {
      atualizar(job, { status: "cancelado", mensagem: "Produção cancelada." });
    } else {
      console.error("Erro no modo material (fase 1):", (erro && erro.message) || erro);
      atualizar(job, { status: "erro", erro: (erro && erro.message) || "Erro desconhecido." });
    }
  }
}

// ---------- Fase 2: narracao e montagem ----------

function filtroEncaixar(L, A) {
  return (
    `split=2[a][b];` +
    `[a]scale=${L}:${A}:force_original_aspect_ratio=increase,crop=${L}:${A},boxblur=20:3[bg];` +
    `[b]scale=${L}:${A}:force_original_aspect_ratio=decrease[fg];` +
    `[bg][fg]overlay=(W-w)/2:(H-h)/2`
  );
}

async function renderizarCena(job, pid, item, arq, quadros, opcoes, saida, indice) {
  const { largura: L, altura: A, somOriginal } = opcoes;
  const duracao = quadros / FPS_MATERIAL;
  const caminho = path.join(pastaMaterial(pid), arq.arquivo);
  const codecs = [
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-pix_fmt", "yuv420p", "-r", String(FPS_MATERIAL),
    "-t", duracao.toFixed(3)
  ];

  const audioCodec = ["-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2"];
  let args;

  if (arq.tipo === "imagem") {
    const Lz = Math.round(L * 1.5);
    const Az = Math.round(A * 1.5);
    const zoom = indice % 2 === 0 ? `1+0.12*on/${quadros}` : `1.12-0.12*on/${quadros}`;

    args = [
      "-y", "-i", caminho
    ];

    if (somOriginal) args.push("-f", "lavfi", "-t", duracao.toFixed(3), "-i", "anullsrc=r=44100:cl=stereo");

    args.push(
      "-filter_complex",
      `[0:v]${filtroEncaixar(Lz, Az)},` +
      `zoompan=z='${zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${quadros}:s=${L}x${A}:fps=${FPS_MATERIAL},format=yuv420p[v]`,
      "-map", "[v]"
    );

    if (somOriginal) args.push("-map", "1:a", ...audioCodec); else args.push("-an");

  } else {
    args = ["-y", "-ss", String(item.inicio || 0), "-i", caminho];

    const usaAudioDoVideo = somOriginal && arq.temAudio;

    if (somOriginal && !usaAudioDoVideo) {
      args.push("-f", "lavfi", "-t", duracao.toFixed(3), "-i", "anullsrc=r=44100:cl=stereo");
    }

    let grafico =
      `[0:v]${filtroEncaixar(L, A)},fps=${FPS_MATERIAL},` +
      `tpad=stop_mode=clone:stop_duration=${(duracao + 1).toFixed(1)},format=yuv420p[v]`;

    if (usaAudioDoVideo) {
      grafico += `;[0:a:0]volume=0.3,aresample=44100,aformat=channel_layouts=stereo,apad[a]`;
    }

    args.push("-filter_complex", grafico, "-map", "[v]");

    if (usaAudioDoVideo) args.push("-map", "[a]", ...audioCodec);
    else if (somOriginal) args.push("-map", "1:a", ...audioCodec);
    else args.push("-an");
  }

  args.push(...codecs, saida);
  await rodarFfmpeg(args, job);
}

async function executarMaterialFase2(job, pid) {
  const idm = job.id;
  const pasta = pastaDoJob(idm);

  try {
    const params = job.params;
    const meta = lerMeta(pid);
    const porId = new Map(meta.arquivos.map(a => [a.id, a]));

    for (const p of job.plano) {
      if (!porId.has(p.arquivo)) {
        throw new Error(`O arquivo ${p.arquivo} não está mais no servidor. Envie o material de novo e refaça o plano.`);
      }
    }

    atualizar(job, { etapa: "narracao", passo: 5, mensagem: "Gerando a voz da narração..." });
    const audio = await gerarNarracao(job, job.resultados[3], pasta);
    job.temAudio = true;

    const duracaoTotal = await duracaoDoAudio(audio);
    const totalQuadros = Math.max(job.plano.length, Math.round(duracaoTotal * FPS_MATERIAL));
    const somaPesos = job.plano.reduce((s, p) => s + p.texto.length, 0) || 1;

    const vertical = params.orientacao === "vertical";
    const opcoes = {
      largura: vertical ? 720 : 1280,
      altura: vertical ? 1280 : 720,
      somOriginal: params.somOriginal === true
    };

    const pastaClipes = path.join(pasta, "clipes");
    fs.rmSync(pastaClipes, { recursive: true, force: true });
    fs.mkdirSync(pastaClipes, { recursive: true });

    const clipes = [];
    let acumulado = 0;
    let quadrosAntes = 0;

    for (let i = 0; i < job.plano.length; i++) {
      cancelado(job);
      atualizar(job, { etapa: "montagem", passo: 6, mensagem: `Montando o vídeo (cena ${i + 1} de ${job.plano.length})...` });

      const item = job.plano[i];
      acumulado += item.texto.length;
      const quadrosAte = Math.round((acumulado / somaPesos) * totalQuadros);
      const quadros = Math.max(FPS_MATERIAL, quadrosAte - quadrosAntes);
      quadrosAntes = quadrosAte;

      const clipe = path.join(pastaClipes, `clipe_${String(i + 1).padStart(3, "0")}.mp4`);
      await renderizarCena(job, pid, item, porId.get(item.arquivo), quadros, opcoes, clipe, i);
      clipes.push(clipe);
    }

    cancelado(job);
    atualizar(job, { passo: 7, mensagem: "Juntando tudo no vídeo final..." });

    const lista = path.join(pasta, "lista.txt");
    fs.writeFileSync(lista, clipes.map(c => `file '${c.replace(/'/g, "'\\''")}'`).join("\n"));

    const arquivoVideo = path.join(pasta, "video.mp4");
    fs.rmSync(arquivoVideo, { force: true });

    const argsFinais = ["-y", "-f", "concat", "-safe", "0", "-i", lista, "-i", audio];

    if (opcoes.somOriginal) {
      argsFinais.push(
        "-filter_complex",
        "[0:a]aresample=44100[o];[1:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.6[n];" +
        "[o][n]amix=inputs=2:duration=first:dropout_transition=0,volume=2[a]",
        "-map", "0:v:0", "-map", "[a]"
      );
    } else {
      argsFinais.push("-map", "0:v:0", "-map", "1:a:0");
    }

    argsFinais.push("-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", arquivoVideo);

    await rodarFfmpeg(argsFinais, job);
    fs.rmSync(pastaClipes, { recursive: true, force: true });

    const estado = lerEstado(idm) || {};
    estado.duracao = duracaoTotal;
    salvarEstado(idm, estado);

    atualizar(job, {
      status: "concluido",
      etapa: "pronto",
      passo: PASSOS_MATERIAL,
      temVideo: true,
      duracao: duracaoTotal,
      mensagem: "Vídeo pronto! Assista e aprove para liberar a divulgação."
    });

  } catch (erro) {
    if (erro && erro.cancelado) {
      atualizar(job, { status: "aguardando_aprovacao", mensagem: "Montagem cancelada. Você pode aprovar o plano de novo." });
    } else {
      console.error("Erro no modo material (fase 2):", (erro && erro.message) || erro);
      atualizar(job, { status: "erro", erro: (erro && erro.message) || "Erro desconhecido." });
    }
  }
}

// ---------- Rotas ----------

function resumoMaterial(pid, tem) {
  const idm = idMaterial(pid);
  let job = jobs.get(idm);

  if (!job) {
    const estado = lerEstado(idm);

    if (!estado || !estado.plano) return { status: "nenhum" };

    const temVideo = fs.existsSync(path.join(pastaDoJob(idm), "video.mp4"));

    job = {
      status: temVideo ? "concluido" : "aguardando_aprovacao",
      etapa: temVideo ? "pronto" : "plano",
      passo: temVideo ? PASSOS_MATERIAL : 5,
      mensagem: temVideo ? "Vídeo pronto." : "Plano pronto. Confira as cenas e aprove para montar o vídeo.",
      resultados: estado.resultados || {},
      plano: estado.plano,
      params: estado.params,
      temVideo,
      duracao: estado.duracao || 0
    };
  }

  const novos = {};

  for (const [i, texto] of Object.entries(job.resultados || {})) {
    if (!tem.has(Number(i))) novos[i] = texto;
  }

  return {
    status: job.status,
    etapa: job.etapa,
    passo: job.passo,
    totalPassos: PASSOS_MATERIAL,
    mensagem: job.mensagem,
    erro: job.erro || null,
    plano: job.plano || null,
    temVideo: !!job.temVideo,
    duracao: job.duracao || 0,
    resultados: novos
  };
}

app.get("/api/material/:id", exigirAutenticacao, (req, res) => {
  const pid = req.params.id;

  if (!idValido(pid)) return res.status(400).json({ erro: "Projeto inválido." });

  const tem = new Set(
    String(req.query.tem || "").split(",").filter(n => n.trim() !== "").map(Number).filter(Number.isInteger)
  );

  return res.json({
    arquivos: lerMeta(pid).arquivos.map(dadosPublicosArquivo),
    job: resumoMaterial(pid, tem)
  });
});

app.post("/api/material/:id/iniciar", exigirAutenticacao, (req, res) => {
  try {
    const pid = req.params.id;

    if (!idValido(pid)) return res.status(400).json({ erro: "Projeto inválido." });

    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ erro: "Serviço de inteligência artificial não configurado." });
    }

    const corpo = req.body || {};
    const meta = lerMeta(pid);

    if (!meta.arquivos.length) {
      return res.status(400).json({ erro: "Envie pelo menos uma foto ou vídeo." });
    }

    const ativo = jobAtivo();

    if (ativo) {
      return res.status(409).json({
        erro: ativo.id === idMaterial(pid) ? "Este projeto já está em produção." : "Já existe outro projeto em produção. Aguarde terminar."
      });
    }

    limparPastasAntigas();

    const idm = idMaterial(pid);
    fs.rmSync(path.join(pastaDoJob(idm), "video.mp4"), { force: true });
    fs.rmSync(path.join(pastaDoJob(idm), "estado.json"), { force: true });

    const params = {
      nome: String(corpo.nome || "").trim().slice(0, 200),
      briefing: String(corpo.briefing || "").trim().slice(0, 1500),
      instrucoes: String(corpo.instrucoes || "").trim().slice(0, 1000),
      duracaoSeg: Math.max(30, Math.min(600, Number(corpo.duracaoSeg) || 90)),
      orientacao: corpo.orientacao === "vertical" ? "vertical" : "horizontal",
      somOriginal: corpo.somOriginal === true
    };

    const job = {
      id: idm,
      modo: "material",
      status: "rodando",
      etapa: "analise",
      passo: 0,
      mensagem: "Iniciando...",
      erro: null,
      cancelar: false,
      resultados: {},
      plano: null,
      temVideo: false,
      temAudio: false,
      duracao: 0,
      iniciadoEm: Date.now(),
      atualizadoEm: Date.now()
    };

    jobs.set(idm, job);
    executarMaterialFase1(job, pid, params);

    return res.status(202).json({ sucesso: true });

  } catch (erro) {
    console.error("Erro ao iniciar o modo material.");
    return res.status(500).json({ erro: "Não foi possível iniciar." });
  }
});

app.post("/api/material/:id/montar", exigirAutenticacao, (req, res) => {
  try {
    const pid = req.params.id;

    if (!idValido(pid)) return res.status(400).json({ erro: "Projeto inválido." });

    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ erro: "Serviço de inteligência artificial não configurado." });
    }

    const ativo = jobAtivo();

    if (ativo) {
      return res.status(409).json({ erro: "Já existe uma produção em andamento. Aguarde terminar." });
    }

    const idm = idMaterial(pid);
    let job = jobs.get(idm);

    if (!job || !job.plano) {
      const estado = lerEstado(idm);

      if (!estado || !estado.plano) {
        return res.status(400).json({ erro: "Não há plano para montar. Crie o plano primeiro." });
      }

      job = {
        id: idm,
        modo: "material",
        resultados: estado.resultados || {},
        plano: estado.plano,
        cenas: estado.cenas,
        params: estado.params
      };

      jobs.set(idm, job);
    }

    Object.assign(job, {
      status: "rodando",
      etapa: "narracao",
      passo: 5,
      mensagem: "Iniciando a montagem...",
      erro: null,
      cancelar: false,
      temVideo: false,
      atualizadoEm: Date.now()
    });

    executarMaterialFase2(job, pid);

    return res.status(202).json({ sucesso: true });

  } catch (erro) {
    console.error("Erro ao iniciar a montagem.");
    return res.status(500).json({ erro: "Não foi possível iniciar a montagem." });
  }
});

app.post("/api/material/:id/divulgacao", exigirAutenticacao, async (req, res) => {
  try {
    const pid = req.params.id;

    if (!idValido(pid)) return res.status(400).json({ erro: "Projeto inválido." });

    if (!req.body || req.body.aprovado !== true) {
      return res.status(403).json({ erro: "Este agente só funciona depois que você aprovar o vídeo." });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ erro: "Serviço de inteligência artificial não configurado." });
    }

    const estado = lerEstado(idMaterial(pid));

    if (!estado || !estado.resultados) {
      return res.status(400).json({ erro: "Não encontrei o roteiro deste vídeo no servidor." });
    }

    const r = estado.resultados;
    const texto = await chamarLLM(
      `${REGRAS_GERAIS}\n\n${AGENTES_MATERIAL[5].instrucao}`,
      `Projeto: ${String(req.body.nome || (estado.params && estado.params.nome) || "").slice(0, 200)}\n\n` +
      `IDEIA:\n${cortar(r[1], 4000)}\n\nROTEIRO FINAL:\n${cortar(r[3], 12000)}`,
      AGENTES_MATERIAL[5].maxTokens
    );

    return res.json({ resultado: texto });

  } catch (erro) {
    console.error("Erro ao gerar a divulgação.");
    return res.status(500).json({ erro: "Não foi possível gerar a divulgação." });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`YouTube AI Studio online na porta ${PORT}`);
});
