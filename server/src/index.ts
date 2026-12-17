import http from 'http';
import { app } from './app.js';
import { config } from './config.js';
import { closePool, getDbMode } from './db/pool.js';
import { initializeAndSeed } from './seed/run.js';
import { telemetrySimulator } from './services/simulator.js';

const server = http.createServer(app);

async function start() {
  const summary = await initializeAndSeed(false);
  telemetrySimulator.start();

  server.listen(config.port, () => {
    console.log('=======================================================');
    console.log('  EquipSense AI — Blueprint Control Room API');
    console.log('=======================================================');
    console.log(`-> Listening:  http://localhost:${config.port}`);
    console.log(`-> DB Mode:    ${getDbMode().mode} (${summary.equipmentCount} assets, ${summary.partsCount} parts)`);
    console.log(`-> AI Mode:    ${config.openai.isConfigured ? `OpenAI (${config.openai.textModel})` : 'Local knowledge mode (no API key)'}`);
    console.log(`-> Knowledge:  ${summary.kbChunks} indexed chunks`);
    console.log('=======================================================');
  });
}

void start().catch(err => {
  console.error('[EquipSense] Startup failed:', err);
  process.exitCode = 1;
});

process.on('SIGTERM', () => {
  telemetrySimulator.stop();
  server.close(() => {
    void closePool();
  });
});
