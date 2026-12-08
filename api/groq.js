// Vercel Serverless Function
// Valida sesión Firebase, recibe { messages, system, maxTokens } desde el cliente
// y llama a Groq usando la API key guardada como variable de entorno.

const FIREBASE_WEB_API_KEY = process.env.FIREBASE_API_KEY || "AIzaSyB_k7ryDd4jyAhaMic6ChnQ4gZ0gb0H6YQ";

async function verifyFirebaseAuth(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const user = data?.users?.[0];
    return user?.localId ? user : null;
  } catch {
    return null;
  }
}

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
  if (!Array.isArray(messages)) {
    return res.status(400).json({ error: "'messages' es requerido y debe ser un array" });
  }

  try {
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + key
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        max_tokens: maxTokens || 1500,
        messages: [{ role: "system", content: system || "" }, ...messages]
      })
    });

    const data = await groqRes.json();

    if (!groqRes.ok) {
      return res.status(groqRes.status).json({ error: data?.error?.message || "Error de Groq" });
    }

    const content = data.choices?.[0]?.message?.content || "";
    return res.status(200).json({ content });

  } catch (err) {
    return res.status(500).json({ error: err.message || "Error interno" });
  }
}
