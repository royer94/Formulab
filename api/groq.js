// Vercel Serverless Function
// Valida sesión Firebase, recibe { messages, system, maxTokens } desde el cliente
// y llama a Groq usando la API key guardada como variable de entorno.

import { verifyFirebaseAuth } from "./_auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido" });
  }

  const user = await verifyFirebaseAuth(req);
  if (!user) {
    return res.status(401).json({ error: "Sesión no autorizada. Inicia sesión en FormuLab." });
  }

  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return res.status(500).json({ error: "GROQ_API_KEY no configurada en el servidor" });
  }

  const { messages, system, maxTokens } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "'messages' es requerido y debe ser un array no vacío" });
  }
  if (messages.length > 40) {
    return res.status(400).json({ error: "Demasiados mensajes en la solicitud (máx. 40)" });
  }

  const safeMaxTokens = Math.min(Math.max(Number(maxTokens) || 1500, 64), 4096);

  try {
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + key
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        max_tokens: safeMaxTokens,
        messages: [{ role: "system", content: system || "" }, ...messages]
      }),
      signal: AbortSignal.timeout(30000)
    });

    const rawText = await groqRes.text();
    let data = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }

    if (data === null) {
      return res.status(groqRes.ok ? 502 : groqRes.status).json({
        error: groqRes.ok
          ? "Respuesta inválida (no JSON) del servicio de IA"
          : `El servicio de IA respondió HTTP ${groqRes.status}`
      });
    }

    if (!groqRes.ok) {
      return res.status(groqRes.status).json({ error: data?.error?.message || "Error de Groq" });
    }

    const content = data.choices?.[0]?.message?.content || "";
    return res.status(200).json({ content });

  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return res.status(504).json({ error: "El servicio de IA tardó demasiado en responder (timeout 30s)" });
    }
    return res.status(500).json({ error: err.message || "Error interno" });
  }
}
