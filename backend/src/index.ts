import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import chatRouter from './routes/chat';
import sourcesRouter from './routes/sources';
import generateRouter from './routes/generate';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/chat', chatRouter);
app.use('/api/sources', sourcesRouter);
app.use('/api/generate', generateRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'NBA Bot Backend is running' });
});

app.listen(PORT, () => {
  console.log(`NBA Bot Backend running on http://localhost:${PORT}`);
});