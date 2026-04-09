import express, { Request, Response } from 'express';
import { prisma } from '../services/database';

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

export default router;
