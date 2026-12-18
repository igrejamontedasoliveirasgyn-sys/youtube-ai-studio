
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

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`YouTube AI Studio online na porta ${PORT}`);
});
