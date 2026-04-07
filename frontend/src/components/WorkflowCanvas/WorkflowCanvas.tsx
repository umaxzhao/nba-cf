import React, { useCallback } from 'react';
import ReactFlow, {
  Node,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { ArticleSource, ImageSource, VideoSource, DataSource, SourceType } from '../../types';

interface WorkflowCanvasProps {
  onNodeClick?: (node: Node) => void;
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
    <div className="px-4 py-3 bg-[#141414] rounded-xl min-w-[200px]">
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
  <div className="px-4 py-3 bg-[#141414] rounded-xl min-w-[200px]">
    <div className="flex items-center gap-3">
      <i className="ri-article-line text-lg text-[#6680FF]"></i>
      <div className="flex-1 min-w-0">
        <div className="text-[9px] text-[#6680FF]">文章</div>
        <div className="text-[11px] text-white/90 line-clamp-1">{data.title}</div>
      </div>
    </div>
  </div>
);

const nodeTypes = {
  source: SourceNode,
  article: ArticleNode,
};

const WorkflowCanvas: React.FC<WorkflowCanvasProps> = ({ onNodeClick }) => {
  const initialNodes: Node[] = [
    {
      id: 'placeholder',
      type: 'source',
      position: { x: 200, y: 150 },
      data: {
        source: {
          id: 0,
          type: 'article',
          platform: '提示',
          title: '拖拽左侧资源到此处',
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

  const onNodeClickHandler = useCallback(
    (_: React.MouseEvent, node: Node) => {
      onNodeClick?.(node);
    },
    [onNodeClick]
  );

  return (
    <div className="flex-1 bg-[#0A0A0A] relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClickHandler}
        nodeTypes={nodeTypes}
        fitView
        snapToGrid
        snapGrid={[16, 16]}
      >
        <Background color="#222" gap={24} size={1} />
        <Controls />
        <MiniMap nodeColor="#6680FF" />
      </ReactFlow>

      {/* Toolbar */}
      <div className="absolute top-4 left-4 flex gap-2 z-10">
        <button
          onClick={() => { setNodes([]); setEdges([]); }}
          className="px-4 py-2 bg-[#141414] rounded-xl text-xs text-[#666666] hover:text-white transition-colors"
        >
          清空画布
        </button>
      </div>
    </div>
  );
};

export default WorkflowCanvas;