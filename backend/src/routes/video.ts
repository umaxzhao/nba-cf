import express, { Request, Response } from 'express';
import { generateSimpleVideo, concatVideos, VIDEO_PRESETS } from '../services/video_worker';

const router = express.Router();

// List available video presets
router.get('/presets', (_req: Request, res: Response) => {
  res.json({ presets: VIDEO_PRESETS });
});

// Generate simple video from text
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { title, content, preset, bgColor } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'title is required' });
    }

    const result = await generateSimpleVideo(
      title,
      content || '',
      preset || 'douyin',
      bgColor || '#1a1a2e'
    );

    res.json(result);
  } catch (error) {
    console.error('Video generation error:', error);
    res.status(500).json({ error: 'Failed to generate video' });
  }
});

// Concatenate multiple clips
router.post('/concat', async (req: Request, res: Response) => {
  try {
    const { clips, preset } = req.body;

    if (!clips || !Array.isArray(clips) || clips.length === 0) {
      return res.status(400).json({ error: 'clips array is required' });
    }

    const result = await concatVideos(clips, preset || 'douyin');

    res.json(result);
  } catch (error) {
    console.error('Video concat error:', error);
    res.status(500).json({ error: 'Failed to concatenate videos' });
  }
});

export default router;
