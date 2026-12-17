# EquipSense AI — Blueprint Control Room

EquipSense AI is a full-stack industrial maintenance intelligence platform combining grounded RAG troubleshooting, voice interaction, live digital twins, predictive scheduling, LOTO safety gates, spare-parts inventory intelligence, and Markdown/PDF reporting.

> **Disclaimer:** All seeded telemetry, manuals, torque/clearance specifications, part numbers, and cost figures are **sample data** for demonstration. Replace them with approved OEM manuals before production use. AI output is decision support only; site procedures and qualified personnel always take precedence.

## Architecture

```text
equipsense-ai/
├─ package.json                # Root orchestration: install:all, dev, build, test, seed, eval:rag
├─ docker-compose.yml          # MySQL 8.4 + Express API (5000) + Nginx Client (3000)
├─ server/                     # Node + Express + TypeScript + MySQL2 + Zod + JWT + PDFKit
│  ├─ src/db/                  # 16-table MySQL schema, auto-migrations, memoryStore fallback
│  ├─ src/seed/                # 14 assets (8 types), 44 parts, 15 work orders, 30d telemetry, 3 users
│  ├─ src/knowledge/           # 30 Markdown docs (167 chunks), BM25 + OpenAI embeddings, MMR, guardrails, eval.ts
│  ├─ src/services/            # Copilot, diagnosis, RUL, anomaly (Z-score/EWMA), simulator, scheduler, cost, PDF
│  └─ src/routes/              # REST + SSE endpoints with Helmet, CORS allow-list, rate limits, JWT
└─ client/                     # React 18 + Vite + TS + Tailwind + Framer Motion + Recharts + Zustand
   ├─ src/design/              # Blueprint Control Room tokens (17px base, A−/A/A+/A++), Logo SVG, 8 Machine SVGs
   ├─ src/hooks/               # useVoice (Web Speech STT/TTS + commands), useSSE, useAuth
   ├─ src/pages/               # Login, Command, Copilot, Diagnosis, Schedule, Spares, Reports, Knowledge, Safety, Settings, AssetTwin
   └─ public/                  # Favicon, 32/192/512 PNG icons, PWA manifest + offline service worker
```

## Run Locally

### 1. Install Dependencies
```powershell
npm run install:all
```

### 2. Configure Environment (Optional for Local Mode)
Copy `server/.env.example` to `server/.env`.
- **MySQL 8.4:** Set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE=equipsense`. If MySQL is unreachable, the server automatically activates `memory-demo` fallback so the full app works out of the box.
- **OpenAI GenAI:** Set `OPENAI_API_KEY` (server-side only) for live GPT responses, `text-embedding-3-small` vectors, Vision photo inspection, and Whisper/TTS endpoints. Without a key, **Local knowledge mode** provides extractive, strictly cited RAG answers.

### 3. Seed & Start
```powershell
npm run seed
npm run dev
```
- Web Client: `http://localhost:3000`
- API Server: `http://localhost:5000`
- Health Check: `http://localhost:5000/api/health`

### 4. Docker Compose
```powershell
$env:MYSQL_PASSWORD = "your-local-mysql-password"
$env:JWT_SECRET = "your-local-random-secret"
docker compose up --build
```
Open `http://localhost:3000`. Nginx proxies `/api/` and `/uploads/` to the Express container with SSE buffering disabled.

### 5. Vercel (All-in-One Frontend + Serverless API)
This repository includes `vercel.json` and `api/index.js` for deploying the Vite client (`client/dist`) and Express API (`/api/*`) together on Vercel:
1. Import `sreehari9789-prog/EquipsenseAI` in Vercel with Root Directory `.`.
2. Add Environment Variables in Vercel:
   - `JWT_SECRET` (required)
   - `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE=equipsense` (external MySQL 8+ recommended for persistence across serverless invocations)
   - `OPENAI_API_KEY` *(optional; leave empty for Local knowledge mode)*
3. Deploy — `vercel.json` runs `npm run install:all && npm run build` and routes `/api/*` to `api/index.js`.

## Validation & RAG Evaluation

```powershell
npm run build      # TypeScript compile (server + client) and Vite production bundle
npm test           # Server Supertest API suite + Client Vitest / Testing Library suite
npm run eval:rag   # Evaluates retrieval hit-rate and groundedness across 30 Q&A pairs
```

## API Overview

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/login` | JWT sign-in (demo roles or email/password) |
| `GET` | `/api/health` | Status, `dbMode`, `aiMode`, `kbChunks` |
| `GET` | `/api/maintenance/dashboard` | Fleet metrics, assets, work orders, alerts |
| `GET` | `/api/maintenance/equipment` | All 14 seeded assets across 8 equipment types |
| `GET` | `/api/maintenance/equipment/:id` | Digital Twin payload, RUL, 90d recurring faults |
| `POST` | `/api/maintenance/chat` | Grounded RAG Copilot answer with citations |
| `POST` | `/api/maintenance/chat/stream` | SSE streaming grounded Copilot answer |
| `POST` | `/api/maintenance/diagnosis` | Fault triage with ranked causes & safety warnings |
| `POST` | `/api/maintenance/vision` | Photo inspection (OpenAI Vision or guided checklist) |
| `GET/POST` | `/api/maintenance/schedule` | Risk-ranked RUL & cost schedule; create work order |
| `PATCH` | `/api/maintenance/work-orders/:id/status` | Update status (blocked unless LOTO signed) |
| `GET` | `/api/maintenance/spares` | Compatible spares + automatic reorder suggestions |
| `GET/POST` | `/api/maintenance/reports*` | Generate asset / shift handover reports |
| `GET` | `/api/reports/:id/pdf` | Download formatted PDF report |
| `GET` | `/api/knowledge/documents` & `/search` | Browse manuals & hybrid BM25/vector search |
| `POST` | `/api/knowledge/upload` | Admin-only manual ingest (`.md`, `.txt`, `.pdf`) |
| `GET` | `/api/telemetry/stream` | Live SSE sensor telemetry & anomaly alerts |
| `POST` | `/api/telemetry/simulate-fault` | Inject demo bearing/thermal/cavitation fault |
| `GET/POST` | `/api/safety/checklists` | Sign LOTO & zero-energy checklist to unlock gate |
| `POST` | `/api/feedback` | Store thumbs up/down answer feedback |
| `GET` | `/api/analytics/ai-quality` | Supervisor AI Quality & unanswered query report |

## Demo Script (6 Steps)

1. **Command Center:** Sign in as Technician/Supervisor, view Fleet Health Ring, exploded blueprint hotspots, and active alerts.
2. **Fault Simulation:** Click **Simulate fault** on Pump `P-101` (or open its Digital Twin) and watch telemetry ramp from warning to critical and raise a live anomaly alert.
3. **Voice / Typed Copilot:** Ask `"Why is pump P-101 vibrating?"` — inspect safety warnings first, `[S1]` manual citations, and optional step-by-step voice playback (`next step` / `repeat` / `stop`).
4. **Work Order & Smart LOTO Gate:** Click **Create Work Order from Answer**, note the locked LOTO gate, sign the LOTO checklist in **Safety Center**, and see auto-suggested spare parts.
5. **Shift Handover & PDF:** Open **Reports & PDF**, click **Generate Shift Handover**, preview Markdown, and click **Download PDF**.
6. **Confidence Gating:** Ask `"How do I bake a sourdough bread loaf?"` in AI Copilot and verify it politely declines to guess because it is not in the manuals.

## Screenshots

Verified end-to-end in live browser inspection covering Command Center, Digital Twin fault simulation, AI Copilot streaming & refusal gating, Fault Diagnosis, Predictive Scheduler, Safety Center LOTO gate, and Shift Handover PDF export.
