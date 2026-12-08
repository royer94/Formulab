// Helper compartido para verificar sesiones de Firebase Auth en Vercel Serverless Functions.
// El prefijo "_" evita que Vercel exponga este archivo como endpoint HTTP público.

const FIREBASE_WEB_API_KEY = process.env.FIREBASE_API_KEY || "AIzaSyB_k7ryDd4jyAhaMic6ChnQ4gZ0gb0H6YQ";

export async function verifyFirebaseAuth(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8000)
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
