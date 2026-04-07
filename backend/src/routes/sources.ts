import express, { Request, Response } from 'express';
import sourcesData from '../../../data/sources.json';

const router = express.Router();

// Get all sources (new format)
router.get('/', (req: Request, res: Response) => {
  res.json(sourcesData);
});

// Get articles
router.get('/articles', (req: Request, res: Response) => {
  res.json((sourcesData as any).articles || []);
});

// Get images
router.get('/images', (req: Request, res: Response) => {
  res.json((sourcesData as any).images || []);
});

// Get videos
router.get('/videos', (req: Request, res: Response) => {
  res.json((sourcesData as any).videos || []);
});

// Get source by id
router.get('/:type/:id', (req: Request, res: Response) => {
  const { type, id } = req.params;
  const sourceId = parseInt(id);

  let sourceList: any[] = [];
  switch (type) {
    case 'articles':
    case 'article':
      sourceList = (sourcesData as any).articles || [];
      break;
    case 'images':
    case 'image':
      sourceList = (sourcesData as any).images || [];
      break;
    case 'videos':
    case 'video':
      sourceList = (sourcesData as any).videos || [];
      break;
    default:
      return res.status(400).json({ error: 'Invalid source type' });
  }

  const source = sourceList.find(s => s.id === sourceId);

  if (!source) {
    return res.status(404).json({ error: 'Source not found' });
  }

  res.json(source);
});

export default router;