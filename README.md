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

## Guided Maintenance Flow Architecture

The **Guided Maintenance Flow** unifies all maintenance stages around a single persisted `MaintenanceCase` object (`cases`, `case_images`, `case_parts` tables + `memoryStore` fallback + Zustand `localStorage` mirror) managed by `orchestratorReducer` (`client/src/flow/orchestrator.ts`) and `/api/cases*` REST endpoints:

1. **Step 1 — AI Copilot (`/copilot`):** Voice Orb captures speech (or editable text), extracts `{ equipment, symptoms, urgency }` via `POST /api/cases/:id/extract` (asks *"Which machine is this?"* with tappable machine cards if unclear), answers strictly from seeded manuals, and prompts to open Image Inspection.
2. **Step 2 — Image Input (`/image`):** Mobile camera capture and desktop drag-and-drop with client-side canvas compression, spoken/typed annotation notes, machine-specific photo tips, and multi-image upload (`POST /api/cases/:id/images`).
3. **Step 3 — Fault Diagnosis (`/diagnosis`):** Multimodal vision analysis (or interactive Guided Inspection Checklist in Local Knowledge Mode) via `POST /api/cases/:id/diagnose`, highlighting safety warnings first, confidence %, and cited manual sections.
4. **Step 4 — Predictive Schedule (`/schedule`):** Combines fault severity + RUL countdown + downtime economics (`GET /api/cases/:id/schedule`), with inline Lockout/Tagout (LOTO) sign-off gate and Work Order creation (`POST /api/cases/:id/schedule`).
5. **Step 5 — Spare Parts (`/spares`):** Auto-matches fault-specific spare parts (`GET /api/cases/:id/parts`) with bin stock, cost, and scheduled-date lead-time checks, editable BOM quantities, and Purchase Request creation (`POST /api/cases/:id/parts`).
6. **Step 6 — Case Report & Export (`/reports`):** Compiles complete Case Report with photos, diagnosis, citations, work order/LOTO status, parts BOM cost, and signature block (`POST /api/cases/:id/report`), plus read-aloud and PDF/Markdown download.

## 2-Minute Guided Flow Demo Script

1. **Sign In & Launch (0:00–0:20):** Open `http://localhost:3000`, click a Demo Role (`Arjun Nair — technician`), and click **Start Guided Flow** on the Command Center (or top of sidebar).
2. **Voice Intake (0:20–0:45):** Speak or enter *"The compressor is making a loud noise and getting hot"*. Inspect extracted asset `C-202`, symptoms, safety warnings, manual citations, and click **Open Image Inspection** (or say *"Yes"* / *"Continue"*).
3. **Capture & Multimodal Triage (0:45–1:15):** Upload or snap a fault area photo with a note (e.g., *"Oil mist near cooler fins"*), advance to **Fault Diagnosis**, tick a guided visual observation in Local Knowledge Mode, and recompute ranked probable faults.
4. **Schedule + LOTO + Spare Parts (1:15–1:40):** Click **Continue** to **Predictive Schedule**, inspect RUL & net savings, sign the inline LOTO gate + create Work Order, then open **Spare Parts** to verify stock vs lead time and click **Create Purchase Request**.
5. **Final PDF Report & Voice Controls (1:40–2:00):** Advance to **Case Report**, preview the compiled report (also saved in the **Reports** history), click **Download PDF**, and refresh mid-flow to confirm seamless case persistence.

## Screenshots

Verified end-to-end in live browser inspection covering Command Center, Guided Maintenance Flow (Copilot -> Images -> Diagnosis -> Schedule/LOTO -> Spare Parts -> Case PDF), Digital Twin fault simulation, Knowledge Library, and Settings AI Quality dashboard.
