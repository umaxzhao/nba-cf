import React, { useCallback, useMemo } from 'react';
import ReactFlow, {
  Node,
  Edge,
  Handle,
  Position,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { ArticleSource, ImageSource, VideoSource, DataSource, SourceType } from '../../types';

interface WorkflowCanvasProps {
  onNodeClick?: (node: Node) => void;
  onSave?: (nodes: Node[], edges: Edge[]) => void;
  onLoad?: () => Promise<{ nodes: Node[]; edges: Edge[] } | null>;
}

const SourceNode = ({ data }: { data: { source: ArticleSource | ImageSource | VideoSource | DataSource; sourceType: SourceType } }) => {
  const { source, sourceType } = data;

  const getIcon = () => {
    switch (sourceType) {
      case 'article': return 'ri-article-line';
      case 'image': return 'ri-image-line';
      case 'video': return 'ri-video-line';
      case 'data': return 'ri-bar-chart-box-line';
    }
  };

  return (
    <div className="px-4 py-3 bg-[#141414] rounded-xl min-w-[200px] border border-[#6680FF]/30">
      <Handle type="source" position={Position.Right} className="!bg-[#6680FF] !w-3 !h-3" />
      <div className="flex items-center gap-3">
        <i className={`${getIcon()} text-lg text-[#6680FF]`}></i>
        <div className="flex-1 min-w-0">
          <div className="text-[9px] text-[#666666]">{source.platform}</div>
          <div className="text-[11px] text-white/90 line-clamp-1">{source.title}</div>
        </div>
      </div>
    </div>
  );
};

const ArticleNode = ({ data }: { data: { title: string } }) => (
  <div className="px-4 py-3 bg-[#141414] rounded-xl min-w-[200px] border border-[#6680FF]/20">
    <Handle type="target" position={Position.Left} className="!bg-[#6680FF] !w-3 !h-3" />
    <Handle type="source" position={Position.Right} className="!bg-[#6680FF] !w-3 !h-3" />
    <div className="flex items-center gap-3">
      <i className="ri-article-line text-lg text-[#6680FF]"></i>
      <div className="flex-1 min-w-0">
        <div className="text-[9px] text-[#6680FF]">文章</div>
        <div className="text-[11px] text-white/90 line-clamp-1">{data.title}</div>
      </div>
    </div>
  </div>
);

const PosterNode = ({ data }: { data: { title: string; platform?: string } }) => (
  <div className="px-4 py-3 bg-[#141414] rounded-xl min-w-[200px] border border-[#FF6B35]/20">
    <Handle type="target" position={Position.Left} className="!bg-[#FF6B35] !w-3 !h-3" />
    <Handle type="source" position={Position.Right} className="!bg-[#FF6B35] !w-3 !h-3" />
    <div className="flex items-center gap-3">
      <i className="ri-image-line text-lg text-[#FF6B35]"></i>
      <div className="flex-1 min-w-0">
        <div className="text-[9px] text-[#FF6B35]">海报 · {data.platform || '小红书'}</div>
        <div className="text-[11px] text-white/90 line-clamp-1">{data.title}</div>
      </div>
    </div>
  </div>
);

const PodcastNode = ({ data }: { data: { title: string } }) => (
  <div className="px-4 py-3 bg-[#141414] rounded-xl min-w-[200px] border border-[#10B981]/20">
    <Handle type="target" position={Position.Left} className="!bg-[#10B981] !w-3 !h-3" />
    <div className="flex items-center gap-3">
      <i className="ri-mic-line text-lg text-[#10B981]"></i>
      <div className="flex-1 min-w-0">
        <div className="text-[9px] text-[#10B981]">播客</div>
        <div className="text-[11px] text-white/90 line-clamp-1">{data.title}</div>
      </div>
    </div>
  </div>
);

const nodeTypes = {
  source: SourceNode,
  article: ArticleNode,
  poster: PosterNode,
  podcast: PodcastNode,
};

const defaultEdgeOptions = {
  markerEnd: {
    type: MarkerType.ArrowClosed,
    width: 15,
    height: 15,
    color: '#6680FF',
  },
  style: {
    stroke: '#6680FF',
    strokeWidth: 2,
  },
  animated: true,
};

const WorkflowCanvas: React.FC<WorkflowCanvasProps> = ({ onNodeClick, onSave, onLoad }) => {
  const initialNodes: Node[] = [
    {
      id: 'placeholder',
      type: 'source',
      position: { x: 100, y: 150 },
      data: {
        source: {
          id: 0,
          type: 'article',
          platform: '提示',
          title: '拖拽左侧资源到此处开始编排',
          content: '',
          author: '',
          time: '',
          status: '',
          thumbColor: '',
          iconClass: 'ri-drag-drop-line',
        },
        sourceType: 'article',
      },
    },
  ];

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) => addEdge({ ...params, ...defaultEdgeOptions }, eds));

      // Trigger node联动: when a connection is made, auto-add a downstream node
      const targetNode = nodes.find(n => n.id === params.target);
      if (targetNode && targetNode.type === 'source') {
        const newNode: Node = {
          id: `article-${Date.now()}`,
          type: 'article',
          position: { x: targetNode.position.x + 300, y: targetNode.position.y },
          data: { title: `基于 "${targetNode.data?.source?.title || '素材'}" 生成文章` },
        };
        setNodes((nds) => [...nds, newNode]);
      }
    },
    [nodes, setNodes, setEdges]
  );

  const onNodeClickHandler = useCallback(
    (_: React.MouseEvent, node: Node) => {
      onNodeClick?.(node);
    },
    [onNodeClick]
  );

  const handleClear = useCallback(() => {
    setNodes([]);
    setEdges([]);
  }, [setNodes, setEdges]);

  const handleSave = useCallback(() => {
    onSave?.(nodes, edges);
  }, [onSave, nodes, edges]);

  const handleLoad = useCallback(async () => {
    const saved = await onLoad?.();
    if (saved) {
      setNodes(saved.nodes);
      setEdges(saved.edges);
    }
  }, [onLoad, setNodes, setEdges]);

  const toolbarButtons = useMemo(() => [
    { icon: 'ri-delete-bin-line', label: '清空', onClick: handleClear, color: '#FF6B35' },
    { icon: 'ri-save-line', label: '保存', onClick: handleSave, color: '#6680FF' },
    { icon: 'ri-upload-line', label: '加载', onClick: handleLoad, color: '#10B981' },
  ], [handleClear, handleSave, handleLoad]);

  return (
    <div className="flex-1 bg-[#0A0A0A] relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClickHandler}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        fitView
        snapToGrid
        snapGrid={[16, 16]}
        className="bg-[#0A0A0A]"
      >
        <Background color="#222" gap={24} size={1} />
        <Controls className="!bg-[#141414] !border-[#1A1A1A] [&>button]:!bg-[#1A1A1A] [&>button]:!border-[#222] [&>button]:!text-[#666666] [&>button:hover]:!text-white" />
        <MiniMap
          className="!bg-[#141414] !border-[#1A1A1A]"
          nodeColor={(node) => {
            switch (node.type) {
              case 'source': return '#6680FF';
              case 'article': return '#6680FF';
              case 'poster': return '#FF6B35';
              case 'podcast': return '#10B981';
              default: return '#A0A0A0';
            }
          }}
        />
      </ReactFlow>

      {/* Toolbar */}
      <div className="absolute top-4 left-4 flex gap-2 z-10">
        {toolbarButtons.map(btn => (
          <button
            key={btn.label}
            onClick={btn.onClick}
            className="px-4 py-2 bg-[#141414] rounded-xl text-xs text-[#666666] hover:text-white transition-colors border border-white/5 flex items-center gap-2"
          >
            <i className={`${btn.icon} text-sm`} style={{ color: btn.color }}></i>
            {btn.label}
          </button>
        ))}
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-10 px-4 py-2 bg-[#141414]/80 backdrop-blur rounded-xl border border-white/5">
        <div className="flex items-center gap-4 text-[9px] text-[#666666]">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#6680FF]"></span>素材/文章</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#FF6B35]"></span>海报</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#10B981]"></span>播客</span>
          <span className="flex items-center gap-1"><i className="ri-arrow-right-line text-[#6680FF] text-xs"></i>连线生成</span>
        </div>
      </div>
    </div>
  );
};

export default WorkflowCanvas;
