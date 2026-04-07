import express, { Request, Response } from 'express';
import { getArticles, getImages, getVideos, getData } from '../services/database';

const router = express.Router();

// Get all sources (new format)
router.get('/', async (req: Request, res: Response) => {
  try {
    const [articles, images, videos, data] = await Promise.all([
      getArticles(20),
      getImages(20),
      getVideos(20),
      getData(20),
    ]);

    res.json({ articles, images, videos, data });
  } catch (error) {
    console.error('Error fetching sources:', error);
    res.status(500).json({ error: 'Failed to fetch sources' });
  }
});

// Get articles
router.get('/articles', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const articles = await getArticles(limit, offset);
    res.json(articles);
  } catch (error) {
    console.error('Error fetching articles:', error);
    res.status(500).json({ error: 'Failed to fetch articles' });
  }
});

// Get images
router.get('/images', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const images = await getImages(limit, offset);
    res.json(images);
  } catch (error) {
    console.error('Error fetching images:', error);
    res.status(500).json({ error: 'Failed to fetch images' });
  }
});

// Get videos
router.get('/videos', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const videos = await getVideos(limit, offset);
    res.json(videos);
  } catch (error) {
    console.error('Error fetching videos:', error);
    res.status(500).json({ error: 'Failed to fetch videos' });
  }
});

// Get data
router.get('/data', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;
    const data = await getData(limit, offset);
    res.json(data);
  } catch (error) {
    console.error('Error fetching data:', error);
    res.status(500).json({ error: 'Failed to fetch data' });
  }
});

// Get source by id - placeholder for now
router.get('/:type/:id', (req: Request, res: Response) => {
  const { type, id } = req.params;
  res.json({ message: `Source ${type}/${id} - coming soon` });
});

export default router;