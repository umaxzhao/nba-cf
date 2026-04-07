import React, { useState, useEffect, useCallback } from 'react';
import TopNav from './components/Sidebar';
import SourceVault from './components/SourceVault';
import ChatPanel from './components/ChatPanel';
import WorkflowCanvas from './components/WorkflowCanvas';
import StudioPanel from './components/StudioPanel';
import { ArticleSource, ImageSource, VideoSource, DataSource, SourceType, Output } from './types';
import { generateArticle } from './services/api';
import './styles.css';

interface WorkflowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    source?: ArticleSource | ImageSource | VideoSource | DataSource;
    sourceType?: SourceType;
    title?: string;
    style?: string;
    [key: string]: unknown;
  };
}

const App: React.FC = () => {
  const [activeNav, setActiveNav] = useState<'workspace' | 'automation'>('workspace');
  const [centerMode, setCenterMode] = useState<'chat' | 'workflow'>('chat');

  const [sources, setSources] = useState<{
    articles: ArticleSource[];
    images: ImageSource[];
    videos: VideoSource[];
    data: DataSource[];
  }>({
    articles: [],
    images: [],
    videos: [],
    data: []
  });
  const [selectedSourceIds, setSelectedSourceIds] = useState<number[]>([]);
  const [nodes, setNodes] = useState<WorkflowNode[]>([]);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetch('/api/sources')
      .then(res => res.json())
      .then(data => {
        setSources({
          articles: data.articles || [],
          images: data.images || [],
          videos: data.videos || [],
          data: data.data || []
        });
      })
      .catch(err => console.error('Failed to load sources:', err));
  }, []);

  const handleSourceSelect = useCallback((id: number, _type: SourceType) => {
    setSelectedSourceIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  }, []);

  const handleSourceDrag = useCallback(() => {}, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const data = e.dataTransfer.getData('source');
    if (!data) return;

    const source = JSON.parse(data);
    const rect = e.currentTarget.getBoundingClientRect();
    const position = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };

    const newNode: WorkflowNode = {
      id: `source-${source.id}-${Date.now()}`,
      type: 'source',
      position,
      data: { source, sourceType: source.sourceType }
    };

    setNodes(prev => [...prev, newNode]);
  }, []);

  const handleGenerate = useCallback(async (
    type: 'article' | 'poster' | 'video' | 'podcast',
    config: { style?: string; team?: string; voiceStyle?: string; duration?: string }
  ) => {
    if (selectedSourceIds.length === 0) return;

    setGenerating(true);
    try {
      if (type === 'article') {
        const article = await generateArticle(selectedSourceIds, config.style || 'default');

        const position = {
          x: 400 + Math.random() * 100,
          y: 150 + nodes.length * 100
        };

        const newNode: WorkflowNode = {
          id: `article-${Date.now()}`,
          type: 'article',
          position,
          data: { title: article.title, style: config.style }
        };

        setNodes(prev => [...prev, newNode]);

        const newOutput: Output = {
          id: Date.now(),
          title: article.title,
          sources: `${selectedSourceIds.length} 个来源`,
          time: '刚刚',
          type: 'article',
          content: article.content
        };

        setOutputs(prev => [newOutput, ...prev]);
      } else {
        const newOutput: Output = {
          id: Date.now(),
          title: `${type === 'poster' ? '海报' : type === 'video' ? '视频' : '播客'} - 功能开发中`,
          sources: `${selectedSourceIds.length} 个来源`,
          time: '刚刚',
          type
        };

        setOutputs(prev => [newOutput, ...prev]);
      }
    } catch (error) {
      console.error('Generation error:', error);
    }

    setGenerating(false);
  }, [selectedSourceIds, nodes.length]);

  const renderAutomationPage = () => (
    <div className="flex-1 flex items-center justify-center bg-[#0A0A0A] p-6">
      <div className="bg-[#141414] rounded-2xl p-8 text-center max-w-md">
        <div className="w-14 h-14 mx-auto mb-5 rounded-xl bg-[#1A1A1A] flex items-center justify-center">
          <i className="ri-robot-2-line text-2xl text-[#6680FF]"></i>
        </div>
        <h2 className="text-lg font-semibold text-white mb-2">自动化任务</h2>
        <p className="text-[#666666] text-sm leading-relaxed mb-4">
          设置自动触发的工作流，当数据事件发生时自动执行内容生成和发布。
        </p>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#1A1A1A] rounded-lg text-xs text-[#666666]">
          <i className="ri-time-line"></i>
          此功能即将上线
        </div>
      </div>
    </div>
  );

  const renderWorkspacePage = () => (
    <div className="flex-1 flex gap-3 p-3 overflow-hidden">
      {/* Left Panel - Source Vault */}
      <SourceVault
        sources={sources}
        selectedSourceIds={selectedSourceIds}
        onSourceSelect={handleSourceSelect}
        onSourceDrag={handleSourceDrag}
      />

      {/* Center Panel - Chat / Workflow */}
      <div
        className="flex-1 flex flex-col min-w-0 bg-[#141414] rounded-2xl overflow-hidden border border-white/10"
        onDrop={centerMode === 'workflow' ? handleDrop : undefined}
        onDragOver={centerMode === 'workflow' ? (e) => e.preventDefault() : undefined}
      >
        {/* Tab Header */}
        <header className="flex items-center gap-1 p-4">
          <button
            onClick={() => setCenterMode('chat')}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
              centerMode === 'chat'
                ? 'bg-white text-[#0A0A0A]'
                : 'text-[#666666] hover:text-[#A0A0A0]'
            }`}
          >
            智能对话
          </button>
          <button
            onClick={() => setCenterMode('workflow')}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
              centerMode === 'workflow'
                ? 'bg-white text-[#0A0A0A]'
                : 'text-[#666666] hover:text-[#A0A0A0]'
            }`}
          >
            工作流
          </button>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {centerMode === 'chat' ? (
            <ChatPanel
              selectedSourceCount={selectedSourceIds.length}
              selectedSourceIds={selectedSourceIds}
              sources={sources}
              onSourceSelect={handleSourceSelect}
            />
          ) : (
            <WorkflowCanvas onNodeClick={(node) => console.log('Node:', node)} />
          )}
        </div>
      </div>

      {/* Right Panel - Studio */}
      <StudioPanel
        selectedSourceCount={selectedSourceIds.length}
        onGenerate={handleGenerate}
        outputs={outputs}
        generating={generating}
      />
    </div>
  );

  return (
    <div className="flex flex-col h-screen bg-[#0A0A0A] text-white/90 font-sans overflow-hidden">
      <TopNav activeNav={activeNav} onNavChange={setActiveNav} />
      <div className="flex flex-1 overflow-hidden">
        {activeNav === 'workspace' ? renderWorkspacePage() : renderAutomationPage()}
      </div>
    </div>
  );
};

export default App;