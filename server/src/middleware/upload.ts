import multer from 'multer';
import path from 'path';
import fs from 'fs';

const uploadsRoot = process.env.VERCEL
  ? path.join('/tmp', 'equipsense-uploads')
  : path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsRoot)) {
  fs.mkdirSync(uploadsRoot, { recursive: true });
}

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsRoot),
  filename: (_req, file, cb) => {
    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

export const visionUpload = multer({
  storage: diskStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExt = new Set(['.png', '.jpg', '.jpeg', '.webp']);
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedMime = file.mimetype.startsWith('image/');
    if (!allowedExt.has(ext) || !allowedMime) {
      cb(Object.assign(new Error('Only PNG, JPG, JPEG, or WEBP images up to 5MB are allowed.'), { status: 400 }));
      return;
    }
    cb(null, true);
  },
});

export const knowledgeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExt = new Set(['.md', '.txt', '.pdf']);
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExt.has(ext)) {
      cb(Object.assign(new Error('Only .md, .txt, and .pdf files up to 5MB are allowed.'), { status: 400 }));
      return;
    }
    cb(null, true);
  },
});

export const audioUpload = multer({
  storage: diskStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExt = new Set(['.webm', '.wav', '.mp3', '.m4a', '.ogg']);
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExt.has(ext) && !file.mimetype.startsWith('audio/')) {
      cb(Object.assign(new Error('Only audio files (.webm, .wav, .mp3, .m4a, .ogg) up to 10MB are allowed.'), { status: 400 }));
      return;
    }
    cb(null, true);
  },
});
