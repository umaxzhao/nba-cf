import express, { Request, Response } from 'express';
import { chatWithAI, chatWithAIStream } from '../services/ai-engine';

interface ChatRequest {
  message: string;
  sourceIds?: number[];
  style?: 'default' | 'hupu' | 'espn';
}

const router = express.Router();

// Non-streaming chat
router.post('/', async (req: Request, res: Response) => {
  try {
    const { message, sourceIds, style } = req.body as ChatRequest;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const response = await chatWithAI(message, sourceIds || [], style || 'default');
    res.json({ response });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Failed to process chat message' });
  }
});

// Streaming chat (SSE)
router.post('/stream', async (req: Request, res: Response) => {
  try {
    const { message, sourceIds, style } = req.body as ChatRequest;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    await chatWithAIStream(message, sourceIds || [], style || 'default', (chunk) => {
      res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
    });

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('Stream chat error:', error);
    res.status(500).json({ error: 'Failed to process streaming chat' });
  }
});

export default router;