
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");
require("dotenv").config();

const app = express();

app.use(cors({
  origin: [
    "https://igrejamontedasoliveirasgyn-sys.github.io"
  ]
}));

app.use(express.json({ limit: "2mb" }));

app.get("/", (req, res) => {
  res.json({
    status: "online",
    sistema: "YouTube AI Studio",
    mensagem: "Servidor funcionando!"
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        erro: "Chave da OpenAI não configurada no servidor."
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

    res.json({
      resposta: resposta.choices[0].message.content
    });

  } catch (erro) {
    console.error("Erro na OpenAI:", erro.message);

    res.status(500).json({
      erro: "Não foi possível gerar a resposta.",
      detalhe: erro.message
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`YouTube AI Studio online na porta ${PORT}`);
});
