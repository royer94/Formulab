# FormuLab — Laboratorio de Formulación Cosmética (Frescura Natural)

Aplicación web para formulación cosmética, costeo de lotes y kits, generación de BMR (Batch Manufacturing Record), control de inventario de insumos/empaques y sincronización con el **ERP de Frescura Natural**.

## Arquitectura
- **`index.html`**: aplicación SPA estática (HTML/CSS/JS + Firebase Auth & Firestore).
- **`api/erp.js`**: proxy serverless en Vercel hacia el ERP de Frescura Natural (`GET` catálogo / `?ping=1`, `POST` catálogo y lotes de producción). Valida JWT de Firebase Auth y adjunta `ERP_API_TOKEN` en el servidor.
- **`api/groq.js`**: proxy serverless en Vercel hacia Groq para asistencia de formulación/INCI. Valida JWT de Firebase Auth.
- **`api/_auth.js`**: verificación compartida de tokens JWT de Firebase Auth.
- **`firestore.rules` / `firebase.json`**: reglas de seguridad de Firestore (acceso restringido a `users/{uid}`).
- **`vercel.json`**: cabeceras de seguridad HTTP y política `Cache-Control: no-store` para `/api/*`.

## Variables de entorno en Vercel
Configurar en **Vercel → Project Settings → Environment Variables**:

| Variable | Requerida | Descripción |
| :--- | :---: | :--- |
| `GROQ_API_KEY` | Sí | API key de Groq para funciones de IA en fórmulas. |
| `ERP_API_TOKEN` | Sí | Token secreto de autenticación contra el ERP de Frescura Natural. |
| `ERP_API_URL` | No | URL del endpoint del ERP (por defecto: `https://frescuradmin.vercel.app/api/insumos.php`). |
| `FIREBASE_API_KEY` | No | Web API Key del proyecto Firebase (usa la del proyecto `cosmolab-prod` por defecto). |

## Reglas de Firestore
Las reglas en `firestore.rules` restringen la lectura y escritura de `users/{uid}` exclusivamente al usuario autenticado propietario (`request.auth.uid == userId`) y bloquean cualquier otra colección.

Para desplegarlas desde Firebase CLI:
```bash
firebase deploy --only firestore:rules
```
O copiando el contenido de `firestore.rules` en **Firebase Console → Firestore Database → Rules → Publicar**.

## Contrato de integración con el ERP (`/api/erp`)
Todas las peticiones requieren cabecera `Authorization: Bearer <Firebase ID Token>`:
- `GET /api/erp?ping=1`: verifica conectividad con el ERP sin modificar datos.
- `GET /api/erp`: descarga el catálogo maestro de insumos y stock desde el ERP.
- `POST /api/erp`:
  - Sincronización de catálogo (con `mode: "replace"` / `sync_mode: "master"` tras confirmación del usuario).
  - Registro de lote fabricado (`action: "register_production_batch"`), enviando `production_batch` (incluyendo `consumed_materials` consolidados con `sku` canónico) y `insumos`.

## Atajos de teclado
- **`Ctrl + S`** (o **`Cmd + S`** en macOS) dentro del editor de fórmulas: guarda la fórmula activa.
