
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
    instrucao: `Você é o Criador de Imagens. Crie uma lista numerada de prompts de imagem (em inglês, detalhados, seguindo o estilo definido pelo Diretor Visual), um para cada momento importante do roteiro, cerca de 25 a 40 imagens. Para cada uma indique em qual trecho do roteiro ela entra.`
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

const LIMITE_RESULTADO = 14000;
const LIMITE_TOTAL_CONTEXTO = 45000;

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

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`YouTube AI Studio online na porta ${PORT}`);
});
