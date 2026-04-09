import express, { Request, Response } from 'express';
import { generateSeoTitles, generateAllPlatformTitles } from '../services/seo-titles';
import type { Platform } from '../services/seo-titles';

const router = express.Router();

// Generate SEO titles for a specific platform
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { title, content, platform } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'title is required' });
    }

    const result = await generateSeoTitles(
      title,
      content || '',
      (platform as Platform) || 'xiaohongshu'
    );

    res.json(result);
  } catch (error) {
    console.error('SEO titles error:', error);
    res.status(500).json({ error: 'Failed to generate SEO titles' });
  }
});

// Generate titles for all platforms
router.post('/generate-all', async (req: Request, res: Response) => {
  try {
    const { title, content } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'title is required' });
    }

    const results = await generateAllPlatformTitles(title, content || '');

    res.json({ results });
  } catch (error) {
    console.error('SEO titles all platforms error:', error);
    res.status(500).json({ error: 'Failed to generate SEO titles' });
  }
});

export default router;
