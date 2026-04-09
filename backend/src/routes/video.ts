import express, { Request, Response } from 'express';
import {
  generateSimpleVideo,
  concatVideos,
  addScoreOverlay,
  addWatermark,
  addBackgroundMusic,
  VIDEO_PRESETS,
} from '../services/video_worker';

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

// Concatenate clips with transitions
router.post('/concat', async (req: Request, res: Response) => {
  try {
    const { clips, preset, transition, transitionDuration } = req.body;

    if (!clips || !Array.isArray(clips) || clips.length === 0) {
      return res.status(400).json({ error: 'clips array is required' });
    }

    const result = await concatVideos(
      clips,
      preset || 'douyin',
      transition || 'fade',
      transitionDuration ?? 0.5
    );

    res.json(result);
  } catch (error) {
    console.error('Video concat error:', error);
    res.status(500).json({ error: 'Failed to concatenate videos' });
  }
});

// Add score overlay to video
router.post('/overlay/score', async (req: Request, res: Response) => {
  try {
    const { inputPath, homeTeam, homeScore, visitorTeam, visitorScore, quarter, timeLeft } = req.body;

    if (!inputPath) {
      return res.status(400).json({ error: 'inputPath is required' });
    }

    const fullPath = inputPath.startsWith('/') ? inputPath : `../storage/video/${inputPath}`;
    const outputPath = await addScoreOverlay(
      fullPath,
      homeTeam || 'HOME',
      homeScore ?? 0,
      visitorTeam || 'AWAY',
      visitorScore ?? 0,
      quarter || 'Q4',
      timeLeft || '0:00'
    );

    res.json({ outputPath });
  } catch (error) {
    console.error('Score overlay error:', error);
    res.status(500).json({ error: 'Failed to add score overlay' });
  }
});

// Add watermark to video
router.post('/overlay/watermark', async (req: Request, res: Response) => {
  try {
    const { inputPath, text, opacity } = req.body;

    if (!inputPath) {
      return res.status(400).json({ error: 'inputPath is required' });
    }

    const fullPath = inputPath.startsWith('/') ? inputPath : `../storage/video/${inputPath}`;
    const outputPath = await addWatermark(
      fullPath,
      text || 'NBA Content Factory',
      opacity ?? 0.4
    );

    res.json({ outputPath });
  } catch (error) {
    console.error('Watermark error:', error);
    res.status(500).json({ error: 'Failed to add watermark' });
  }
});

// Add background music to video
router.post('/audio/bgm', async (req: Request, res: Response) => {
  try {
    const { videoPath, musicPath, volume, fadeDuration } = req.body;

    if (!videoPath || !musicPath) {
      return res.status(400).json({ error: 'videoPath and musicPath are required' });
    }

    const videoFullPath = videoPath.startsWith('/') ? videoPath : `../storage/video/${videoPath}`;
    const musicFullPath = musicPath.startsWith('/') ? musicPath : `../storage/audio/${musicPath}`;
    const outputPath = await addBackgroundMusic(
      videoFullPath,
      musicFullPath,
      volume ?? 0.15,
      fadeDuration ?? 2
    );

    res.json({ outputPath });
  } catch (error) {
    console.error('BGM error:', error);
    res.status(500).json({ error: 'Failed to add background music' });
  }
});

export default router;
