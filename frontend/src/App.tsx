import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { Node, Edge } from '@xyflow/react';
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
import { generateArticle } from './services/api';
import './styles.css';

interface PodcastBrandSettings {
  showName: string;
  hostAName: string;
  hostBName: string;
}

interface GenerateConfig {
  style?: string;
  team?: string;
  voiceStyle?: string;
  duration?: string;
  voiceA?: string;
  voiceB?: string;
  language?: string;
  additionalInstructions?: string;
  content?: string;
  showName?: string;
  hostAName?: string;
  hostBName?: string;
  // Image generation specific
  imageType?: 'infographic' | 'poster';
  imageModel?: 'wanx' | 'nano-banana';
}

const PODCAST_SETTINGS_STORAGE_KEY = 'podcast_brand_settings';
const DEFAULT_PODCAST_SETTINGS: PodcastBrandSettings = {
  showName: 'Talk NBA',
  hostAName: '妮娜',
  hostBName: '凯恩',
};

const App: React.FC = () => {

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
  const [nodes, setNodes] = useState<any[]>([]);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generationStatus, setGenerationStatus] = useState<{ phase: string; message: string } | null>(null);
  const [highlightedSourceId, setHighlightedSourceId] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<'workspace' | 'automation'>('workspace');
  const [centerMode, setCenterMode] = useState<'chat' | 'workflow'>('chat');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [studioModalType, setStudioModalType] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [podcastSettings, setPodcastSettings] = useState<PodcastBrandSettings>(DEFAULT_PODCAST_SETTINGS);

  // Autopilot States
  const [topics, setTopics] = useState<Topic[]>([]);
  const [autopilotLoading, setAutopilotLoading] = useState(false);
  const [autopilotProcessing, setAutopilotProcessing] = useState(false);
  const [rightPanelView, setRightPanelView] = useState<'tasks' | 'calendar' | 'insights' | 'gameday'>('tasks');

  useEffect(() => {
    try {
      const stored = localStorage.getItem(PODCAST_SETTINGS_STORAGE_KEY);
      if (!stored) return;
      const parsed = JSON.parse(stored) as Partial<PodcastBrandSettings>;
      setPodcastSettings({
        showName: parsed.showName?.trim() || DEFAULT_PODCAST_SETTINGS.showName,
        hostAName: parsed.hostAName?.trim() || DEFAULT_PODCAST_SETTINGS.hostAName,
        hostBName: parsed.hostBName?.trim() || DEFAULT_PODCAST_SETTINGS.hostBName,
      });
    } catch {
      // ignore invalid local storage
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadSources = async (retries = 3, delayMs = 1000) => {
      for (let attempt = 0; attempt < retries; attempt++) {
        try {
          const res = await fetch('/api/sources');
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (!cancelled) {
            setSources({
              articles: data.articles || [],
              images: data.images || [],
              videos: data.videos || [],
              data: data.data || { games: [], players: [], teams: [] }
            });
          }
          return;
        } catch {
          if (attempt < retries - 1) {
            await new Promise(r => setTimeout(r, delayMs * (attempt + 1)));
          }
        }
      }
      if (!cancelled) addToast('内容库加载失败，请检查网络连接后刷新页面');
    };
    loadSources();
    return () => { cancelled = true; };
  }, [addToast]);

  const handleSourceSelect = useCallback((id: string | number, type: SourceType) => {
    const key = `${type}-${id}`;
    setSelectedSourceKeys(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  }, []);

  const handleSourceDrag = useCallback(() => {}, []);

  const handleGenerate = useCallback(async (
    type: string,
    config: GenerateConfig
  ) => {
    const manualPodcastContent = config.content?.trim() || '';
    if (type !== 'podcast' && selectedSourceKeys.length === 0) return;
    if (type === 'podcast' && !manualPodcastContent && selectedSourceKeys.length === 0) return;

    setGenerating(true);
    setGenerationStatus({ phase: 'starting', message: '准备生成...' });
    try {
      if (type === 'article') {
        setGenerationStatus({ phase: 'generating', message: '正在生成文章...' });
        const articleIds = selectedSourceKeys
          .filter(k => k.startsWith('article-'))
          .map(k => k.split('-')[1]);
        const article = await generateArticle(articleIds, config.style || 'default');

        const position = {
          x: 400 + Math.random() * 100,
          y: 150 + nodes.length * 100
        };

        const newNode = {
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
      } else if (type === 'image') {
        // AI-powered image generation using DashScope wanx or Nano Banana
        setGenerationStatus({ phase: 'prompt', message: `正在生成${config.imageType === 'infographic' ? '信息图' : '海报'}设计提示词...` });

        const genRes = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sources: selectedSourceKeys,
            style: config.style,
            type: 'image',
            platform: config.style || 'xiaohongshu',
            imageType: config.imageType || 'infographic',
            imageModel: config.imageModel || 'nano-banana',
            instructions: config.additionalInstructions || '',
          }),
        });

        if (!genRes.ok) {
          throw new Error('Image generation failed');
        }

        setGenerationStatus({ phase: 'image', message: `正在生成${config.imageType === 'infographic' ? '信息图' : '海报'}图像...` });
        const imageData = await genRes.json();

        const platformLabels: Record<string, string> = {
          xiaohongshu: '小红书',
          x: 'X/Twitter',
          douyin: '抖音',
          weibo: '微博',
        };

        const imageTypeLabel = config.imageType === 'infographic' ? '信息图' : '海报';

        const newOutput: Output = {
          id: Date.now(),
          title: imageData.title || `${platformLabels[config.style || 'xiaohongshu'] || '小红书'} ${imageTypeLabel}`,
          sources: `${selectedSourceKeys.length} 个来源`,
          time: '刚刚',
          type: 'image',
          url: imageData.imageUrl,
          content: imageData.prompt,
          imageType: config.imageType || 'infographic',
        };

        setOutputs(prev => [newOutput, ...prev]);
      } else if (type === 'podcast') {
        let script = manualPodcastContent;
        let sourcesLabel = '手动输入';
        let title = '播客';

        if (!script) {
          setGenerationStatus({ phase: 'script', message: '正在生成播客脚本...' });
          const scriptRes = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sources: selectedSourceKeys,
              style: config.style || 'debate',
              type: 'podcast',
              language: config.language || '中文',
              duration: config.duration || 'long',
              instructions: config.additionalInstructions || '',
              showName: config.showName || podcastSettings.showName,
              hostAName: config.hostAName || podcastSettings.hostAName,
              hostBName: config.hostBName || podcastSettings.hostBName,
            }),
          });

          if (!scriptRes.ok) {
            setGenerationStatus(null);
            const newOutput: Output = {
              id: Date.now(),
              title: '播客 - 功能开发中',
              sources: `${selectedSourceKeys.length} 个来源`,
              time: '刚刚',
              type: 'podcast',
            };
            setOutputs(prev => [newOutput, ...prev]);
            return;
          }

          const scriptData = await scriptRes.json();
          script = scriptData.content || '';
          sourcesLabel = `${selectedSourceKeys.length} 个来源`;
          title = `播客 - ${config.style || '辩论'}`;
        } else {
          const firstLine = script
            .split('\n')
            .map(line => line.trim())
            .find(Boolean) || '';
          title = firstLine
            .replace(/^[^:：]{1,12}[:：]\s*/, '')
            .slice(0, 24) || '播客';
        }

        try {
          setGenerationStatus({ phase: 'tts', message: '正在合成音频...' });
          const ttsRes = await fetch('/api/tts/script', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              script,
              maleVoice: config.voiceB || 'zh_male_m191_uranus_bigtts',
              femaleVoice: config.voiceA || 'zh_female_shuangkuaisisi_emo_v2_mars_bigtts',
              showName: config.showName || podcastSettings.showName,
              hostAName: config.hostAName || podcastSettings.hostAName,
              hostBName: config.hostBName || podcastSettings.hostBName,
              format: 'mp3',
              provider: 'doubao',
            }),
          });

          if (ttsRes.ok) {
            const ttsData = await ttsRes.json();
            const audioUrl = ttsData.audioUrl || '';

            const newOutput: Output = {
              id: Date.now(),
              title,
              sources: sourcesLabel,
              time: '刚刚',
              type: 'podcast',
              url: audioUrl,
              content: script,
            };

            setOutputs(prev => [newOutput, ...prev]);
          } else {
            const newOutput: Output = {
              id: Date.now(),
              title: `${title} - 脚本`,
              sources: sourcesLabel,
              time: '刚刚',
              type: 'podcast',
              content: script,
            };
            setOutputs(prev => [newOutput, ...prev]);
          }
        } catch {
          const newOutput: Output = {
            id: Date.now(),
            title: `${title} - 脚本`,
            sources: sourcesLabel,
            time: '刚刚',
            type: 'podcast',
            content: script,
          };
          setOutputs(prev => [newOutput, ...prev]);
        }
      } else if (type === 'video') {
        // AI-powered video generation using DashScope wanx2.1-t2v
        setGenerationStatus({ phase: 'script', message: '正在生成视频内容描述...' });

        const videoRes = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sources: selectedSourceKeys,
            style: config.style,
            type: 'video',
            platform: config.style || 'douyin',
            duration: config.duration || 'default',
            instructions: config.additionalInstructions || '',
          }),
        });

        if (!videoRes.ok) {
          throw new Error('Video generation failed');
        }

        setGenerationStatus({ phase: 'video', message: '正在生成视频...' });
        const videoData = await videoRes.json();

        const presetLabels: Record<string, string> = { douyin: '抖音', x: 'X/Twitter', weibo: '微博' };
        const newOutput: Output = {
          id: Date.now(),
          title: videoData.title || `短视频 - ${presetLabels[config.style || 'douyin'] || '抖音'}`,
          sources: `${selectedSourceKeys.length} 个来源`,
          time: '刚刚',
          type: 'video',
          content: videoData.script || videoData.prompt,
          url: videoData.videoUrl,
        };
        setOutputs(prev => [newOutput, ...prev]);
      }
    } catch (error) {
      console.error('Generation error:', error);
      if (type === 'podcast') {
        const newOutput: Output = {
          id: Date.now(),
          title: `播客 - ${config.style || '辩论'}`,
          sources: `${selectedSourceKeys.length} 个来源`,
          time: '刚刚',
          type: 'podcast',
          content: '生成失败，请稍后重试',
        };
        setOutputs(prev => [newOutput, ...prev]);
      }
      addToast('生成失败，请稍后重试');
    }

    setGenerating(false);
    setGenerationStatus(null);
  }, [selectedSourceKeys, sources.articles, addToast, podcastSettings]);

  const persistPodcastSettings = useCallback((nextSettings: PodcastBrandSettings, silent = false) => {
    const normalized = {
      showName: nextSettings.showName.trim() || DEFAULT_PODCAST_SETTINGS.showName,
      hostAName: nextSettings.hostAName.trim() || DEFAULT_PODCAST_SETTINGS.hostAName,
      hostBName: nextSettings.hostBName.trim() || DEFAULT_PODCAST_SETTINGS.hostBName,
    };
    setPodcastSettings(normalized);
    localStorage.setItem(PODCAST_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    if (!silent) {
      addToast('播客设置已保存', 'success');
    }
  }, [addToast]);

  const handleApplyPodcastSettings = useCallback((nextSettings: PodcastBrandSettings) => {
    persistPodcastSettings(nextSettings, true);
  }, [persistPodcastSettings]);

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

  // Workflow save/load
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

  const handleTopicGenerated = useCallback((topic: { id: string; title: string; status: string; outputType?: string; result?: { content: string; imageDataUrl?: string; videoUrl?: string; hostAAudio?: string; hostBAudio?: string } }) => {
    if (topic.status === 'completed' && topic.result) {
      const outputType = topic.outputType || 'article';
      let outputTitle = topic.title;
      let outputTypeLabel = 'article';
      let outputUrl = '';

      if (outputType === 'image' || outputType === 'poster') {
        outputTypeLabel = 'image';
        outputUrl = topic.result.imageDataUrl || '';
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

      {/* Center Panel - Autopilot Space */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#141414] rounded-2xl overflow-hidden border border-white/10">
        <AutopilotPanel onSelectAgent={(id) => setSelectedAgentId(id)} />
      </div>

      {/* Right Panel - Conditional: Agent Detail / Task List / Calendar */}
      <div className="w-[340px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
        {selectedAgentId ? (
          <AgentDetailPanel
            agentId={selectedAgentId}
            onClose={() => setSelectedAgentId(null)}
            onQueueTopic={handleQueueTopic}
          />
        ) : (
          <>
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
      <div className="flex-1 flex flex-col min-w-0 bg-[#141414] rounded-2xl overflow-hidden border border-white/10">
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
              podcastSettings={podcastSettings}
              onSourceSelect={handleSourceSelect}
              onPushToStudio={handlePushToStudio}
              onCitationHover={handleCitationHover}
              onOpenStudioModal={(type) => setStudioModalType(type)}
            />
          ) : (
            <WorkflowCanvas
              onSave={handleWorkflowSave}
              onLoad={handleWorkflowLoad}
              selectedSourceKeys={selectedSourceKeys}
              sources={sources}
              podcastSettings={podcastSettings}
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
        generationStatus={generationStatus}
        podcastSettings={podcastSettings}
        onPodcastSettingsChange={handleApplyPodcastSettings}
        onDropCard={handleDropCard}
        onRegenerate={handleRegenerate}
        modalType={studioModalType}
        onModalClose={() => setStudioModalType(null)}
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
