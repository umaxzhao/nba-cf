import express, { Request, Response } from 'express';
import { getArticles, getImages, getVideos, getAllData, getGameData, getPlayerData, getTeamData } from '../services/database';
import { getArticleById } from '../services/newsfeed-api';
import { searchWeb } from '../services/web-search';

const router = express.Router();

// Get all sources (new format with categorized data)
router.get('/', async (req: Request, res: Response) => {
  try {
    const [articles, images, videos, dataCategories] = await Promise.all([
      getArticles(20),
      getImages(20),
      getVideos(20),
      getAllData(20),
    ]);

    res.json({
      articles,
      images,
      videos,
      data: dataCategories // { games, players, teams }
    });
  } catch (error) {
    console.error('Error fetching sources:', error);
    res.status(500).json({ error: 'Failed to fetch sources' });
  }
});

router.get('/articles/:id', async (req: Request, res: Response) => {
  try {
    const article = await getArticleById(req.params.id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    res.json({
      id: article.id,
      type: 'article',
      platform: article.source || 'NBA',
      title: article.caption || '无标题',
      content: article.content || '',
      author: article.author_text || '',
      time: article.time,
      status: article.status || 'published',
      imageUrl: article.imageUrl || undefined,
    });
  } catch (error) {
    console.error('Error fetching article detail:', error);
    res.status(500).json({ error: 'Failed to fetch article detail' });
  }
});

// Get data by category
router.get('/data/:category', async (req: Request, res: Response) => {
  try {
    const { category } = req.params;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;

    let data;
    switch (category) {
      case 'games':
        data = await getGameData(limit, offset);
        break;
      case 'players':
        data = await getPlayerData(limit, offset);
        break;
      case 'teams':
        data = await getTeamData(limit, offset);
        break;
      default:
        res.status(400).json({ error: 'Invalid category. Use games, players, or teams.' });
        return;
    }

    res.json(data);
  } catch (error) {
    console.error('Error fetching data:', error);
    res.status(500).json({ error: 'Failed to fetch data' });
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

// Web search
router.get('/web-search', async (req: Request, res: Response) => {
  try {
    const query = req.query.query as string;
    if (!query) {
      return res.status(400).json({ error: 'Missing query parameter' });
    }

    const limit = parseInt(req.query.limit as string) || 10;
    const results = await searchWeb(query, limit);
    res.json(results);
  } catch (error) {
    console.error('Error performing web search:', error);
    res.status(500).json({ error: 'Failed to perform web search' });
  }
});

export default router;
