import { prisma } from './database';
import { executeNodeStep } from './workflow-nodes';

export interface WFNode {
  id: string;
  type: string;
  data: Record<string, any>;
  position?: { x: number; y: number };
}

export interface WFEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

interface ExecutionContext {
  runId: string;
  workflowId: string;
  nodes: WFNode[];
  edges: WFEdge[];
  nodeResults: Map<string, any>;
  onError: 'stop' | 'continue';
}

// Topological sort: returns layers of nodes that can execute in parallel
function topologicalSort(nodes: WFNode[], edges: WFEdge[]): WFNode[][] {
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of edges) {
    if (!inDegree.has(e.source) || !inDegree.has(e.target)) continue;
    adj.get(e.source)!.push(e.target);
    inDegree.set(e.target, inDegree.get(e.target)! + 1);
  }

  const layers: WFNode[][] = [];
  let current = nodes.filter(n => inDegree.get(n.id) === 0);

  while (current.length > 0) {
    layers.push(current);
    const next: WFNode[] = [];
    for (const node of current) {
      for (const child of adj.get(node.id) || []) {
        const d = inDegree.get(child)! - 1;
        inDegree.set(child, d);
        if (d === 0) next.push(nodeMap.get(child)!);
      }
    }
    current = next;
  }

  return layers;
}

function gatherInputs(node: WFNode, ctx: ExecutionContext): any {
  const incoming = ctx.edges.filter(e => e.target === node.id);
  const inputs: Record<string, any> = {};

  for (const edge of incoming) {
    const upstream = ctx.nodeResults.get(edge.source);
    if (upstream) inputs[edge.source] = upstream;
  }

  // Merge all upstream outputs into a single input object
  const merged: any = {};
  for (const [sourceId, data] of Object.entries(inputs)) {
    if (data && typeof data === 'object') {
      Object.assign(merged, data);
    }
  }

  // Also include node's own config
  return { ...merged, _config: node.data.config || {}, _nodeId: node.id };
}

function resolveExpressions(obj: any, ctx: ExecutionContext): any {
  if (typeof obj === 'string') {
    return obj.replace(/\{\{\s*\$node\["([^"]+)"\]\.output\.(\w+)\s*\}\}/g, (_, nodeId, field) => {
      const result = ctx.nodeResults.get(nodeId);
      return result?.[field] ?? '';
    });
  }
  if (Array.isArray(obj)) return obj.map(v => resolveExpressions(v, ctx));
  if (obj && typeof obj === 'object') {
    const resolved: any = {};
    for (const [k, v] of Object.entries(obj)) resolved[k] = resolveExpressions(v, ctx);
    return resolved;
  }
  return obj;
}

async function logNodeExecution(ctx: ExecutionContext, nodeId: string, nodeType: string, status: string, inputData?: any, outputData?: any, error?: string) {
  const id = `ne-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await prisma.nodeExecution.create({
    data: {
      id,
      runId: ctx.runId,
      nodeId,
      nodeType,
      status,
      inputData: inputData ? (inputData as object) : undefined,
      outputData: outputData ? (outputData as object) : undefined,
      error,
    },
  });
}

async function runNode(ctx: ExecutionContext, node: WFNode): Promise<any> {
  const inputData = gatherInputs(node, ctx);
  const resolvedConfig = resolveExpressions({ ...node.data.config, ...inputData }, ctx);

  await logNodeExecution(ctx, node.id, node.type, 'running', inputData);

  try {
    const result = await executeNodeStep(node.type, resolvedConfig, inputData);
    ctx.nodeResults.set(node.id, result);
    await logNodeExecution(ctx, node.id, node.type, 'completed', inputData, result);
    return result;
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
    await logNodeExecution(ctx, node.id, node.type, 'failed', inputData, undefined, errorMsg);
    throw err;
  }
}

export async function executeWorkflow(workflowId: string, options?: { onError?: 'stop' | 'continue'; trigger?: string }): Promise<string> {
  const workflow = await prisma.workflow.findUnique({ where: { id: workflowId } });
  if (!workflow) throw new Error('Workflow not found');

  const nodes: WFNode[] = (workflow.nodes as any) || [];
  const edges: WFEdge[] = (workflow.edges as any) || [];

  const runId = `wr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await prisma.workflowRun.create({
    data: {
      id: runId,
      workflowId,
      status: 'running',
      trigger: options?.trigger || 'manual',
    },
  });

  const ctx: ExecutionContext = {
    runId,
    workflowId,
    nodes,
    edges,
    nodeResults: new Map(),
    onError: options?.onError || 'stop',
  };

  const layers = topologicalSort(nodes, edges);
  let failed = false;

  for (const layer of layers) {
    if (failed) break;

    const results = await Promise.allSettled(
      layer.map(node => {
        // Skip trigger nodes — they are entry points, not executed
        if (node.type === 'manual_trigger' || node.type === 'schedule_trigger' || node.type === 'new_content_trigger') {
          ctx.nodeResults.set(node.id, { triggered: true, timestamp: new Date().toISOString() });
          return Promise.resolve({ triggered: true });
        }
        return runNode(ctx, node);
      })
    );

    for (const r of results) {
      if (r.status === 'rejected' && ctx.onError === 'stop') {
        failed = true;
        break;
      }
    }
  }

  const finalStatus = failed ? 'failed' : 'completed';
  await prisma.workflowRun.update({
    where: { id: runId },
    data: { status: finalStatus, completedAt: new Date() },
  });

  return runId;
}

export async function getWorkflowRuns(workflowId: string, limit = 20) {
  return prisma.workflowRun.findMany({
    where: { workflowId },
    orderBy: { startedAt: 'desc' },
    take: limit,
  });
}

export async function getRunDetail(runId: string) {
  const run = await prisma.workflowRun.findUnique({ where: { id: runId } });
  if (!run) return null;

  const nodeExecutions = await prisma.nodeExecution.findMany({
    where: { runId },
    orderBy: { startedAt: 'asc' },
  });

  return { run, nodeExecutions };
}
