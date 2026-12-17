import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const envPath = path.resolve(process.cwd(), '.env');
dotenv.config({ path: envPath, override: false });

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'equipsense-local-dev-secret-change-in-production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: parseInt(process.env.MYSQL_PORT || '3306', 10),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'equipsense',
  },
  openai: {
    apiKey: (process.env.OPENAI_API_KEY || '').trim(),
    textModel: process.env.OPENAI_TEXT_MODEL || 'gpt-4o',
    embedModel: process.env.OPENAI_EMBED_MODEL || process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
    transcriptionModel: process.env.OPENAI_TRANSCRIPTION_MODEL || 'whisper-1',
    ttsModel: process.env.OPENAI_TTS_MODEL || 'tts-1',
    isConfigured: Boolean((process.env.OPENAI_API_KEY || '').trim()),
  },
};
