import express, { Request, Response } from 'express';
import {
  detectHighlights,
  generateHighlightTimeline,
  highlightsToNarration,
  GameStats,
} from '../services/highlight_detector';

const router = express.Router();

// Detect highlights from game data
router.post('/detect', async (req: Request, res: Response) => {
  try {
    const gameData: GameStats = req.body;

    if (!gameData.homeTeam || !gameData.visitorTeam) {
      return res.status(400).json({ error: 'homeTeam and visitorTeam are required' });
    }

    const highlights = detectHighlights(gameData);
    res.json({ highlights, count: highlights.length });
  } catch (error) {
    console.error('Highlight detection error:', error);
    res.status(500).json({ error: 'Failed to detect highlights' });
  }
});

// Generate video timeline from highlights
router.post('/timeline', async (req: Request, res: Response) => {
  try {
    const { gameData, videoDuration, maxHighlights } = req.body;

    if (!gameData?.homeTeam || !videoDuration) {
      return res.status(400).json({ error: 'gameData and videoDuration are required' });
    }

    const highlights = detectHighlights(gameData);
    const timeline = generateHighlightTimeline(highlights, videoDuration, maxHighlights || 5);

    res.json({ timeline, count: timeline.length });
  } catch (error) {
    console.error('Timeline generation error:', error);
    res.status(500).json({ error: 'Failed to generate timeline' });
  }
});

// Generate narration text from highlights
router.post('/narration', async (req: Request, res: Response) => {
  try {
    const gameData: GameStats = req.body;

    if (!gameData.homeTeam || !gameData.visitorTeam) {
      return res.status(400).json({ error: 'homeTeam and visitorTeam are required' });
    }

    const highlights = detectHighlights(gameData);
    const narration = highlightsToNarration(highlights);

    res.json({ narration, highlights: highlights.length });
  } catch (error) {
    console.error('Narration generation error:', error);
    res.status(500).json({ error: 'Failed to generate narration' });
  }
});

export default router;
