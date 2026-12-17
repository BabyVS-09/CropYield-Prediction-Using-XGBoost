import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const MODELS_ROOT = path.resolve(__dirname, 'public', 'models');

type ModelSlotKey = 'crop-identification' | 'disease-detection' | 'crop-health';

const ALLOWED_MODEL_SLOTS: ModelSlotKey[] = [
  'crop-identification',
  'disease-detection',
  'crop-health',
];

function inspectModelSlot(slot: ModelSlotKey) {
  const slotDir = path.resolve(MODELS_ROOT, slot);
  if (!slotDir.startsWith(MODELS_ROOT + path.sep)) {
    return { slot, available: false, modelUrl: null, labelsUrl: null, labels: [] as string[] };
  }

  const modelJsonPath = path.resolve(slotDir, 'model.json');
  const labelsJsonPath = path.resolve(slotDir, 'labels.json');

  const hasModel =
    modelJsonPath.startsWith(slotDir + path.sep) && fs.existsSync(modelJsonPath);
  const hasLabels =
    labelsJsonPath.startsWith(slotDir + path.sep) && fs.existsSync(labelsJsonPath);

  let labels: string[] = [];
  if (hasLabels) {
    try {
      const parsed = JSON.parse(fs.readFileSync(labelsJsonPath, 'utf-8'));
      if (Array.isArray(parsed)) {
        labels = parsed.filter((item): item is string => typeof item === 'string');
      } else if (parsed && Array.isArray(parsed.labels)) {
        labels = parsed.labels.filter((item: unknown): item is string => typeof item === 'string');
      }
    } catch {
      labels = [];
    }
  }

  return {
    slot,
    available: hasModel,
    modelUrl: hasModel ? `/models/${slot}/model.json` : null,
    labelsUrl: hasLabels ? `/models/${slot}/labels.json` : null,
    labels,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'CropYield AI Server',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/models/status', (_req, res) => {
    const slots = ALLOWED_MODEL_SLOTS.map(inspectModelSlot);
    res.json({
      modelsDirectory: 'public/models',
      slots,
    });
  });

  app.get('/api/project-zip', (_req, res) => {
    const publicZip = path.resolve(__dirname, 'public', 'downloads', 'CropYield_AI_Full_Project.zip');
    const distZip = path.resolve(__dirname, 'dist', 'downloads', 'CropYield_AI_Full_Project.zip');
    const zipPath = fs.existsSync(publicZip) ? publicZip : distZip;
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Project archive is not generated yet.' });
      return;
    }
    res.download(zipPath, 'CropYield_AI_Full_Project.zip');
  });

  if (fs.existsSync(MODELS_ROOT)) {
    app.use('/models', express.static(MODELS_ROOT));
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`CropYield AI listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
