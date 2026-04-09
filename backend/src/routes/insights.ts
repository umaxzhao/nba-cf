import express, { Request, Response } from 'express';
import { discoverInsights, generateInsightReport, Insight } from '../services/insight_engine';

const router = express.Router();

// Discover all insights
router.get('/', async (_req: Request, res: Response) => {
  try {
    const insights = await discoverInsights();
    res.json({ insights, count: insights.length });
  } catch (error) {
    console.error('Insight discovery error:', error);
    res.status(500).json({ error: 'Failed to discover insights' });
  }
});

// Get high-priority insights only
router.get('/priority', async (_req: Request, res: Response) => {
  try {
    const insights = await discoverInsights();
    const priority = insights.filter(i => i.severity === 'high');
    res.json({ insights: priority, count: priority.length });
  } catch (error) {
    console.error('Priority insight error:', error);
    res.status(500).json({ error: 'Failed to get priority insights' });
  }
});

// Get insight report
router.get('/report', async (_req: Request, res: Response) => {
  try {
    const insights = await discoverInsights();
    const report = generateInsightReport(insights);
    res.json({ report, insightCount: insights.length });
  } catch (error) {
    console.error('Insight report error:', error);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// Auto-generate content from insight
router.post('/generate-content', async (req: Request, res: Response) => {
  try {
    const { insightId } = req.body;

    if (!insightId) {
      return res.status(400).json({ error: 'insightId is required' });
    }

    const insights = await discoverInsights();
    const insight = insights.find(i => i.id === insightId);

    if (!insight) {
      return res.status(404).json({ error: 'Insight not found' });
    }

    res.json({
      insight,
      suggestedTitle: insight.titleCn,
      suggestedContent: insight.suggestedContent,
    });
  } catch (error) {
    console.error('Generate content error:', error);
    res.status(500).json({ error: 'Failed to generate content from insight' });
  }
});

export default router;
