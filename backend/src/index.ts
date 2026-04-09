import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { join } from 'path';

import chatRouter from './routes/chat';
import chatSessionsRouter from './routes/chat-sessions';
import sourcesRouter from './routes/sources';
import generateRouter from './routes/generate';
import autopilotRouter from './routes/autopilot';
import posterRouter from './routes/poster';
import workflowRouter from './routes/workflow';
import seoTitlesRouter from './routes/seo-titles';
import agentsRouter from './routes/agents';
import ttsRouter from './routes/tts';
import videoRouter from './routes/video';
import highlightsRouter from './routes/highlights';
import calendarRouter from './routes/calendar';
import insightsRouter from './routes/insights';
import gamedayRouter from './routes/gameday';
import { prisma } from './services/database';
import { startAgentDaemon } from './services/agent-daemon';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5021;

// Middleware
app.use(cors());
app.use(express.json());

// Static files (generated audio/video)
app.use('/storage', express.static(join(__dirname, '..', '..', 'storage')));

// Routes
app.use('/api/chat', chatRouter);
app.use('/api/chat-sessions', chatSessionsRouter);
app.use('/api/sources', sourcesRouter);
app.use('/api/generate', generateRouter);
app.use('/api/autopilot', autopilotRouter);
app.use('/api/poster', posterRouter);
app.use('/api/workflows', workflowRouter);
app.use('/api/seo-titles', seoTitlesRouter);
app.use('/api/agents', agentsRouter);
app.use('/api/tts', ttsRouter);
app.use('/api/video', videoRouter);
app.use('/api/highlights', highlightsRouter);
app.use('/api/calendar', calendarRouter);
app.use('/api/insights', insightsRouter);
app.use('/api/gameday', gamedayRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'NBA Bot Backend is running' });
});

const server = app.listen(PORT, () => {
  console.log(`NBA Bot Backend running on http://localhost:${PORT}`);
  // Start autonomous agent daemon
  startAgentDaemon();
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});