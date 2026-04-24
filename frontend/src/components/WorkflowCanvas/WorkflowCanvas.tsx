import React, { useCallback, useState, CSSProperties, useEffect, useRef } from 'react';
import {
  ReactFlow, Node, Edge, Handle, Position, Background, Controls, MiniMap,
  useReactFlow, ReactFlowProvider, addEdge, Connection, MarkerType,
  OnNodesChange, OnEdgesChange, ConnectionMode, applyNodeChanges,
  applyEdgeChanges,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { nodeCategoryMap, NodeCategory } from '../../types/workflow';
import { ArticleSource, ImageSource, VideoSource, GameDataSource, PlayerDataSource, TeamDataSource } from '../../types';
import NodePalette from './NodePalette';
import NodeConfigPanel from './NodeConfigPanel';
import ExecutionHistory from './ExecutionHistory';
import TemplateModal from './TemplateModal';
import ValidationResult, { ValidationIssue } from './ValidationResult';

interface WorkflowCanvasProps {
  onSave?: (nodes: Node[], edges: Edge[]) => void;
  onLoad?: () => Promise<{ nodes: Node[]; edges: Edge[] } | null>;
  podcastSettings: { showName: string; hostAName: string; hostBName: string };
  selectedSourceKeys?: string[];
  sources?: {
    articles: ArticleSource[]; images: ImageSource[]; videos: VideoSource[];
    data: { games: GameDataSource[]; players: PlayerDataSource[]; teams: TeamDataSource[] };
  };
}

// ── Style Constants ──

// n8n-style node: compact card with header bar, left accent, status dot
const NODE_WIDTH = 220;
const NODE_RADIUS = 8;

const nodeBaseStyle: CSSProperties = {
  background: '#1C1C1E', borderRadius: `${NODE_RADIUS}px`,
  minWidth: `${NODE_WIDTH}px`, fontFamily: 'inherit',
  color: '#fff', fontSize: '12px', lineHeight: '1.4',
  border: '1px solid rgba(255,255,255,0.08)',
  boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
  overflow: 'hidden',
};

const handleStyle: CSSProperties = { width: '10px', height: '10px', background: '#6680FF', border: '2px solid #0A0A0A' };
const triggerHandleStyle: CSSProperties = { ...handleStyle, background: '#F59E0B' };
const logicHandleStyle: CSSProperties = { ...handleStyle, background: '#A78BFA' };
const outputHandleStyle: CSSProperties = { ...handleStyle, background: '#EF4444' };

const categoryColors: Record<NodeCategory, string> = {
  trigger: '#F59E0B', action: '#6680FF', logic: '#A78BFA', output: '#EF4444',
};

const nodeLabels: Record<string, string> = {
  manual_trigger: '手动触发', schedule_trigger: '定时触发', new_content_trigger: '新内容触发',
  article_gen: '文案生成', poster_gen: '海报生成', video_gen: '视频生成', podcast_gen: '播客生成',
  web_search: '网络搜索', ai_summarize: 'AI 摘要', data_query: '数据查询',
  seo_titles: 'SEO 标题', highlight_detect: '高光检测',
  condition: '条件分支', switch_node: '多路分支', merge: '合并', delay: '延迟',
  save_to_db: '保存数据库', push_to_studio: '推送 Studio',
};

const nodeIconMap: Record<string, string> = {
  manual_trigger: 'ri-flashlight-line', schedule_trigger: 'ri-timer-line', new_content_trigger: 'ri-rss-line',
  article_gen: 'ri-article-line', poster_gen: 'ri-image-line', video_gen: 'ri-movie-line', podcast_gen: 'ri-mic-line',
  web_search: 'ri-search-line', ai_summarize: 'ri-file-text-line', data_query: 'ri-database-line',
  seo_titles: 'ri-price-tag-3-line', highlight_detect: 'ri-star-line',
  condition: 'ri-git-branch-line', switch_node: 'ri-flow-chart', merge: 'ri-merge-cells', delay: 'ri-timer-2-line',
  save_to_db: 'ri-save-line', push_to_studio: 'ri-send-plane',
  input: 'ri-database-2-line', output: 'ri-save-line',
};

// ── Validation ──

function validateWorkflow(nodes: Node[], edges: Edge[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (nodes.length === 0) {
    issues.push({ type: 'error', message: '工作流为空，请添加节点' });
    return issues;
  }

  // Check for trigger node
  const triggers = nodes.filter(n => nodeCategoryMap[(n.data as any)?.nodeType] === 'trigger');
  if (triggers.length === 0) issues.push({ type: 'error', message: '缺少触发节点，工作流无法启动' });

  // Check for orphan nodes (no connections at all)
  const connectedIds = new Set<string>();
  edges.forEach(e => { connectedIds.add(e.source); connectedIds.add(e.target); });
  nodes.forEach(n => {
    if (!connectedIds.has(n.id)) {
      const label = (n.data as any)?.label || nodeLabels[(n.data as any)?.nodeType] || n.id;
      issues.push({ type: 'warning', message: `节点「${label}」未连接`, nodeId: n.id });
    }
  });

  // Check cycles (simple DFS)
  const adj = new Map<string, string[]>();
  nodes.forEach(n => adj.set(n.id, []));
  edges.forEach(e => { if (adj.has(e.source)) adj.get(e.source)!.push(e.target); });
  const visited = new Set<string>();
  const inStack = new Set<string>();
  function hasCycle(id: string): boolean {
    if (inStack.has(id)) return true;
    if (visited.has(id)) return false;
    visited.add(id);
    inStack.add(id);
    for (const child of adj.get(id) || []) {
      if (hasCycle(child)) return true;
    }
    inStack.delete(id);
    return false;
  }
  for (const n of nodes) {
    if (hasCycle(n.id)) {
      issues.push({ type: 'error', message: '检测到循环依赖，请检查连线方向' });
      break;
    }
  }

  // Check required config
  nodes.forEach(n => {
    const nt = (n.data as any)?.nodeType;
    const cfg = (n.data as any)?.config || {};
    if (nt === 'article_gen' && !cfg.style) issues.push({ type: 'warning', message: '文案节点未选择文章风格', nodeId: n.id });
    if (nt === 'poster_gen' && !cfg.platform) issues.push({ type: 'warning', message: '海报节点未选择平台', nodeId: n.id });
  });

  return issues;
}

// ── Result Preview Components ──

const ResultPreview: React.FC<{ nodeType: string; result: any }> = ({ nodeType, result }) => {
  if (!result) return null;

  switch (nodeType) {
    case 'poster_gen':
      if (result.dataUrl || result.imageUrl) {
        return (
          <div className="mt-1.5 rounded overflow-hidden border border-white/5">
            <img src={result.dataUrl || result.imageUrl} alt="poster" className="w-full h-auto" style={{ maxHeight: '80px', objectFit: 'cover' }} />
          </div>
        );
      }
      break;
    case 'podcast_gen':
      if (result.audioUrl) {
        return <audio src={result.audioUrl} controls className="w-full mt-1.5" style={{ height: '24px' }} />;
      }
      break;
    case 'video_gen':
      if (result.videoUrl) {
        return (
          <div className="mt-1.5 rounded overflow-hidden border border-white/5">
            <video src={result.videoUrl} controls className="w-full" style={{ maxHeight: '80px' }} />
          </div>
        );
      }
      break;
    case 'web_search':
      if (result.results?.length > 0) {
        return (
          <div className="mt-1.5 space-y-0.5 max-h-[80px] overflow-y-auto custom-scrollbar">
            {result.results.slice(0, 3).map((r: any, i: number) => (
              <div key={i} className="text-[8px] text-[#A0A0A0] truncate" title={r.title}>{r.title}</div>
            ))}
          </div>
        );
      }
      break;
    case 'data_query':
      if (result.data?.length > 0) {
        return (
          <div className="mt-1.5 space-y-0.5 max-h-[80px] overflow-y-auto custom-scrollbar">
            {result.data.slice(0, 3).map((item: any, i: number) => (
              <div key={i} className="text-[8px] text-[#A0A0A0] truncate">{item.full_name || item.full_name_cn || item.game_id || JSON.stringify(item)}</div>
            ))}
          </div>
        );
      }
      break;
    case 'seo_titles':
      if (result.titles?.length > 0) {
        return (
          <div className="mt-1.5 space-y-0.5">
            {result.titles.slice(0, 3).map((t: any, i: number) => (
              <div key={i} className="text-[8px] text-[#A0A0A0] truncate">{t}</div>
            ))}
          </div>
        );
      }
      break;
    default:
      if (result.title || result.summary || result.script) {
        return (
          <div className="mt-1.5 text-[9px] text-white/40 line-clamp-2 leading-relaxed">
            {result.title || result.summary?.slice(0, 80) || result.script?.slice(0, 80)}
          </div>
        );
      }
  }
  return null;
};

// ── Node Components (n8n-style) ──

const ActionNode = ({ data }: { data: any }) => {
  const nodeType = data.nodeType as string;
  const category = nodeCategoryMap[nodeType] || 'action';
  const color = categoryColors[category];
  const label = data.label || nodeLabels[nodeType] || nodeType;
  const status = data.status;
  const iconClass = nodeIconMap[nodeType] || 'ri-node-tree';

  const statusColor = status === 'failed' ? '#EF4444'
    : status === 'completed' ? '#10B981'
    : status === 'generating' ? color
    : undefined;

  return (
    <div style={{ ...nodeBaseStyle }}>
      <Handle type="target" id="target" position={Position.Left} style={handleStyle} />
      <Handle type="source" id="source" position={Position.Right} style={handleStyle} />
      {/* n8n-style header: colored left bar + icon + name */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '8px 12px', gap: '8px' }}>
        <div style={{ width: '3px', height: '24px', borderRadius: '2px', background: color, flexShrink: 0 }} />
        <i className={iconClass} style={{ fontSize: '14px', color, flexShrink: 0 }}></i>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '11px', fontWeight: '600', color: '#E5E5E5' }}>{label}</span>
          {statusColor && (
            <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: statusColor, flexShrink: 0,
              ...(status === 'generating' ? { animation: 'pulse 1.5s ease-in-out infinite' } : {}) }} />
          )}
        </div>
      </div>
      {/* Content area */}
      <div style={{ padding: '0 12px 8px 15px' }}>
        {status === 'completed' && data.result && (
          <div style={{ fontSize: '10px', color: '#A0A0A0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {data.result.title || data.result.summary || '已完成'}
          </div>
        )}
        {status === 'generating' && (
          <div style={{ fontSize: '10px', color }}>执行中...</div>
        )}
        {status === 'failed' && (
          <div style={{ fontSize: '10px', color: '#EF4444' }}>{data._error || '生成失败'}</div>
        )}
        {status === 'idle' && (
          <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.25)' }}>等待执行</div>
        )}
      </div>
      {status === 'completed' && data.result && <ResultPreview nodeType={nodeType} result={data.result} />}
    </div>
  );
};

const LogicNode = ({ data }: { data: any }) => {
  const nodeType = data.nodeType as string;
  const color = categoryColors.logic;
  const label = data.label || nodeLabels[nodeType] || nodeType;
  const iconClass = nodeIconMap[nodeType] || 'ri-git-branch-line';

  // Sub-content for different logic types
  let subContent = '';
  if (nodeType === 'condition' && data.config?.condition) subContent = data.config.condition;
  if (nodeType === 'merge') subContent = data.config?.mode === 'wait_any' ? '任一即可' : '等待全部';
  if (nodeType === 'delay') subContent = `${(data.config?.delayMs || 5000) / 1000}s`;
  if (nodeType === 'switch_node' && data.config?.valueField) subContent = `$.${data.config.valueField}`;

  return (
    <div style={{ ...nodeBaseStyle, borderStyle: 'dashed', borderColor: `${color}44` }}>
      <Handle type="target" id="target" position={Position.Left} style={logicHandleStyle} />
      <Handle type="source" id="source" position={Position.Right} style={logicHandleStyle} />
      <div style={{ display: 'flex', alignItems: 'center', padding: '8px 12px', gap: '8px' }}>
        <div style={{ width: '3px', height: '24px', borderRadius: '2px', background: color, flexShrink: 0 }} />
        <i className={iconClass} style={{ fontSize: '14px', color, flexShrink: 0 }}></i>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: '11px', fontWeight: '600', color: '#E5E5E5' }}>{label}</span>
          {subContent && (
            <div className="font-mono text-[9px] text-[#A0A0A0] truncate mt-0.5">{subContent}</div>
          )}
        </div>
      </div>
    </div>
  );
};

const TriggerNode = ({ data }: { data: any }) => {
  const nodeType = data.nodeType as string;
  const color = categoryColors.trigger;
  const label = data.label || nodeLabels[nodeType] || nodeType;
  const iconClass = nodeIconMap[nodeType] || 'ri-flashlight-line';

  let subContent = '';
  if (nodeType === 'schedule_trigger' && data.config?.cron) subContent = data.config.cron;
  if (nodeType === 'schedule_trigger' && !data.config?.cron) subContent = '未设置 cron';

  return (
    <div style={{ ...nodeBaseStyle }}>
      <Handle type="source" id="source" position={Position.Right} style={triggerHandleStyle} />
      <div style={{ display: 'flex', alignItems: 'center', padding: '8px 12px', gap: '8px' }}>
        <div style={{ width: '3px', height: '24px', borderRadius: '2px', background: color, flexShrink: 0 }} />
        <i className={iconClass} style={{ fontSize: '14px', color, flexShrink: 0 }}></i>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: '11px', fontWeight: '600', color: '#E5E5E5' }}>{label}</span>
          {subContent && (
            <div className="font-mono text-[9px] text-[#A0A0A0] truncate mt-0.5">{subContent}</div>
          )}
        </div>
      </div>
    </div>
  );
};

const OutputNode = ({ data }: { data: any }) => {
  const nodeType = data.nodeType as string;
  const color = categoryColors.output;
  const label = data.label || nodeLabels[nodeType] || nodeType;
  const status = data.status;
  const iconClass = nodeIconMap[nodeType] || 'ri-save-line';

  const statusText = status === 'completed' ? '已保存'
    : status === 'failed' ? '保存失败'
    : status === 'idle' ? '等待上游'
    : '';

  return (
    <div style={{ ...nodeBaseStyle }}>
      <Handle type="target" id="target" position={Position.Left} style={outputHandleStyle} />
      <div style={{ display: 'flex', alignItems: 'center', padding: '8px 12px', gap: '8px' }}>
        <div style={{ width: '3px', height: '24px', borderRadius: '2px', background: color, flexShrink: 0 }} />
        <i className={iconClass} style={{ fontSize: '14px', color, flexShrink: 0 }}></i>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '11px', fontWeight: '600', color: '#E5E5E5' }}>{label}</span>
          {status && (
            <span style={{ fontSize: '9px', color: status === 'completed' ? '#10B981' : status === 'failed' ? '#EF4444' : '#A0A0A0' }}>
              {statusText}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

const InputNode = ({ data }: { data: any }) => (
  <div style={{ ...nodeBaseStyle }}>
    <Handle type="source" id="source" position={Position.Right} style={{ ...triggerHandleStyle, width: '12px', height: '12px' }} />
    <div style={{ display: 'flex', alignItems: 'center', padding: '8px 12px', gap: '8px' }}>
      <div style={{ width: '3px', height: '24px', borderRadius: '2px', background: '#F59E0B', flexShrink: 0 }} />
      <i className="ri-database-2-line" style={{ fontSize: '14px', color: '#F59E0B', flexShrink: 0 }}></i>
      <div style={{ flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: '11px', fontWeight: '600', color: '#E5E5E5' }}>内容库输入</span>
        <div style={{ fontSize: '10px', color: '#A0A0A0', marginTop: '2px' }}>
          {data.sourceCount > 0 ? `${data.sourceCount} 个素材已选中` : '未选择素材'}
        </div>
      </div>
    </div>
  </div>
);

const nodeTypes = {
  input: InputNode,
  manual_trigger: TriggerNode, schedule_trigger: TriggerNode, new_content_trigger: TriggerNode,
  article_gen: ActionNode, poster_gen: ActionNode, video_gen: ActionNode, podcast_gen: ActionNode,
  web_search: ActionNode, ai_summarize: ActionNode, data_query: ActionNode,
  seo_titles: ActionNode, highlight_detect: ActionNode,
  condition: LogicNode, switch_node: LogicNode, merge: LogicNode, delay: LogicNode,
  save_to_db: OutputNode, push_to_studio: OutputNode,
};

const defaultEdgeOptions = {
  type: 'default',
  markerEnd: { type: MarkerType.ArrowClosed, width: 12, height: 12, color: '#6680FF' },
  style: { stroke: '#6680FF', strokeWidth: 2 },
  animated: true,
};

// ── Edge Label Component ──

const EdgeLabel = ({ data }: { data?: { label?: string } }) => {
  if (!data?.label) return null;
  return (
    <div style={{
      padding: '2px 6px', background: '#141414', borderRadius: '4px',
      fontSize: '9px', color: '#A0A0A0', border: '1px solid rgba(255,255,255,0.1)',
      whiteSpace: 'nowrap',
    }}>
      {data.label}
    </div>
  );
};

const edgeTypes = {
  labeled: ({ sourceX, sourceY, targetX, targetY, markerEnd, style, data }: any) => {
    const edgeColor = style?.stroke || '#6680FF';
    const midX = (sourceX + targetX) / 2;
    const midY = (sourceY + targetY) / 2;
    return (
      <g>
        <path
          fill="none"
          stroke={edgeColor}
          strokeWidth={style?.strokeWidth || 2}
          strokeDasharray={style?.strokeDasharray || '5,5'}
          markerEnd={markerEnd}
          d={`M ${sourceX} ${sourceY} C ${midX} ${sourceY}, ${midX} ${targetY}, ${targetX} ${targetY}`}
        />
        <foreignObject x={midX - 40} y={midY - 10} width={80} height={20}>
          <EdgeLabel data={data} />
        </foreignObject>
      </g>
    );
  },
};

// ── Inner Component ──

const WorkflowCanvasInner: React.FC<WorkflowCanvasProps> = ({
  onSave, onLoad, podcastSettings, selectedSourceKeys = [], sources: _sources
}) => {
  const { fitView } = useReactFlow();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [workflowId, setWorkflowId] = useState<string | null>(null);
  const [workflowName, setWorkflowName] = useState<string>('未命名工作流');
  const [runsOpen, setRunsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>([]);
  const [showValidation, setShowValidation] = useState(false);
  const [running, setRunning] = useState(false);
  const [executingNode, setExecutingNode] = useState<string | null>(null);

  // Initialize default workflow
  useEffect(() => {
    if (nodes.length === 0) {
      const initNodes: Node[] = [
        { id: 'trigger-1', type: 'manual_trigger', position: { x: 50, y: 180 }, data: { nodeType: 'manual_trigger', label: '手动触发' } },
        { id: 'article-1', type: 'article_gen', position: { x: 280, y: 120 }, data: { nodeType: 'article_gen', config: { style: 'default' }, status: 'idle', sourceIds: selectedSourceKeys } },
        { id: 'poster-1', type: 'poster_gen', position: { x: 280, y: 280 }, data: { nodeType: 'poster_gen', config: { platform: 'xiaohongshu' }, status: 'idle' } },
        { id: 'output-1', type: 'push_to_studio', position: { x: 540, y: 120 }, data: { nodeType: 'push_to_studio', status: 'idle' } },
      ];
      const initEdges: Edge[] = [
        { id: 'e1', source: 'trigger-1', target: 'article-1' },
        { id: 'e2', source: 'trigger-1', target: 'poster-1' },
        { id: 'e3', source: 'article-1', target: 'output-1' },
      ].map(e => ({ ...e, ...defaultEdgeOptions }));
      setNodes(initNodes);
      setEdges(initEdges);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load existing workflow
  const loadExistingWorkflow = useCallback(async () => {
    const saved = await onLoad?.();
    if (saved) {
      setNodes(saved.nodes);
      setEdges(saved.edges.map(e => ({ ...e, ...defaultEdgeOptions })));
      setWorkflowId(null);
      requestAnimationFrame(() => fitView({ padding: 0.3, duration: 200 }));
    }
  }, [onLoad, fitView]);

  // Validate workflow
  const runValidation = useCallback(() => {
    const issues = validateWorkflow(nodes, edges);
    setValidationIssues(issues);
    setShowValidation(true);
    return issues;
  }, [nodes, edges]);

  // Handle node/edge changes
  const onNodesChange = useCallback<OnNodesChange>((changes) => {
    setNodes(nds => applyNodeChanges(changes, nds));
  }, []);

  const onEdgesChange = useCallback<OnEdgesChange>((changes) => {
    setEdges(eds => applyEdgeChanges(changes, eds));
  }, []);

  // ── Add Node ──
  const handleAddNode = useCallback((type: string) => {
    const id = `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`;
    const category = nodeCategoryMap[type] || 'action';
    const y = category === 'trigger' ? 180 : category === 'output' ? 180 : 120 + Math.random() * 200;
    const x = category === 'trigger' ? 50 : category === 'output' ? 580 : 300 + Math.random() * 50;

    const data: any = { nodeType: type, label: nodeLabels[type] || type };
    if (category === 'action') {
      data.config = type === 'article_gen' ? { style: 'default' }
        : type === 'podcast_gen' ? { format: 'debate', speakers: 2 }
        : type === 'poster_gen' ? { platform: 'xiaohongshu' }
        : type === 'video_gen' ? { platform: 'douyin' }
        : type === 'data_query' ? { queryType: 'players', limit: 10 }
        : type === 'web_search' ? { query: '', limit: 5 }
        : type === 'seo_titles' ? { platform: 'xiaohongshu' }
        : {};
      data.status = 'idle';
    }
    if (category === 'output') data.status = 'idle';
    if (category === 'logic') {
      if (type === 'delay') data.delayMs = 5000;
      if (type === 'condition') data.config = { condition: '' };
      if (type === 'merge') data.config = { mode: 'wait_all' };
    }

    const newNode: Node = { id, type, position: { x, y }, data };
    setNodes(nds => [...nds, newNode]);
    setSelectedNodeId(id);
    requestAnimationFrame(() => fitView({ padding: 0.4, duration: 200, minZoom: 0.5 }));
  }, [fitView]);

  // ── Connect ──
  const onConnect = useCallback((params: Connection) => {
    setEdges(eds => {
      // Prevent duplicate connections
      const exists = eds.some(e => e.source === params.source && e.target === params.target);
      if (exists) return eds;
      return addEdge({ ...defaultEdgeOptions, id: `e-${params.source}-${params.target}`, ...params }, eds);
    });
  }, []);

  // ── Duplicate Node ──
  const handleDuplicateNode = useCallback((nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    const newId = `${node.type}-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`;
    const newNode: Node = {
      ...node,
      id: newId,
      position: { x: node.position.x + 30, y: node.position.y + 30 },
      data: { ...node.data, status: 'idle' },
    };
    setNodes(nds => [...nds, newNode]);
    setSelectedNodeId(newId);
  }, [nodes]);

  // ── Keyboard Shortcuts ──
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't capture when typing in input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      // Cmd+D: Duplicate
      if ((e.metaKey || e.ctrlKey) && e.key === 'd' && selectedNodeId) {
        e.preventDefault();
        handleDuplicateNode(selectedNodeId);
      }
      // Delete / Backspace: Delete selected node
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
        e.preventDefault();
        setNodes(nds => nds.filter(n => n.id !== selectedNodeId));
        setEdges(eds => eds.filter(e => e.source !== selectedNodeId && e.target !== selectedNodeId));
        setSelectedNodeId(null);
      }
      // Cmd+S: Save
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      // Escape: Close panels
      if (e.key === 'Escape') {
        setSelectedNodeId(null);
        setShowValidation(false);
        setRunsOpen(false);
        setTemplatesOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNodeId, handleDuplicateNode, nodes, edges]); // eslint-disable-line

  // ── Right Click Context Menu ──
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);

  const handleNodeContextMenu = useCallback((e: React.MouseEvent, node: Node) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedNodeId(node.id);
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
  }, []);

  useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  // ── Execute Full Workflow ──
  const handleRunWorkflow = useCallback(async () => {
    // Validate first
    const issues = validateWorkflow(nodes, edges);
    const errors = issues.filter(i => i.type === 'error');
    setValidationIssues(issues);
    if (errors.length > 0) {
      setShowValidation(true);
      return;
    }

    setRunning(true);
    try {
      let wfId = workflowId;
      if (!wfId) {
        const res = await fetch('/api/workflows', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: workflowName, nodes, edges }),
        });
        const saved = await res.json();
        wfId = saved.id;
        setWorkflowId(wfId);
      } else {
        await fetch(`/api/workflows/${wfId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nodes, edges, name: workflowName }),
        });
      }

      const runRes = await fetch(`/api/workflows/${wfId}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onError: 'stop' }),
      });
      const runData = await runRes.json();
      if (runData.runId) setRunsOpen(true);
    } catch {
      setValidationIssues(prev => [...prev, { type: 'error', message: '执行失败，请检查网络连接' }]);
      setShowValidation(true);
    }
    setRunning(false);
  }, [nodes, edges, workflowId, workflowName]);

  // ── Execute Single Node ──
  const handleExecute = useCallback(async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    const data = node.data as any;
    const nodeType = data.nodeType;

    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, status: 'generating' } } : n));
    setExecutingNode(nodeId);

    try {
      let step = nodeType;
      if (nodeType === 'article_gen') step = 'article';
      else if (nodeType === 'podcast_gen') step = 'podcast';

      const res = await fetch('/api/workflows/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step,
          sourceIds: data.sourceIds || [],
          articleConfig: { style: data.config?.style },
          podcastConfig: { format: data.config?.format, speakers: data.config?.speakers, showName: podcastSettings.showName, hostAName: podcastSettings.hostAName, hostBName: podcastSettings.hostBName },
          articleContent: data._upstreamContent || '',
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const result = await res.json();

      setNodes(nds => nds.map(n =>
        n.id === nodeId ? { ...n, data: { ...n.data, status: 'completed', result: { title: result.title || result.script || '已完成', ...result } } } : n
      ));
    } catch (err: any) {
      setNodes(nds => nds.map(n =>
        n.id === nodeId ? { ...n, data: { ...n.data, status: 'failed', _error: err.message || '执行失败' } } : n
      ));
    }
    setExecutingNode(null);
  }, [nodes, setNodes, podcastSettings]);

  // ── Config Change ──
  const handleConfigChange = useCallback((nodeId: string, config: Record<string, unknown>) => {
    setNodes(nds => nds.map(n => n.id === nodeId ? { ...n, data: { ...n.data, config: { ...(n.data.config as object), ...config } } } : n));
  }, [setNodes]);

  // ── Save/Load ──
  const handleSave = useCallback(async () => {
    const res = await fetch('/api/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: workflowName, nodes, edges }),
    });
    const data = await res.json();
    if (data.id) setWorkflowId(data.id);
    onSave?.(nodes, edges);
  }, [nodes, edges, workflowName, onSave]);

  // ── Template loaded ──
  const handleTemplateLoad = useCallback((tplNodes: Node[], tplEdges: Edge[]) => {
    setNodes(tplNodes);
    setEdges(tplEdges.map(e => ({ ...e, ...defaultEdgeOptions })));
    setWorkflowId(null);
    requestAnimationFrame(() => fitView({ padding: 0.3, duration: 200 }));
  }, [fitView]);

  const selectedNode = nodes.find(n => n.id === selectedNodeId) || null;
  const selectedNodeType = selectedNode ? (selectedNode.data as any)?.nodeType : null;
  const selectedNodeCategory = selectedNodeType ? nodeCategoryMap[selectedNodeType] : null;

  // Context menu for selected node
  const showContextMenu = contextMenu && contextMenu.nodeId === selectedNodeId;

  return (
    <div ref={reactFlowWrapper} style={{ position: 'relative', width: '100%', height: '100%' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={(_, node) => { setSelectedNodeId(node.id); setContextMenu(null); }}
        onNodeContextMenu={handleNodeContextMenu}
        onPaneClick={() => { setSelectedNodeId(null); setContextMenu(null); setShowValidation(false); }}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        connectionMode={ConnectionMode.Loose}
        fitView
        snapToGrid
        snapGrid={[16, 16]}
        style={{ background: '#0A0A0A' }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#1A1A1A" gap={24} size={1} />
        <Controls />
        <MiniMap
          nodeColor={(node) => {
            const nt = (node.data as any)?.nodeType as string;
            const cat = nodeCategoryMap[nt] || 'action';
            return categoryColors[cat] || '#555';
          }}
          pannable
          zoomable
        />
      </ReactFlow>

      {/* Workflow Name Header */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-4 py-2 bg-[#141414]/90 backdrop-blur rounded-xl border border-white/5">
        <i className="ri-flow-chart text-[#6680FF] text-sm"></i>
        <input
          type="text"
          value={workflowName}
          onChange={e => setWorkflowName(e.target.value)}
          className="bg-transparent text-[13px] text-white font-medium outline-none w-[200px] text-center placeholder:text-[#444444]"
          placeholder="工作流名称..."
        />
        {validationIssues.filter(i => i.type === 'error').length > 0 && (
          <button onClick={runValidation} className="w-5 h-5 rounded-full bg-[#EF4444]/20 flex items-center justify-center" title="查看验证问题">
            <i className="ri-error-warning-line text-[#EF4444] text-xs"></i>
          </button>
        )}
      </div>

      {/* Node Palette */}
      <NodePalette onAdd={handleAddNode} onLoadTemplate={() => setTemplatesOpen(true)} />

      {/* Node Config Panel */}
      {selectedNode && (
        <NodeConfigPanel
          node={selectedNode}
          onClose={() => { setSelectedNodeId(null); setContextMenu(null); }}
          onConfigChange={handleConfigChange}
          onGenerate={handleExecute}
          generating={executingNode === selectedNodeId}
          hasUpstreamContent={false}
          onDuplicate={handleDuplicateNode}
          onDelete={(nodeId) => {
            setNodes(nds => nds.filter(n => n.id !== nodeId));
            setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId));
            setSelectedNodeId(null);
          }}
          nodes={nodes}
          edges={edges}
        />
      )}

      {/* Context Menu */}
      {showContextMenu && (
        <div
          className="absolute z-[100] bg-[#1A1A1A] border border-white/10 rounded-xl shadow-2xl overflow-hidden py-1 w-[180px]"
          style={{ left: contextMenu.x - 180, top: contextMenu.y - 10 }}
        >
          <button
            onClick={() => { handleDuplicateNode(selectedNodeId); setContextMenu(null); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-[11px] text-white/80 hover:bg-white/5 transition-colors"
          >
            <i className="ri-file-copy-line text-[#6680FF]"></i> 复制节点
          </button>
          <button
            onClick={() => { handleExecute(selectedNodeId); setContextMenu(null); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-[11px] text-white/80 hover:bg-white/5 transition-colors"
          >
            <i className="ri-play-line text-[#10B981]"></i> 执行此节点
          </button>
          {selectedNodeCategory === 'action' && (
            <button
              onClick={() => { handleConfigChange(selectedNodeId, { style: 'hupu' }); setContextMenu(null); }}
              className="w-full flex items-center gap-2 px-3 py-2 text-[11px] text-white/80 hover:bg-white/5 transition-colors"
            >
              <i className="ri-settings-3-line text-[#A0A0A0]"></i> 快速配置
            </button>
          )}
          <div className="border-t border-white/5 my-1"></div>
          <button
            onClick={() => {
              setNodes(nds => nds.filter(n => n.id !== selectedNodeId));
              setEdges(eds => eds.filter(e => e.source !== selectedNodeId && e.target !== selectedNodeId));
              setSelectedNodeId(null);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-[11px] text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
          >
            <i className="ri-delete-bin-line"></i> 删除节点
          </button>
        </div>
      )}

      {/* Validation Panel */}
      {showValidation && (
        <ValidationResult
          issues={validationIssues}
          onClose={() => setShowValidation(false)}
          onFixNode={(nodeId) => {
            setShowValidation(false);
            setSelectedNodeId(nodeId);
          }}
        />
      )}

      {/* Toolbar */}
      <div className="absolute bottom-4 right-4 z-10 flex gap-2">
        {[
          { icon: 'ri-play-fill', label: '执行', onClick: handleRunWorkflow, color: '#10B981', disabled: running },
          { icon: 'ri-check-line', label: '验证', onClick: runValidation },
          { icon: 'ri-download-line', label: '保存', onClick: handleSave },
          { icon: 'ri-upload-line', label: '加载', onClick: loadExistingWorkflow },
          { icon: 'ri-history-line', label: '历史', onClick: () => setRunsOpen(true) },
          { icon: 'ri-file-copy-line', label: '模板', onClick: () => setTemplatesOpen(true) },
        ].map(btn => (
          <button
            key={btn.label}
            onClick={btn.onClick}
            disabled={btn.disabled}
            title={btn.label}
            className="w-9 h-9 bg-[#141414]/90 backdrop-blur rounded-xl border border-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-[#1A1A1A] transition-all disabled:opacity-30"
          >
            <i className={btn.icon} style={btn.color ? { color: btn.color } : undefined}></i>
          </button>
        ))}
      </div>

      {/* Keyboard Shortcuts Hint */}
      <div className="absolute bottom-4 left-4 z-10 flex items-center gap-3 text-[9px] text-[#444444]">
        <span>Cmd+D 复制</span>
        <span>Delete 删除</span>
        <span>Cmd+S 保存</span>
        <span>Esc 关闭面板</span>
      </div>

      {/* Execution History */}
      {runsOpen && workflowId && (
        <ExecutionHistory workflowId={workflowId} onClose={() => setRunsOpen(false)} />
      )}

      {/* Template Modal */}
      {templatesOpen && (
        <TemplateModal onClose={() => setTemplatesOpen(false)} onLoad={handleTemplateLoad} />
      )}
    </div>
  );
};

const WorkflowCanvas: React.FC<WorkflowCanvasProps> = (props) => (
  <ReactFlowProvider><WorkflowCanvasInner {...props} /></ReactFlowProvider>
);

export default WorkflowCanvas;
