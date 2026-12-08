// Vercel Serverless Function — Proxy seguro hacia el ERP de Frescura Natural
// Valida sesión Firebase del usuario y adjunta ERP_API_TOKEN desde variables de entorno
// para nunca exponer credenciales del ERP en el navegador.

const FIREBASE_WEB_API_KEY = process.env.FIREBASE_API_KEY || "AIzaSyB_k7ryDd4jyAhaMic6ChnQ4gZ0gb0H6YQ";
const DEFAULT_ERP_URL = process.env.ERP_API_URL || "https://frescuradmin.vercel.app/api/insumos.php";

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
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido" });
  }

  const user = await verifyFirebaseAuth(req);
  if (!user) {
    return res.status(401).json({ error: "Sesión no autorizada. Inicia sesión en FormuLab." });
  }

  const erpToken = process.env.ERP_API_TOKEN;
  if (!erpToken) {
    return res.status(500).json({
      error: "ERP_API_TOKEN no configurada en Vercel. Agrega la variable de entorno ERP_API_TOKEN en tu proyecto de Vercel."
    });
  }

  const targetUrl = DEFAULT_ERP_URL;
  const isPing = req.query?.ping === "1" || req.url?.includes("ping=1");

  try {
    const upstreamHeaders = {
      "Accept": "application/json",
      "Authorization": erpToken.startsWith("Bearer ") ? erpToken : `Bearer ${erpToken}`,
      "X-ERP-Token": erpToken.replace(/^Bearer\s+/i, "")
    };

    const fetchOpts = {
      method: isPing ? "GET" : req.method,
      headers: upstreamHeaders
    };

    if (!isPing && req.method === "POST") {
      upstreamHeaders["Content-Type"] = "application/json";
      fetchOpts.body = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
    }

    const erpRes = await fetch(targetUrl, fetchOpts);
    const rawText = await erpRes.text();

    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    if (isPing) {
      return res.status(erpRes.ok ? 200 : erpRes.status).json({
        ok: erpRes.ok,
        status: erpRes.status,
        message: erpRes.ok ? "Conexión verificada con el ERP" : `El ERP respondió HTTP ${erpRes.status}`
      });
    }

    if (parsed !== null) {
      return res.status(erpRes.status).json(parsed);
    }
    res.status(erpRes.status).send(rawText);
  } catch (err) {
    return res.status(502).json({ error: err.message || "No se pudo conectar con el servidor del ERP" });
  }
}
