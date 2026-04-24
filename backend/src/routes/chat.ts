import express, { Request, Response } from 'express';
import { chatWithAI, chatWithAIStream, chatWithAIAndCards } from '../services/ai-engine';

interface ChatRequest {
  message: string;
  sourceIds?: string[];
  style?: 'default' | 'hupu' | 'espn' | 'viral' | 'media';
  agent?: 'analyst' | 'hupu' | 'creative' | 'media';
  showName?: string;
  hostAName?: string;
  hostBName?: string;
}

const router = express.Router();

// Non-streaming chat
router.post('/', async (req: Request, res: Response) => {
  try {
    const { message, sourceIds, style, agent, showName, hostAName, hostBName } = req.body as ChatRequest;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const resolvedStyle = agent || style || 'default';
    const response = await chatWithAI(message, sourceIds || [], resolvedStyle, { showName, hostAName, hostBName });
    res.json({ response });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Failed to process chat message' });
  }
});

// Streaming chat (SSE)
router.post('/stream', async (req: Request, res: Response) => {
  try {
    const { message, sourceIds, style, agent, showName, hostAName, hostBName } = req.body as ChatRequest;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const resolvedStyle = agent || style || 'default';
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    await chatWithAIStream(message, sourceIds || [], resolvedStyle, (chunk) => {
      res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
    }, { showName, hostAName, hostBName });

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('Stream chat error:', error);
    res.status(500).json({ error: 'Failed to process streaming chat' });
  }
});

// Streaming chat with card support (SSE)
router.post('/stream-cards', async (req: Request, res: Response) => {
  try {
    const { message, sourceIds, style, agent, showName, hostAName, hostBName } = req.body as ChatRequest;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const resolvedStyle = agent || style || 'default';
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    await chatWithAIAndCards(message, sourceIds || [], resolvedStyle, (data) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    }, { showName, hostAName, hostBName });

    res.write('data: {"done":true}\n\n');
    res.end();
  } catch (error) {
    console.error('Stream cards chat error:', error);
    res.status(500).json({ error: 'Failed to process streaming chat with cards' });
  }
});

export default router;
