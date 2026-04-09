import express, { Request, Response } from 'express';
import { generatePoster, platformPresets } from '../services/poster-gen';

interface PosterRequest {
  platform: 'xiaohongshu' | 'x' | 'douyin' | 'weibo';
  title: string;
  content: string;
  highlights?: string[];
}

const router = express.Router();

// Generate poster
router.post('/', async (req: Request, res: Response) => {
  try {
    const { platform, title, content, highlights } = req.body as PosterRequest;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const preset = platformPresets[platform || 'xiaohongshu'];
    const { dataUrl, base64 } = await generatePoster({
      platform: platform || 'xiaohongshu',
      title,
      content,
      highlights,
      backgroundColor: preset.backgroundColor,
      accentColor: preset.accentColor,
    });

    res.json({
      poster: dataUrl,
      base64,
      platform,
      size: `${platform === 'xiaohongshu' ? '1080x1440' : platform === 'x' ? '1200x675' : platform === 'douyin' ? '1080x1920' : '1080x1080'}`,
    });
  } catch (error) {
    console.error('Poster generation error:', error);
    res.status(500).json({ error: 'Failed to generate poster' });
  }
});

export default router;
