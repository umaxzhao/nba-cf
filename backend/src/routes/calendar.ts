import express, { Request, Response } from 'express';
import { getCalendar, getContentGaps, suggestContent } from '../services/content_calendar';

const router = express.Router();

// Get calendar for a month
router.get('/', async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const year = parseInt(req.query.year as string) || now.getFullYear();
    const month = parseInt(req.query.month as string) || now.getMonth() + 1;

    const calendar = await getCalendar(year, month);
    res.json(calendar);
  } catch (error) {
    console.error('Calendar error:', error);
    res.status(500).json({ error: 'Failed to get calendar' });
  }
});

// Get content gaps
router.get('/gaps', async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const year = parseInt(req.query.year as string) || now.getFullYear();
    const month = parseInt(req.query.month as string) || now.getMonth() + 1;

    const calendar = await getCalendar(year, month);
    const gaps = getContentGaps(calendar);
    res.json({ gaps, count: gaps.length });
  } catch (error) {
    console.error('Calendar gaps error:', error);
    res.status(500).json({ error: 'Failed to get content gaps' });
  }
});

// Get content suggestions
router.get('/suggestions', async (req: Request, res: Response) => {
  try {
    const now = new Date();
    const year = parseInt(req.query.year as string) || now.getFullYear();
    const month = parseInt(req.query.month as string) || now.getMonth() + 1;

    const calendar = await getCalendar(year, month);
    const suggestions = suggestContent(calendar);
    res.json({ suggestions, count: suggestions.length });
  } catch (error) {
    console.error('Calendar suggestions error:', error);
    res.status(500).json({ error: 'Failed to get content suggestions' });
  }
});

export default router;
