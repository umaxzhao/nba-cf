import express, { Request, Response } from 'express';
import { agentPositions, subscribeSSE, isDaemonRunning, startAgentDaemon, stopAgentDaemon } from '../services/agent-daemon';
import { getSoulConfig, updateSoulConfig } from '../services/agent-memory';
import { prisma } from '../services/database';

const router = express.Router();

// Get all agent positions + states
router.get('/states', (req: Request, res: Response) => {
  res.json({ agents: agentPositions, daemonRunning: isDaemonRunning() });
});

// Get recent agent activities
router.get('/activities', async (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 20;
  const activities = await prisma.agentActivity.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  res.json({ activities });
});

// Get agent soul config
router.get('/memory/:agentType', async (req: Request, res: Response) => {
  const soul = await getSoulConfig(req.params.agentType);
  res.json({ soul });
});

// Update agent soul config
router.put('/memory/:agentType', async (req: Request, res: Response) => {
  const soul = await updateSoulConfig(req.params.agentType, req.body);
  res.json({ soul });
});

// Publish a completed topic
router.post('/publish/:topicId', async (req: Request, res: Response) => {
  const topic = await prisma.topic.findUnique({ where: { id: req.params.topicId } });
  if (!topic) {
    return res.status(404).json({ error: 'Topic not found' });
  }
  if (topic.status !== 'completed') {
    return res.status(400).json({ error: 'Topic not completed yet' });
  }

  const updated = await prisma.topic.update({
    where: { id: req.params.topicId },
    data: { publishedAt: new Date() },
  });

  await prisma.agentActivity.create({
    data: {
      agentType: 'system',
      action: 'publish',
      taskId: req.params.topicId,
      status: 'success',
      details: { title: topic.title } as object,
    },
  });

  res.json({ success: true, topic: updated });
});

// Toggle daemon on/off
router.post('/daemon/toggle', (req: Request, res: Response) => {
  if (isDaemonRunning()) {
    stopAgentDaemon();
  } else {
    startAgentDaemon();
  }
  res.json({ daemonRunning: isDaemonRunning() });
});

// SSE endpoint
router.get('/stream', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Send initial state
  res.write(`data: ${JSON.stringify({ type: 'init', agents: agentPositions, daemonRunning: isDaemonRunning() })}\n\n`);

  const unsubscribe = subscribeSSE((data) => {
    res.write(data);
  });

  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 30000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

export default router;
