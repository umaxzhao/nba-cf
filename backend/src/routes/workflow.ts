import express, { Request, Response } from 'express';
import { prisma } from '../services/database';
import { generateArticle, generatePodcastScript } from '../services/article-gen';
import { generatePodcastDoubao } from '../services/tts-doubao';

const router = express.Router();

// List all workflows (latest first)
router.get('/', async (req: Request, res: Response) => {
  try {
    const workflows = await prisma.$queryRaw`
      SELECT id, name, nodes, edges, created_at, updated_at
      FROM workflows
      ORDER BY updated_at DESC
      LIMIT 20
    `;
    res.json({ workflows });
  } catch (error) {
    console.error('Get workflows error:', error);
    res.status(500).json({ error: 'Failed to get workflows' });
  }
});

// Save a new workflow
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, nodes, edges } = req.body;

    if (!nodes || !edges) {
      return res.status(400).json({ error: 'nodes and edges are required' });
    }

    const id = `wf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO workflows (id, name, nodes, edges, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())`,
      id,
      name || '未命名工作流',
      JSON.stringify(nodes),
      JSON.stringify(edges)
    );

    res.json({ id, name, nodes, edges });
  } catch (error) {
    console.error('Save workflow error:', error);
    res.status(500).json({ error: 'Failed to save workflow' });
  }
});

// Load a specific workflow
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const workflows = await prisma.$queryRaw`
      SELECT id, name, nodes, edges, created_at, updated_at
      FROM workflows
      WHERE id = ${req.params.id}
    `;
    const wf = (workflows as any[])[0];
    if (!wf) {
      return res.status(404).json({ error: 'Workflow not found' });
    }
    res.json(wf);
  } catch (error) {
    console.error('Get workflow error:', error);
    res.status(500).json({ error: 'Failed to get workflow' });
  }
});

// Update a workflow
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { nodes, edges, name } = req.body;

    await prisma.$executeRawUnsafe(
      `UPDATE workflows SET nodes = $1, edges = $2, name = COALESCE($3, name), updated_at = NOW() WHERE id = $4`,
      JSON.stringify(nodes),
      JSON.stringify(edges),
      name || null,
      req.params.id
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Update workflow error:', error);
    res.status(500).json({ error: 'Failed to update workflow' });
  }
});

// Delete a workflow
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    await prisma.$executeRaw`DELETE FROM workflows WHERE id = ${req.params.id}`;
    res.json({ success: true });
  } catch (error) {
    console.error('Delete workflow error:', error);
    res.status(500).json({ error: 'Failed to delete workflow' });
  }
});

// ── Workflow Execution ──

// Execute a single node step
router.post('/execute', async (req: Request, res: Response) => {
  try {
    const { step, sourceIds, articleConfig, podcastConfig, articleContent } = req.body;

    if (!step) {
      return res.status(400).json({ error: 'step is required' });
    }

    if (step === 'article') {
      if (!sourceIds || sourceIds.length === 0) {
        return res.status(400).json({ error: 'sourceIds are required for article step' });
      }

      const article = await generateArticle(
        sourceIds,
        articleConfig?.style || 'default'
      );
      return res.json(article);
    }

    if (step === 'podcast') {
      if (!articleContent) {
        return res.status(400).json({ error: 'articleContent is required for podcast step' });
      }

      // Step 1: Generate podcast script from article content
      const script = await generatePodcastScript(articleContent, {
        format: podcastConfig?.format,
        language: podcastConfig?.language,
        duration: podcastConfig?.duration,
        instructions: podcastConfig?.instructions,
        showName: podcastConfig?.showName,
        hostAName: podcastConfig?.hostAName,
        hostBName: podcastConfig?.hostBName,
      });

      // Step 2: Synthesize audio with Doubao TTS
      const speakerInfo = podcastConfig?.speakers === 2
        ? { speakers: [podcastConfig.maleVoice, podcastConfig.femaleVoice] }
        : undefined;

      const ttsResult = await generatePodcastDoubao(script, {
        speakerInfo,
        format: 'mp3',
      });

      return res.json({
        script,
        audioUrl: ttsResult.audioUrl,
        duration: ttsResult.duration,
      });
    }

    return res.status(400).json({ error: `Invalid step: ${step}` });
  } catch (error) {
    console.error('Workflow execute error:', error);
    res.status(500).json({ error: 'Failed to execute workflow step' });
  }
});

import { executeWorkflow, getWorkflowRuns, getRunDetail } from '../services/workflow-engine';
import { getWorkflowTemplates, createWorkflowFromTemplate } from '../services/workflow-templates';

// ── Workflow Execution (Full DAG run) ──

// Trigger a full workflow execution
router.post('/:id/run', async (req: Request, res: Response) => {
  try {
    const { onError, trigger } = req.body;
    const runId = await executeWorkflow(req.params.id, { onError, trigger });
    res.json({ runId, status: 'running' });
  } catch (error: any) {
    console.error('Workflow run error:', error);
    res.status(500).json({ error: error.message || 'Workflow execution failed' });
  }
});

// Get execution history for a workflow
router.get('/:id/runs', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const runs = await getWorkflowRuns(req.params.id, limit);
    res.json({ runs });
  } catch (error) {
    console.error('Get workflow runs error:', error);
    res.status(500).json({ error: 'Failed to get workflow runs' });
  }
});

// Get detail of a single run
router.get('/:id/runs/:runId', async (req: Request, res: Response) => {
  try {
    const detail = await getRunDetail(req.params.runId);
    if (!detail) return res.status(404).json({ error: 'Run not found' });
    res.json(detail);
  } catch (error) {
    console.error('Get run detail error:', error);
    res.status(500).json({ error: 'Failed to get run detail' });
  }
});

// ── Workflow Templates ──

// List available templates
router.get('/templates', async (req: Request, res: Response) => {
  try {
    const templates = getWorkflowTemplates();
    res.json({ templates });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get templates' });
  }
});

// Create a workflow from a template
router.post('/templates/:templateId', async (req: Request, res: Response) => {
  try {
    const result = await createWorkflowFromTemplate(req.params.templateId);
    res.json(result);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Failed to create workflow from template' });
  }
});

export default router;
