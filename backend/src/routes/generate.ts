import express, { Request, Response } from 'express';
import { generateArticle } from '../services/article-gen';

interface GenerateRequest {
  sourceIds: string[]; // 改为 string[] 类型
  style: 'default' | 'hupu' | 'espn' | 'viral';
  title?: string;
}

const router = express.Router();

// Generate article
router.post('/article', async (req: Request, res: Response) => {
  try {
    const { sourceIds, style, title } = req.body as GenerateRequest;

    if (!sourceIds || sourceIds.length === 0) {
      return res.status(400).json({ error: 'Source IDs are required' });
    }

    const article = await generateArticle(sourceIds, style || 'default', title);
    res.json(article);
  } catch (error) {
    console.error('Article generation error:', error);
    res.status(500).json({ error: 'Failed to generate article' });
  }
});

export default router;