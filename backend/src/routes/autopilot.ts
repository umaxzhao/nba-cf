import express, { Request, Response } from 'express';
import { discoverTopics, getTopics, queueTopic, processTopic, processAllPending } from '../services/autopilot';

const router = express.Router();

// Discover topics and save them to DB
router.get('/discover', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 5;
    const candidates = await discoverTopics(limit);
    
    // Save each discovered topic to the database
    const topics = [];
    for (const cand of candidates) {
      const saved = await queueTopic({
        title: cand.title,
        description: cand.description,
        sourceIds: cand.sourceIds,
        agent: cand.agent as any,
        outputType: cand.outputType as any,
      });
      topics.push(saved);
    }
    
    res.json({ topics });
  } catch (error) {
    console.error('Topic discovery error:', error);
    res.status(500).json({ error: 'Failed to discover topics' });
  }
});

// Get all topics
router.get('/', async (req: Request, res: Response) => {
  try {
    const topics = await getTopics();
    res.json({ topics });
  } catch (error) {
    console.error('Get topics error:', error);
    res.status(500).json({ error: 'Failed to get topics' });
  }
});

// Queue a new topic
router.post('/queue', async (req: Request, res: Response) => {
  try {
    const { title, description, sourceIds, agent, outputType } = req.body;

    if (!sourceIds || sourceIds.length === 0) {
      return res.status(400).json({ error: 'sourceIds are required' });
    }

    const topic = await queueTopic({
      title: title || '自动选题',
      description: description || '',
      sourceIds,
      agent: agent || 'analyst',
      outputType: outputType || 'article',
    });

    res.json({ topic });
  } catch (error) {
    console.error('Topic queue error:', error);
    res.status(500).json({ error: 'Failed to queue topic' });
  }
});

// Process a single topic
router.post('/process/:id', async (req: Request, res: Response) => {
  try {
    const topic = await processTopic(req.params.id);
    if (!topic) {
      return res.status(404).json({ error: 'Topic not found or not pending' });
    }
    res.json({ topic });
  } catch (error) {
    console.error('Topic process error:', error);
    res.status(500).json({ error: 'Failed to process topic' });
  }
});

// Process all pending topics
router.post('/process-all', async (req: Request, res: Response) => {
  try {
    const results = await processAllPending();
    res.json({ processed: results.length, topics: results });
  } catch (error) {
    console.error('Process all error:', error);
    res.status(500).json({ error: 'Failed to process topics' });
  }
});

export default router;
