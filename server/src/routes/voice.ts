import { Router } from 'express';
import OpenAI from 'openai';
import fs from 'fs';
import { z } from 'zod';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { audioUpload } from '../middleware/upload.js';
import { asyncHandler, validateBody } from '../middleware/validate.js';

export const voiceRouter = Router();

const speakSchema = z.object({
  text: z.string().trim().min(1).max(1500),
  voice: z.enum(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']).default('alloy'),
});

voiceRouter.get('/options', (_req, res) => {
  res.json({
    browserSttSupported: true,
    serverWhisperConfigured: config.openai.isConfigured,
    serverTtsConfigured: config.openai.isConfigured,
    languages: [
      { code: 'en-IN', short: 'en', label: 'English (India)' },
      { code: 'hi-IN', short: 'hi', label: 'Hindi (हिन्दी)' },
      { code: 'ta-IN', short: 'ta', label: 'Tamil (தமிழ்)' },
    ],
    voices: ['alloy', 'echo', 'nova', 'onyx'],
  });
});

voiceRouter.post(
  '/transcribe',
  requireAuth,
  audioUpload.single('audio'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Audio file is required', code: 'VALIDATION_ERROR' });
      return;
    }

    const language = typeof req.body.language === 'string' ? req.body.language : 'en';
    if (!config.openai.isConfigured) {
      fs.unlink(req.file.path, () => undefined);
      res.json({
        transcript: '',
        mode: 'browser-fallback',
        configured: false,
        message: 'OpenAI Whisper is not configured on server. Use browser Web Speech API or typed input.',
      });
      return;
    }

    const ai = new OpenAI({ apiKey: config.openai.apiKey });
    try {
      const result = await ai.audio.transcriptions.create({
        file: fs.createReadStream(req.file.path),
        model: config.openai.transcriptionModel,
        language: language.slice(0, 2),
      });
      res.json({ transcript: result.text, mode: 'openai-whisper', configured: true });
    } finally {
      fs.unlink(req.file.path, () => undefined);
    }
  }),
);

voiceRouter.post(
  '/speak',
  requireAuth,
  validateBody(speakSchema),
  asyncHandler(async (req, res) => {
    if (!config.openai.isConfigured) {
      res.status(501).json({
        error: 'Server TTS requires OPENAI_API_KEY; use browser SpeechSynthesis instead.',
        code: 'TTS_NOT_CONFIGURED',
      });
      return;
    }

    const { text, voice } = req.body as z.infer<typeof speakSchema>;
    const ai = new OpenAI({ apiKey: config.openai.apiKey });
    const mp3 = await ai.audio.speech.create({
      model: config.openai.ttsModel,
      voice,
      input: text,
    });
    const buffer = Buffer.from(await mp3.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.send(buffer);
  }),
);
