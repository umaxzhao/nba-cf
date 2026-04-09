import express, { Request, Response } from 'express';
import { getGameDay, generateQuarterSummaries } from '../services/gameday';

const router = express.Router();

// Get today's games
router.get('/', async (req: Request, res: Response) => {
  try {
    const gameday = await getGameDay();
    res.json(gameday);
  } catch (error) {
    console.error('Gameday error:', error);
    res.status(500).json({ error: 'Failed to get gameday data', games: [], hasGamesToday: false, date: new Date().toISOString().split('T')[0] });
  }
});

// Generate quarter summaries for a specific game
router.post('/:gameId/summaries', async (req: Request, res: Response) => {
  try {
    const { gameId } = req.params;
    const summaries = await generateQuarterSummaries(gameId);
    res.json(summaries);
  } catch (error) {
    console.error('Quarter summaries error:', error);
    res.status(500).json({ error: 'Failed to generate quarter summaries' });
  }
});

export default router;
