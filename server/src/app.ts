import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { config } from './config.js';
import { getDbMode } from './db/pool.js';
import { repo } from './db/repository.js';
import { optionalAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/error.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { alertsRouter } from './routes/alerts.js';
import { authRouter } from './routes/auth.js';
import { casesRouter } from './routes/cases.js';
import { feedbackRouter } from './routes/feedback.js';
import { knowledgeRouter } from './routes/knowledge.js';
import { maintenanceRouter } from './routes/maintenance.js';
import { reportsRouter } from './routes/reports.js';
import { safetyRouter } from './routes/safety.js';
import { telemetryRouter } from './routes/telemetry.js';
import { voiceRouter } from './routes/voice.js';
import { initializeAndSeed } from './seed/run.js';

export const app = express();
app.set('trust proxy', 1);

// Auto-seed in memory or MySQL before serving requests (safe & idempotent for tests & direct app imports)
let bootPromise: Promise<unknown> | null = null;
app.use((_req, _res, next) => {
  if (!bootPromise) {
    bootPromise = initializeAndSeed(false);
  }
  void bootPromise.then(() => next()).catch(next);
});

const allowedOrigins = new Set([
  config.clientOrigin,
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);
if (process.env.VERCEL_URL) allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  }),
);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.has(origin)) {
        cb(null, true);
        return;
      }
      cb(null, false);
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: '4mb' }));
app.use(express.urlencoded({ extended: true, limit: '4mb' }));
app.use('/api', apiRateLimiter);
app.use('/api', optionalAuth);

const uploadsDir = process.env.VERCEL
  ? path.join('/tmp', 'equipsense-uploads')
  : path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Health check
app.get('/api/health', async (_req, res) => {
  const db = getDbMode();
  const [kbChunks, equipmentCount, workOrdersCount] = await Promise.all([
    repo.countKbChunks(),
    repo.listEquipment().then(l => l.length),
    repo.listWorkOrders().then(l => l.length),
  ]);
  const aiMode = config.openai.isConfigured ? 'openai' : 'local-knowledge';

  res.json({
    status: 'healthy',
    product: 'EquipSense AI',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    dbMode: db.mode,
    aiMode,
    kbChunks,
    seededCounts: {
      equipment: equipmentCount,
      workOrders: workOrdersCount,
      kbChunks,
    },
    aiProvider: {
      provider: 'OpenAI GenAI',
      configured: config.openai.isConfigured,
      textModel: config.openai.textModel,
      embedModel: config.openai.embedModel,
      mode: aiMode,
    },
    database: db,
  });
});

// Modular EquipSense AI REST + SSE routes
app.use('/api/auth', authRouter);
app.use('/api/cases', casesRouter);
app.use('/api/maintenance', maintenanceRouter);
app.use('/api/knowledge', knowledgeRouter);
app.use('/api/telemetry', telemetryRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/safety', safetyRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/voice', voiceRouter);
app.use('/api', feedbackRouter);

// Serve frontend production build if present
const candidateDistPaths = [
  path.resolve(process.cwd(), '../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
];
const clientDistPath = candidateDistPaths.find(p => fs.existsSync(p));
if (clientDistPath) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use(errorHandler);
