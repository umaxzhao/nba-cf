import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { Node, Edge } from 'reactflow';
import TopNav from './components/Sidebar';
import SourceVault from './components/SourceVault';
import ChatPanel from './components/ChatPanel';
import WorkflowCanvas from './components/WorkflowCanvas';
import StudioPanel from './components/StudioPanel';
import AutopilotPanel from './components/AutopilotPanel';
import AgentVault from './components/AgentVault';
import TaskPanel from './components/TaskPanel';
import ContentCalendar from './components/ContentCalendar/ContentCalendar';
import InsightEngine from './components/InsightEngine/InsightEngine';
import GameDayPanel from './components/GameDayPanel/GameDayPanel';
import AgentDetailPanel from './components/AgentDetailPanel/AgentDetailPanel';
import ToastContainer, { ToastItem } from './components/Toast/Toast';
import { ArticleSource, ImageSource, VideoSource, GameDataSource, PlayerDataSource, TeamDataSource, SourceType, Output, GenerativeCard, Citation, StudioTask, Topic } from './types';
import { generateArticle, generatePoster } from './services/api';
import './styles.css';

interface GenerateConfig {
  style?: string;
  team?: string;
  voiceStyle?: string;
  duration?: string;
  voiceA?: string;
  voiceB?: string;
  language?: string;
  additionalInstructions?: string;
}

interface WorkflowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    source?: ArticleSource | ImageSource | VideoSource | GameDataSource | PlayerDataSource | TeamDataSource;
    sourceType?: SourceType;
    title?: string;
    style?: string;
    [key: string]: unknown;
  };
}

const App: React.FC = () => {
  const [activeNav, setActiveNav] = useState<'workspace' | 'automation'>('workspace');
  const [centerMode, setCenterMode] = useState<'chat' | 'workflow'>('chat');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((message: string, type: ToastItem['type'] = 'error') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const [sources, setSources] = useState<{
    articles: ArticleSource[];
    images: ImageSource[];
    videos: VideoSource[];
    data: {
      games: GameDataSource[];
      players: PlayerDataSource[];
      teams: TeamDataSource[];
    };
  }>({
    articles: [],
    images: [],
    videos: [],
    data: {
      games: [],
      players: [],
      teams: [],
    }
  });
  const [selectedSourceKeys, setSelectedSourceKeys] = useState<string[]>([]);
  const [nodes, setNodes] = useState<WorkflowNode[]>([]);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [generating, setGenerating] = useState(false);
  const [highlightedSourceId, setHighlightedSourceId] = useState<string | null>(null);

  // Autopilot States
  const [topics, setTopics] = useState<Topic[]>([]);
  const [autopilotLoading, setAutopilotLoading] = useState(false);
  const [autopilotProcessing, setAutopilotProcessing] = useState(false);
  const [rightPanelView, setRightPanelView] = useState<'tasks' | 'calendar' | 'insights' | 'gameday'>('tasks');

  useEffect(() => {
    fetch('/api/sources')
      .then(res => res.json())
      .then(data => {
        setSources({
          articles: data.articles || [],
          images: data.images || [],
          videos: data.videos || [],
          data: data.data || { games: [], players: [], teams: [] }
        });
      })
      .catch(() => addToast('内容库加载失败，请检查网络连接后刷新页面'));
  }, [addToast]);


  const handleSourceSelect = useCallback((id: string | number, type: SourceType) => {
    const key = `${type}-${id}`;
    setSelectedSourceKeys(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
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
    type: string,
    config: { style?: string; team?: string; voiceStyle?: string; duration?: string; language?: string; additionalInstructions?: string; voiceA?: string; voiceB?: string }
  ) => {
    if (selectedSourceKeys.length === 0) return;

    setGenerating(true);
    try {
      if (type === 'article') {
        const articleIds = selectedSourceKeys
          .filter(k => k.startsWith('article-'))
          .map(k => k.split('-')[1]);
        const article = await generateArticle(articleIds, config.style || 'default');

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
          sources: `${selectedSourceKeys.length} 个来源`,
          time: '刚刚',
          type: 'article',
          content: article.content
        };

        setOutputs(prev => [newOutput, ...prev]);
      } else if (type === 'poster') {
        const platform = config.style || 'xiaohongshu';
        const posterData = await generatePoster(platform, 'NBA 热点海报', '基于最新赛事资讯自动生成', []);

        const newOutput: Output = {
          id: Date.now(),
          title: `${platform} 海报`,
          sources: `${selectedSourceKeys.length} 个来源`,
          time: '刚刚',
          type: 'poster',
          url: posterData?.poster
        };

        setOutputs(prev => [newOutput, ...prev]);
      } else if (type === 'podcast') {
        // Generate podcast script first, then synthesize audio
        const scriptRes = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sources: selectedSourceKeys,
            style: config.style || 'debate',
            type: 'podcast',
            language: config.language || '中文',
            duration: config.duration || 'default',
            instructions: config.additionalInstructions || '',
          }),
        });

        if (scriptRes.ok) {
          const scriptData = await scriptRes.json();
          const script = scriptData.content || '';

          // Try TTS synthesis
          try {
            const ttsRes = await fetch('/api/tts/dialogue', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                dialogue: [{ speaker: 'A' as const, text: script }],
                voiceA: config.voiceA || 'Chelsie',
                voiceB: config.voiceB || 'Ethan',
                format: 'mp3',
              }),
            });

            if (ttsRes.ok) {
              const ttsData = await ttsRes.json();
              const audioUrl = ttsData.audioUrls?.[0] || '';

              const newOutput: Output = {
                id: Date.now(),
                title: `播客 - ${config.style || '辩论'}`,
                sources: `${selectedSourceKeys.length} 个来源`,
                time: '刚刚',
                type: 'podcast',
                url: audioUrl,
                content: script,
              };

              setOutputs(prev => [newOutput, ...prev]);
            } else {
              // TTS failed, still save script
              const newOutput: Output = {
                id: Date.now(),
                title: `播客脚本 - ${config.style || '辩论'}`,
                sources: `${selectedSourceKeys.length} 个来源`,
                time: '刚刚',
                type: 'podcast',
                content: script,
              };
              setOutputs(prev => [newOutput, ...prev]);
            }
          } catch {
            // TTS failed, save script only
            const newOutput: Output = {
              id: Date.now(),
              title: `播客脚本 - ${config.style || '辩论'}`,
              sources: `${selectedSourceKeys.length} 个来源`,
              time: '刚刚',
              type: 'podcast',
              content: script,
            };
            setOutputs(prev => [newOutput, ...prev]);
          }
        } else {
          const newOutput: Output = {
            id: Date.now(),
            title: '播客 - 功能开发中',
            sources: `${selectedSourceKeys.length} 个来源`,
            time: '刚刚',
            type: 'podcast',
          };
          setOutputs(prev => [newOutput, ...prev]);
        }
      } else if (type === 'video') {
        // Generate video with script from selected source titles
        const sourceTitles = selectedSourceKeys.map(k => {
          const parts = k.split('-');
          return parts.slice(1).join('-');
        }).join(', ');

        const script = `NBA最新资讯速览：${sourceTitles.slice(0, 100)}`;

        // Generate video
        const videoRes = await fetch('/api/video/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: 'NBA热点视频',
            content: script,
            preset: 'douyin',
          }),
        });
        const videoData = await videoRes.json();

        const newOutput: Output = {
          id: Date.now(),
          title: '短视频 - 抖音',
          sources: `${selectedSourceKeys.length} 个来源`,
          time: '刚刚',
          type: 'video',
          content: script,
          url: videoData.videoUrl ? `/storage/video/${videoData.videoUrl.split('/').pop()}` : '',
        };
        setOutputs(prev => [newOutput, ...prev]);
      }
    } catch (error) {
      console.error('Generation error:', error);
      addToast('生成失败，请稍后重试');
    }

    setGenerating(false);
  }, [selectedSourceKeys, nodes.length, addToast]);

  // Push card from chat to Studio
  const handlePushToStudio = useCallback((card: GenerativeCard) => {
    const task: StudioTask = {
      id: Date.now(),
      title: card.title,
      type: 'card',
      sources: '从对话推送',
      time: '刚刚',
      card
    };

    const newOutput: Output = {
      id: task.id,
      title: card.title,
      sources: '从对话推送',
      time: '刚刚',
      type: 'article'
    };

    setOutputs(prev => [newOutput, ...prev]);
  }, []);

  // Drop card from chat to Studio via DnD
  const handleDropCard = useCallback((card: GenerativeCard) => {
    const newOutput: Output = {
      id: Date.now(),
      title: card.title,
      sources: '拖拽添加',
      time: '刚刚',
      type: 'article'
    };

    setOutputs(prev => [newOutput, ...prev]);
  }, []);

  // Regenerate an existing output with new config
  const handleRegenerate = useCallback((output: Output, config: GenerateConfig) => {
    // Remove old output, trigger new generation
    setOutputs(prev => prev.filter(o => o.id !== output.id));
    handleGenerate(output.type, config);
  }, [handleGenerate]);

  // Citation hover -> highlight source in SourceVault
  const handleCitationHover = useCallback((citation: Citation | null) => {
    if (citation && citation.sourceId) {
      setHighlightedSourceId(`${citation.sourceType}-${citation.sourceId}`);
    } else {
      setHighlightedSourceId(null);
    }
  }, []);

  // Workflow save/load + generate
  const handleWorkflowGenerate = useCallback(async (type: string, sourceId: string, sourceTitle: string): Promise<{ title: string; content?: string; url?: string }> => {
    if (type === 'article') {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sources: [sourceId], type: 'article', style: 'default' }),
      });
      const data = await res.json();
      return { title: data.title || sourceTitle, content: data.content };
    } else if (type === 'poster') {
      const posterRes = await fetch('/api/poster/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: 'xiaohongshu', title: sourceTitle, content: 'NBA 热点', highlights: [] }),
      });
      const data = await posterRes.json();
      return { title: data.title || sourceTitle, url: data.posterDataUrl };
    } else if (type === 'video') {
      const res = await fetch('/api/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: sourceTitle, content: `NBA热点: ${sourceTitle}`, preset: 'douyin' }),
      });
      const data = await res.json();
      return { title: data.title || sourceTitle, url: data.videoUrl };
    } else if (type === 'podcast') {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sources: [sourceId], type: 'podcast', style: 'debate' }),
      });
      const data = await res.json();
      return { title: data.title || sourceTitle, content: data.content };
    }
    return { title: sourceTitle };
  }, []);

  const handleWorkflowSave = useCallback((nodes: Node[], edges: Edge[]) => {
    fetch('/api/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `工作流 ${new Date().toLocaleString('zh-CN')}`,
        nodes,
        edges,
      }),
    })
      .then(res => res.json())
      .then(() => setToasts(prev => [...prev, { id: Date.now(), message: '工作流已保存', type: 'success' }]))
      .catch(() => setToasts(prev => [...prev, { id: Date.now(), message: '保存失败', type: 'error' }]));
  }, []);

  const handleWorkflowLoad = useCallback(async () => {
    try {
      const res = await fetch('/api/workflows');
      const data = await res.json();
      if (data.workflows && data.workflows.length > 0) {
        const latest = data.workflows[0];
        return { nodes: latest.nodes || [], edges: latest.edges || [] };
      }
    } catch { /* ignore */ }
    return null;
  }, []);

  const handleTopicGenerated = useCallback((topic: { id: string; title: string; status: string; outputType?: string; result?: { content: string; posterDataUrl?: string; videoUrl?: string; hostAAudio?: string; hostBAudio?: string } }) => {
    if (topic.status === 'completed' && topic.result) {
      const outputType = topic.outputType || 'article';
      let outputTitle = topic.title;
      let outputTypeLabel = 'article';
      let outputUrl = '';

      if (outputType === 'poster') {
        outputTypeLabel = 'poster';
        outputUrl = topic.result.posterDataUrl || '';
      } else if (outputType === 'video') {
        outputTypeLabel = 'video';
        outputUrl = topic.result.videoUrl || '';
      } else if (outputType === 'podcast') {
        outputTypeLabel = 'podcast';
        outputUrl = topic.result.hostAAudio || topic.result.hostBAudio || '';
      }

      const newOutput: Output = {
        id: parseInt(topic.id.split('-')[1] || Date.now().toString()),
        title: outputTitle,
        sources: '自动化生成',
        time: '刚刚',
        type: outputTypeLabel as Output['type'],
        content: topic.result.content,
        url: outputUrl,
      };
      setOutputs(prev => [newOutput, ...prev]);
    }
  }, []);

  // Autopilot Logic
  const fetchTopics = useCallback(() => {
    fetch('/api/autopilot')
      .then(res => res.json())
      .then(data => setTopics(data.topics || []))
      .catch(() => {});
  }, []);

  const handleQueueTopic = useCallback(async (topic: { title: string; sourceIds: string[]; agent: string; outputType: string }) => {
    try {
      const res = await fetch('/api/autopilot/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(topic),
      });
      const data = await res.json();
      if (data.topic) {
        setTopics(prev => [data.topic, ...prev]);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const handleDiscover = useCallback(async () => {
    setAutopilotLoading(true);
    try {
      const res = await fetch('/api/autopilot/discover');
      const data = await res.json();
      setTopics(prev => [...(data.topics || []), ...prev]);
    } catch {
      addToast('话题发现失败，请稍后重试');
    }
    setAutopilotLoading(false);
  }, [addToast]);

  const handleProcessAll = useCallback(async () => {
    setAutopilotProcessing(true);
    try {
      const res = await fetch('/api/autopilot/process-all', { method: 'POST' });
      const data = await res.json();
      setTopics(data.topics || []);
      if (data.topics) {
        data.topics.forEach((t: Topic) => handleTopicGenerated(t));
      }
    } catch {
      addToast('批量生成失败，请稍后重试');
    }
    setAutopilotProcessing(false);
  }, [handleTopicGenerated, addToast]);

  const handleProcessOne = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/autopilot/process/${id}`, { method: 'POST' });
      const data = await res.json();
      if (data.topic) {
        setTopics(prev => prev.map(t => t.id === id ? data.topic : t));
        handleTopicGenerated(data.topic);
      }
    } catch {
      addToast('任务处理失败，请稍后重试');
    }
  }, [handleTopicGenerated, addToast]);

  // Publish a completed topic
  const handlePublish = useCallback(async (topicId: string) => {
    try {
      const res = await fetch(`/api/agents/publish/${topicId}`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        fetchTopics();
        addToast('发布成功！', 'success');
      } else {
        addToast(data.error || '发布失败');
      }
    } catch {
      addToast('发布失败，请稍后重试');
    }
  }, [fetchTopics, addToast]);


  useEffect(() => {
    if (activeNav === 'automation') {
      fetchTopics();
      const interval = setInterval(fetchTopics, 5000);
      return () => clearInterval(interval);
    }
  }, [activeNav, fetchTopics]);

  const agentStates = useMemo(() => {
    const getAgentState = (agentName: string) => {
      const working = topics.some(t => t.agent === agentName && t.status === 'generating');
      return working ? 'working' : 'idle';
    };
    return [
      { type: 'analyst', state: getAgentState('analyst') },
      { type: 'hupu', state: getAgentState('hupu') },
      { type: 'creative', state: getAgentState('creative') },
      { type: 'media', state: getAgentState('media') }
    ];
  }, [topics]);

  const selectedSourcesList = useMemo(() => {
    const allArticles = sources.articles.map(s => ({ ...s, sourceType: 'article' as const, displayType: '文章' }));
    const allImages = sources.images.map(s => ({ ...s, sourceType: 'image' as const, displayType: '图片' }));
    const allVideos = sources.videos.map(s => ({ ...s, sourceType: 'video' as const, displayType: '视频' }));
    const allGames = sources.data.games.map(s => ({ ...s, sourceType: 'data' as const, displayType: '比赛' }));
    const allPlayers = sources.data.players.map(s => ({ ...s, sourceType: 'data' as const, displayType: '球员' }));
    const allTeams = sources.data.teams.map(s => ({ ...s, sourceType: 'data' as const, displayType: '球队' }));

    const all = [...allArticles, ...allImages, ...allVideos, ...allGames, ...allPlayers, ...allTeams];
    return all.filter(s => selectedSourceKeys.includes(`${s.sourceType}-${s.id}`));
  }, [sources, selectedSourceKeys]);
  const renderAutomationPage = () => (
    <div className="flex-1 flex gap-3 p-3 overflow-hidden">
      {/* Left Panel - Agent Roles */}
      <AgentVault 
        agentStates={agentStates} 
        selectedAgentId={selectedAgentId}
        onSelectAgent={(id) => setSelectedAgentId(id)}
      />

      {/* Center Panel - Autopilot Space (Stay active) */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#141414] rounded-2xl overflow-hidden border border-white/10">
        <AutopilotPanel onSelectAgent={(id) => setSelectedAgentId(id)} />
      </div>

      {/* Right Panel - Conditional: Agent Detail / Task List / Calendar */}
      <div className="w-[340px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden border border-white/10 shrink-0">
        {selectedAgentId ? (
          <AgentDetailPanel
            agentId={selectedAgentId}
            onClose={() => setSelectedAgentId(null)}
            onQueueTopic={handleQueueTopic}
          />
        ) : (
          <>
            {/* Tab Switcher */}
            <div className="flex border-b border-white/5">
              <button
                onClick={() => setRightPanelView('tasks')}
                className={`flex-1 py-2 text-[10px] font-medium transition-all ${
                  rightPanelView === 'tasks'
                    ? 'text-[#6680FF] border-b-2 border-[#6680FF]'
                    : 'text-[#666666] hover:text-white'
                }`}
              >
                <i className="ri-list-check-2 mr-1"></i>任务
              </button>
              <button
                onClick={() => setRightPanelView('calendar')}
                className={`flex-1 py-2 text-[10px] font-medium transition-all ${
                  rightPanelView === 'calendar'
                    ? 'text-[#6680FF] border-b-2 border-[#6680FF]'
                    : 'text-[#666666] hover:text-white'
                }`}
              >
                <i className="ri-calendar-line mr-1"></i>日历
              </button>
              <button
                onClick={() => setRightPanelView('insights')}
                className={`flex-1 py-2 text-[10px] font-medium transition-all ${
                  rightPanelView === 'insights'
                    ? 'text-[#F59E0B] border-b-2 border-[#F59E0B]'
                    : 'text-[#666666] hover:text-white'
                }`}
              >
                <i className="ri-lightbulb-flash-line mr-1"></i>洞察
              </button>
              <button
                onClick={() => setRightPanelView('gameday')}
                className={`flex-1 py-2 text-[10px] font-medium transition-all ${
                  rightPanelView === 'gameday'
                    ? 'text-[#FF6B35] border-b-2 border-[#FF6B35]'
                    : 'text-[#666666] hover:text-white'
                }`}
              >
                <i className="ri-basketball-line mr-1"></i>比赛日
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              {rightPanelView === 'tasks' ? (
                <TaskPanel
                  topics={topics}
                  loading={autopilotLoading}
                  processing={autopilotProcessing}
                  onDiscover={handleDiscover}
                  onProcessAll={handleProcessAll}
                  onProcessOne={handleProcessOne}
                  onQueueTopic={handleQueueTopic}
                  onPublish={handlePublish}
                />
              ) : rightPanelView === 'calendar' ? (
                <ContentCalendar />
              ) : rightPanelView === 'gameday' ? (
                <GameDayPanel />
              ) : (
                <InsightEngine />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  const renderWorkspacePage = () => (
    <div className="flex-1 flex gap-3 p-3 overflow-hidden">
      {/* Left Panel - Source Vault */}
      <SourceVault
        sources={sources}
        selectedSourceKeys={selectedSourceKeys}
        highlightedSourceKey={highlightedSourceId || undefined}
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

        {/* Contextual Source Bar */}
        {selectedSourceKeys.length > 0 && (
          <div className="px-6 py-3 border-t border-white/5">
            <div className="flex flex-wrap gap-2">
              {selectedSourcesList.map(source => (
                <div
                  key={`${source.sourceType}-${source.id}`}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1A1A1A] rounded-xl group transition-all hover:bg-[#202020] border border-white/5"
                >
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-medium ${
                    source.sourceType === 'data' ? 'bg-[#6680FF]/10 text-[#6680FF]' : 'bg-[#333333] text-[#A0A0A0]'
                  }`}>
                    {source.displayType}
                  </span>
                  <span className="text-[10px] text-[#A0A0A0] max-w-[150px] truncate">
                    {source.sourceType === 'article' || source.sourceType === 'image' || source.sourceType === 'video'
                      ? `${source.platform}: ${source.title}`
                      : source.title}
                  </span>
                  <button
                    onClick={() => handleSourceSelect(source.id, source.sourceType)}
                    className="w-4 h-4 flex items-center justify-center text-[#666666] hover:text-white transition-colors ml-0.5"
                  >
                    <i className="ri-close-line text-xs"></i>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {centerMode === 'chat' ? (
            <ChatPanel
              selectedSourceCount={selectedSourceKeys.length}
              selectedSourceKeys={selectedSourceKeys}
              sources={sources}
              onSourceSelect={handleSourceSelect}
              onPushToStudio={handlePushToStudio}
              onCitationHover={handleCitationHover}
            />
          ) : (
            <WorkflowCanvas
              onNodeClick={(node) => console.log('Node:', node)}
              onSave={handleWorkflowSave}
              onLoad={handleWorkflowLoad}
              onGenerate={handleWorkflowGenerate}
            />
          )}
        </div>
      </div>

      {/* Right Panel - Studio */}
      <StudioPanel
        selectedSourceCount={selectedSourceKeys.length}
        onGenerate={handleGenerate}
        outputs={outputs}
        generating={generating}
        onDropCard={handleDropCard}
        onRegenerate={handleRegenerate}
      />
    </div>
  );

  return (
    <div className="flex flex-col h-screen bg-[#0A0A0A] text-white/90 font-sans overflow-hidden">
      <TopNav activeNav={activeNav} onNavChange={setActiveNav} />
      <div className="flex flex-1 overflow-hidden">
        {activeNav === 'workspace' ? renderWorkspacePage() : renderAutomationPage()}
      </div>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default App;
