import express, { Request, Response } from 'express';
import {
  createSession,
  getSession,
  listSessions,
  updateSession,
  deleteSession,
} from '../services/chat-sessions';

const router = express.Router();

// List all sessions
router.get('/', async (_req: Request, res: Response) => {
  try {
    const limit = parseInt(_req.query.limit as string) || 20;
    const sessions = await listSessions(limit);
    res.json({ sessions, count: sessions.length });
  } catch (error) {
    console.error('List sessions error:', error);
    res.status(500).json({ error: 'Failed to list sessions' });
  }
});

// Get a single session
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const session = await getSession(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    res.json({ session });
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({ error: 'Failed to get session' });
  }
});

// Create a new session
router.post('/', async (req: Request, res: Response) => {
  try {
    const { title, agent, sourceIds } = req.body;
    const id = await createSession(title, agent || 'analyst', sourceIds || []);
    res.json({ id });
  } catch (error) {
    console.error('Create session error:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// Update session messages
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { messages, sourceIds } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'messages array is required' });
    }
    await updateSession(req.params.id, messages, sourceIds);
    res.json({ ok: true });
  } catch (error) {
    console.error('Update session error:', error);
    res.status(500).json({ error: 'Failed to update session' });
  }
});

// Delete a session
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    await deleteSession(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete session error:', error);
    res.status(500).json({ error: 'Failed to delete session' });
  }
});

export default router;
