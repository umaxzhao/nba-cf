import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage, SourceType, ArticleSource, ImageSource, VideoSource, GameDataSource, PlayerDataSource, TeamDataSource, AgentType, GenerativeCard, Citation } from '../../types';
import { chatStream, generatePodcastTTS, getTTsVoices } from '../../services/api';

// 本地 GenerateConfig 类型
interface LocalGenerateConfig {
  style?: string;
  ratio?: string;
  duration?: string;
  voiceA?: string;
  voiceB?: string;
  showName?: string;
  hostAName?: string;
  hostBName?: string;
  content?: string;
}
import AgentSelector from '../AgentSelector';
import GenerativeCardView from '../GenerativeCard';
import CitationBadge from '../Citation';
import PixelAvatar from '../PixelAvatar';
import SessionSelector from '../SessionSelector/SessionSelector';
import { useVoiceCopilot } from '../../hooks/useVoiceCopilot';

interface ChatPanelProps {
  selectedSourceCount: number;
  selectedSourceKeys: string[];
  sources: {
    articles: ArticleSource[];
    images: ImageSource[];
    videos: VideoSource[];
    data: {
      games: GameDataSource[];
      players: PlayerDataSource[];
      teams: TeamDataSource[];
    };
  };
  onSourceSelect: (id: string | number, type: SourceType) => void;
  onPushToStudio?: (card: GenerativeCard) => void;
  onCitationHover?: (citation: Citation | null) => void;
  onOpenStudioModal?: (type: 'article' | 'poster' | 'video' | 'podcast') => void;
  podcastSettings: {
    showName: string;
    hostAName: string;
    hostBName: string;
  };
}

const GENERATE_TYPES: { value: 'article' | 'poster' | 'video' | 'podcast'; label: string; icon: string; color: string }[] = [
  { value: 'article', label: '文章', icon: 'ri-article-line', color: '#6680FF' },
  { value: 'poster', label: '海报', icon: 'ri-image-line', color: '#FF6B35' },
  { value: 'video', label: '视频', icon: 'ri-video-line', color: '#A78BFA' },
  { value: 'podcast', label: '播客', icon: 'ri-mic-line', color: '#10B981' },
];

// Poster ratio options
const POSTER_RATIOS = [
  { value: '1:1', label: '1:1 方屏' },
  { value: '9:16', label: '9:16 竖屏' },
  { value: '16:9', label: '16:9 横屏' },
  { value: '4:3', label: '4:3 传统' },
];

// Video duration options
const VIDEO_DURATIONS = [
  { value: '15s', label: '15秒' },
  { value: '30s', label: '30秒' },
  { value: '60s', label: '60秒' },
];

function parseMessageContent(rawText: string, sourceList: { id: string | number; sourceType: string; title: string }[]): { text: string; cards: GenerativeCard[]; citations: Citation[] } {
  const cards: GenerativeCard[] = [];
  const citations: Citation[] = [];

  // Extract cards
  const cardRegex = /```card\n([\s\S]*?)```/g;
  let cardMatch;
  while ((cardMatch = cardRegex.exec(rawText)) !== null) {
    try {
      cards.push(JSON.parse(cardMatch[1].trim()));
    } catch { /* skip */ }
  }

  // Remove card blocks from text
  let cleanText = rawText.replace(/```card\n[\s\S]*?```/g, '').trim();

  // Extract citations [1], [2], etc. and map to actual sources
  const citationRegex = /\[(\d+)\]/g;
  let citeMatch;
  const seen = new Set<number>();
  while ((citeMatch = citationRegex.exec(cleanText)) !== null) {
    const idx = parseInt(citeMatch[1]);
    if (!seen.has(idx)) {
      seen.add(idx);
      // Map citation index to actual source (1-based index from AI response)
      const source = sourceList[idx - 1];
      citations.push({
        index: idx,
        sourceId: source?.id ?? '',
        sourceType: (source?.sourceType ?? 'article') as SourceType,
        text: source?.title ?? `来源 ${idx}`
      });
    }
  }

  return { text: cleanText, cards, citations };
}

const STORAGE_KEY = 'nba-cf-chat-messages';
const WELCOME_MSG: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: '您好！我是 NBA Bot。选择左侧资料后开始对话，我可以分析比赛数据、生成内容或回答篮球相关问题。',
  timestamp: Date.now()
};

const ChatPanel: React.FC<ChatPanelProps> = ({
  selectedSourceCount,
  selectedSourceKeys,
  sources,
  onPushToStudio,
  onCitationHover,
  onOpenStudioModal,
  podcastSettings
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Reset any stale audioGenerating state from localStorage
          return parsed.map(m => ({ ...m, audioGenerating: false, audioError: '' }));
        }
      }
    } catch { /* ignore */ }
    return [WELCOME_MSG];
  });
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingCards, setStreamingCards] = useState<GenerativeCard[]>([]);
  const [agent, setAgent] = useState<AgentType>('analyst');
  const [podcastSpeakers, setPodcastSpeakers] = useState(2);
  const [podcastVoices, setPodcastVoices] = useState<{ male: string; female: string }>({
    male: 'zh_male_m191_uranus_bigtts',
    female: 'zh_female_shuangkuaisisi_emo_v2_mars_bigtts',
  });
  const [doubaoVoices, setDoubaoVoices] = useState<Array<{ id: string; name: string; description: string; gender: 'male' | 'female' }>>([]);
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);
  const [voiceSelectorMessageId, setVoiceSelectorMessageId] = useState<string | null>(null);
  const [voiceSelectorMessageContent, setVoiceSelectorMessageContent] = useState<string>('');
  const [openDropdown, setOpenDropdown] = useState<'male' | 'female' | null>(null);
  const [promptDropdown, setPromptDropdown] = useState<string | null>(null);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [historyDraft, setHistoryDraft] = useState('');
  const [generateType, setGenerateType] = useState<'chat' | 'article' | 'poster' | 'video' | 'podcast'>('chat');
  const [posterRatio, setPosterRatio] = useState('1:1');
  const [posterStyle] = useState('xiaohongshu');
  const [videoDuration, setVideoDuration] = useState('30s');
  const [videoPreset] = useState('dynamic');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingTextRef = useRef('');
  const abortControllerRef = useRef<AbortController | null>(null);

  const voiceCopilot = useVoiceCopilot();

  // Fetch available TTS voices on mount
  useEffect(() => {
    getTTsVoices().then(res => {
      if (res?.doubao) setDoubaoVoices(res.doubao);
    }).catch(() => {});
  }, []);

  // Cleanup voice resources on unmount
  useEffect(() => {
    return () => voiceCopilot.cleanup();
  }, [voiceCopilot]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, streamingCards]);

  // Persist messages to localStorage + server session
  useEffect(() => {
    if (messages.length === 1 && messages[0].id === 'welcome') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch { /* quota exceeded or private mode */ }

    // Also save to server if we have a session
    if (currentSessionId) {
      const timer = setTimeout(() => {
        fetch(`/api/chat-sessions/${currentSessionId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages, sourceIds: selectedSourceKeys }),
        }).catch(() => {});
      }, 2000); // debounce 2s
      return () => clearTimeout(timer);
    }
  }, [messages, currentSessionId, selectedSourceKeys]);

  const selectedSourcesList = React.useMemo(() => {
    const allArticles = sources.articles.map(s => ({ ...s, sourceType: 'article' as const, displayType: '文章' }));
    const allImages = sources.images.map(s => ({ ...s, sourceType: 'image' as const, displayType: '图片' }));
    const allVideos = sources.videos.map(s => ({ ...s, sourceType: 'video' as const, displayType: '视频' }));
    const allGames = sources.data.games.map(s => ({ ...s, sourceType: 'data' as const, displayType: '比赛' }));
    const allPlayers = sources.data.players.map(s => ({ ...s, sourceType: 'data' as const, displayType: '球员' }));
    const allTeams = sources.data.teams.map(s => ({ ...s, sourceType: 'data' as const, displayType: '球队' }));

    const all = [...allArticles, ...allImages, ...allVideos, ...allGames, ...allPlayers, ...allTeams];
    return all.filter(s => selectedSourceKeys.includes(`${s.sourceType}-${s.id}`));
  }, [sources, selectedSourceKeys]);

  const agentStyleMap: Record<AgentType, string> = {
    analyst: 'espn',
    hupu: 'hupu',
    creative: 'viral',
    media: 'media'
  };

  const handleSendInternal = useCallback(async (text: string) => {
    if (!text.trim() || streaming) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
      agent
    };
    setMessages(prev => [...prev, userMessage]);
    setHistoryIndex(-1);
    setHistoryDraft('');
    setInputValue('');
    setStreaming(true);
    setStreamingText('');
    setStreamingCards([]);
    streamingTextRef.current = '';

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const articleIds = selectedSourceKeys
        .filter(k => k.startsWith('article-'))
        .map(k => k.slice('article-'.length));

      await chatStream(text, articleIds, agentStyleMap[agent], (chunk) => {
        setStreamingText(prev => prev + chunk);
        streamingTextRef.current += chunk;
      }, controller.signal, {
        showName: podcastSettings.showName,
        hostAName: podcastSettings.hostAName,
        hostBName: podcastSettings.hostBName,
      });

      // Parse final message for cards and citations
      const finalText = streamingTextRef.current;
      const parsed = parseMessageContent(finalText, selectedSourcesList);
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: parsed.text || finalText,
        cards: parsed.cards,
        citations: parsed.citations,
        timestamp: Date.now(),
        agent,
      };
      setMessages(prev => [...prev, assistantMessage]);

      // If voice mode was used, speak the response
      if (voiceCopilot.lastCommand) {
        voiceCopilot.speak(parsed.text || finalText);
      }

      setStreamingText('');
      setStreamingCards([]);
    } catch (error) {
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: '抱歉，连接服务器时出现错误。',
        timestamp: Date.now()
      }]);
      setStreamingText('');
    }

    setStreaming(false);
  }, [streaming, agent, selectedSourceKeys, selectedSourcesList, voiceCopilot, podcastSettings]);

  const handleSend = async () => {
    if (!inputValue.trim() || streaming) return;

    // 如果选择非对话类型，调用相应的生成功能
    if (generateType !== 'chat' && onOpenStudioModal) {
      const config: LocalGenerateConfig = {};

      if (generateType === 'poster') {
        config.style = posterStyle;
        config.ratio = posterRatio;
      } else if (generateType === 'video') {
        config.duration = videoDuration;
        config.style = videoPreset;
      } else if (generateType === 'podcast') {
        config.content = inputValue.trim();
        config.voiceA = podcastVoices.female;
        config.voiceB = podcastVoices.male;
        config.showName = podcastSettings.showName;
        config.hostAName = podcastSettings.hostAName;
        config.hostBName = podcastSettings.hostBName;
      } else if (generateType === 'article') {
        config.style = 'default';
      }

      // 打开 Studio Modal 进行生成
      onOpenStudioModal(generateType);
      return;
    }

    // 对话模式
    await handleSendInternal(inputValue);
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreaming(false);
    // Commit whatever text we have as the response
    if (streamingTextRef.current) {
      const finalText = streamingTextRef.current;
      const parsed = parseMessageContent(finalText, selectedSourcesList);
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: parsed.text || finalText,
        cards: parsed.cards,
        citations: parsed.citations,
        timestamp: Date.now(),
        agent,
      }]);
    }
    setStreamingText('');
    setStreamingCards([]);
  };

  // Auto-send when voice command is finalized
  const lastVoiceTimestamp = voiceCopilot.lastCommand?.timestamp;
  useEffect(() => {
    if (lastVoiceTimestamp && voiceCopilot.lastCommand?.text) {
      const text = voiceCopilot.lastCommand.text.trim();
      if (text && !streaming) {
        handleSendInternal(text);
      }
    }
  }, [lastVoiceTimestamp]);

  // Session management
  const handleNewSession = async () => {
    try {
      const res = await fetch('/api/chat-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent, sourceIds: selectedSourceKeys }),
      });
      const data = await res.json();
      if (data.id) {
        setCurrentSessionId(data.id);
        setMessages([WELCOME_MSG]);
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Fallback: just clear local messages
      setMessages([WELCOME_MSG]);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const handleSelectSession = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/chat-sessions/${sessionId}`);
      const data = await res.json();
      if (data.session) {
        setCurrentSessionId(sessionId);
        const loadedMessages = data.session.messages as ChatMessage[];
        if (loadedMessages && loadedMessages.length > 0) {
          // Reset any stale audioGenerating state
          const cleaned = loadedMessages.map(m => ({ ...m, audioGenerating: false, audioError: '' }));
          setMessages(cleaned);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
        } else {
          setMessages([WELCOME_MSG]);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleClearChat = () => {
    handleNewSession();
  };

  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [pausedId, setPausedId] = useState<string | null>(null);

  const handlePushToStudio = useCallback((card: GenerativeCard) => {
    onPushToStudio?.(card);
  }, [onPushToStudio]);

  const handleGenerateSpeech = useCallback((messageId: string, content: string) => {
    // If already speaking this message, stop it
    if (speakingId === messageId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      setPausedId(null);
      return;
    }

    // If paused, resume
    if (pausedId === messageId) {
      window.speechSynthesis.resume();
      setPausedId(null);
      return;
    }

    // Stop any current speech
    window.speechSynthesis.cancel();
    setPausedId(null);

    // Strip markdown and citation markers for cleaner speech
    const cleanText = content
      .replace(/#+\s/g, '')
      .replace(/\*\*/g, '')
      .replace(/\*/g, '')
      .replace(/\[(\d+)\]/g, '')
      .replace(/```[\s\S]*?```/g, '')
      .trim();

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'zh-CN';
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    // Try to pick a Chinese voice
    const voices = window.speechSynthesis.getVoices();
    const zhVoice = voices.find(v => v.lang.startsWith('zh'));
    if (zhVoice) utterance.voice = zhVoice;

    utterance.onstart = () => setSpeakingId(messageId);
    utterance.onend = () => {
      setSpeakingId(null);
      setPausedId(null);
    };
    utterance.onerror = () => {
      setSpeakingId(null);
      setPausedId(null);
    };

    setSpeakingId(messageId);
    window.speechSynthesis.speak(utterance);
  }, [speakingId, pausedId]);

  const handlePauseSpeech = useCallback((messageId: string) => {
    window.speechSynthesis.pause();
    setPausedId(messageId);
    setSpeakingId(null);
  }, []);

  const handleGeneratePodcast = useCallback(async (messageId: string, content: string, voices?: { male: string; female: string; speakers: number }) => {
    setMessages(prev => prev.map(m =>
      m.id === messageId ? { ...m, audioGenerating: true, audioError: '' } : m
    ));

    const selectedVoices = voices || podcastVoices;

    try {
      // Pass content as-is — the /api/tts/script endpoint detects speaker labels
      // and reads verbatim. Only strip citations [1] since they're not part of the script.
      const cleanText = content.replace(/\[(\d+)\]/g, '').trim();

      if (!cleanText) {
        throw new Error('No content to generate audio from');
      }

      console.log('[ChatPanel] Generating podcast TTS with:', {
        hostAVoice: selectedVoices.male,
        hostBVoice: selectedVoices.female,
        textLength: cleanText.length,
      });

      const result = await generatePodcastTTS(cleanText, {
        maleVoice: selectedVoices.male,
        femaleVoice: selectedVoices.female,
        showName: podcastSettings.showName,
        hostAName: podcastSettings.hostAName,
        hostBName: podcastSettings.hostBName,
        format: 'mp3',
      });

      console.log('[ChatPanel] TTS result:', result);

      if (result?.audioUrl) {
        setMessages(prev => prev.map(m =>
          m.id === messageId ? { ...m, audioUrl: result.audioUrl, audioGenerating: false, audioError: '' } : m
        ));
      } else {
        throw new Error('No audio URL returned');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[ChatPanel] Podcast TTS generation failed:', error);
      setMessages(prev => prev.map(m =>
        m.id === messageId ? { ...m, audioGenerating: false, audioError: errorMsg } : m
      ));
    }
  }, [podcastVoices, podcastSettings]);

  const renderMessageContent = (msg: ChatMessage) => {
    const parts: React.ReactNode[] = [];

    if (msg.role === 'user') {
      parts.push(<span key="text">{msg.content}</span>);
    } else {
      // Render text with citation badges using ReactMarkdown
      const citationRegex = /\[(\d+)\]/g;
      const citationIndices: { index: number; matchIndex: number; length: number }[] = [];
      let match;

      while ((match = citationRegex.exec(msg.content)) !== null) {
        citationIndices.push({
          index: parseInt(match[1]),
          matchIndex: match.index,
          length: match[0].length
        });
      }

      const MarkdownContent = () => (
        <ReactMarkdown remarkPlugins={[remarkGfm]}>
          {msg.content}
        </ReactMarkdown>
      );

      // Render citations as floating badges near their positions
      const citationBadges = citationIndices.map((cite) => {
        const citation = msg.citations?.find(c => c.index === cite.index);
        return (
          <span
            key={`cite-${cite.matchIndex}`}
            className="inline-flex ml-0.5 align-top"
          >
            <CitationBadge
              citation={citation || { index: cite.index, sourceId: '', sourceType: 'article' as const, text: '' }}
              onHover={onCitationHover}
            />
          </span>
        );
      });

      parts.push(
        <div key="markdown" className="relative">
          <MarkdownContent />
          {citationBadges}
        </div>
      );
    }

    // Render cards
    if (msg.cards && msg.cards.length > 0) {
      msg.cards.forEach((card, idx) => {
        parts.push(
          <GenerativeCardView
            key={`card-${idx}`}
            card={card}
            onPushToStudio={handlePushToStudio}
          />
        );
      });
    }

    return parts;
  };

  const agentColor: Record<AgentType, string> = {
    analyst: '#6680FF',
    hupu: '#FF6B35',
    creative: '#A78BFA',
    media: '#10B981'
  };

  /**
   * Render streaming text with real-time citation badges.
   * Parses [1], [2] markers from accumulated text and replaces
   * them with clickable CitationBadge components.
   */
  const renderStreamingText = (text: string) => {
    if (!text) return null;

    const regex = /\[(\d+)\]/g;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      // Add text before the citation
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index));
      }

      // Add citation badge
      const idx = parseInt(match[1]);
      const source = selectedSourcesList[idx - 1];
      parts.push(
        <CitationBadge
          key={`stream-cite-${match.index}`}
          citation={{
            index: idx,
            sourceId: source?.id?.toString() ?? '',
            sourceType: (source?.sourceType ?? 'article') as SourceType,
            text: source?.title ?? `来源 ${idx}`
          }}
          onHover={onCitationHover}
        />
      );

      lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }

    return parts;
  };

  // Whether the last assistant message has completed (not streaming)
  const lastMsg = messages[messages.length - 1];
  const showGenerateBar = !streaming && lastMsg?.role === 'assistant' && lastMsg?.id !== 'welcome';

  return (
    <div className="flex flex-col h-full">
      {/* Agent Selector */}
      <div className="px-6 py-3 border-b border-white/5">
        <AgentSelector selectedAgent={agent} onAgentChange={setAgent} />
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
        <div className="max-w-2xl mx-auto space-y-5">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 overflow-hidden ${
                msg.role === 'user' ? 'bg-[#6680FF]' : 'bg-[#1A1A1A]'
              }`}>
                {msg.role === 'user' ? (
                  <i className="ri-user-line text-white text-sm"></i>
                ) : (
                  <PixelAvatar agentType={msg.agent ?? agent} state="idle" size={32} />
                )}
              </div>
              <div className={`max-w-[75%] ${msg.role === 'user' ? 'text-right' : ''}`}>
                {msg.agent && msg.role === 'assistant' && (
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-[9px] text-[#666666]" style={{ color: agentColor[msg.agent] }}>
                      {msg.agent === 'analyst' ? '数据分析师' : msg.agent === 'hupu' ? '资深球迷' : msg.agent === 'creative' ? '设计狮' : '媒体记者'}
                    </span>
                  </div>
                )}
                <div className={`text-sm leading-relaxed ${
                  msg.role === 'user' ? 'text-white whitespace-pre-wrap' : 'text-[#A0A0A0] markdown-body'
                }`}>
                  {renderMessageContent(msg)}
                </div>
                {msg.role === 'assistant' && (
                  <div className="mt-1 flex items-center gap-2">
                    <button
                      onClick={() => navigator.clipboard?.writeText(msg.content)}
                      className="text-[9px] text-[#444] hover:text-[#888] transition-colors"
                      title="复制内容"
                    >
                      <i className="ri-file-copy-line mr-0.5"></i>复制
                    </button>
                    {msg.audioGenerating ? (
                      <span className="text-[9px] text-[#666666]">
                        <i className="ri-loader-4-line animate-spin mr-0.5"></i>音频生成中...
                      </span>
                    ) : msg.audioError ? (
                      <span className="text-[9px] text-red-400 flex items-center gap-1">
                        <i className="ri-error-warning-line mr-0.5"></i>生成失败
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setVoiceSelectorMessageId(msg.id);
                            setVoiceSelectorMessageContent(msg.content);
                            setShowVoiceSelector(true);
                          }}
                          className="text-red-400 hover:text-red-300 underline"
                        >
                          重试
                        </button>
                      </span>
                    ) : msg.audioUrl ? (
                      <>
                        <audio
                          src={msg.audioUrl}
                          controls
                          className="h-7 rounded-lg my-1 max-w-[250px]"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const a = document.createElement('a');
                            a.href = msg.audioUrl || '';
                            a.download = `播客-${msg.id}.mp3`;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                          }}
                          className="text-[9px] text-[#6680FF] hover:text-[#8899FF] transition-colors flex items-center gap-0.5"
                          title="下载音频"
                        >
                          <i className="ri-download-line"></i>下载
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setVoiceSelectorMessageId(msg.id);
                            setVoiceSelectorMessageContent(msg.content);
                            setShowVoiceSelector(true);
                          }}
                          className="text-[9px] text-[#10B981] hover:text-[#34D399] transition-colors flex items-center gap-0.5"
                          title="重新生成"
                        >
                          <i className="ri-refresh-line"></i>重新生成
                        </button>
                      </>
                    ) : (
                      <>
                        {speakingId === msg.id ? (
                          <button
                            onClick={() => handlePauseSpeech(msg.id)}
                            className="text-[9px] text-[#6680FF] hover:text-[#8899FF] transition-colors flex items-center gap-0.5"
                            title="暂停"
                          >
                            <i className="ri-pause-fill"></i>暂停
                          </button>
                        ) : pausedId === msg.id ? (
                          <button
                            onClick={() => handleGenerateSpeech(msg.id, msg.content)}
                            className="text-[9px] text-[#6680FF] hover:text-[#8899FF] transition-colors flex items-center gap-0.5"
                            title="继续"
                          >
                            <i className="ri-play-fill"></i>继续
                          </button>
                        ) : null}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}


          {/* Generate buttons bar after completed assistant response */}
          {showGenerateBar && onOpenStudioModal && selectedSourceCount > 0 && (
            <div className="flex items-center gap-2 py-2 animate-fade-in">
              <span className="text-[10px] text-[#555] font-medium mr-1">生成</span>
              {GENERATE_TYPES.map(gt => (
                <button
                  key={gt.value}
                  onClick={() => onOpenStudioModal(gt.value)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium transition-all border border-white/5 hover:border-white/15 active:scale-95"
                  style={{ color: gt.color, backgroundColor: `${gt.color}10` }}
                >
                  <i className={`${gt.icon} text-xs`}></i>
                  {gt.label}
                </button>
              ))}
            </div>
          )}

          {/* Streaming message */}
          {(streaming && streamingText) && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#1A1A1A] flex items-center justify-center overflow-hidden">
                <PixelAvatar agentType={agent} state="thinking" size={32} />
              </div>
              <div className="max-w-[75%]">
                <div className="text-[9px] text-[#666666] mb-1" style={{ color: agentColor[agent] }}>
                  {agent === 'analyst' ? '数据分析师' : agent === 'hupu' ? '资深球迷' : agent === 'creative' ? '设计狮' : '媒体记者'}
                </div>
                <div className="text-sm text-[#A0A0A0] leading-relaxed">
                  {renderStreamingText(streamingText)}
                </div>
              </div>
            </div>
          )}

          {streaming && !streamingText && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#1A1A1A] flex items-center justify-center overflow-hidden">
                <PixelAvatar agentType={agent} state="thinking" size={32} />
              </div>
              <div className="text-sm text-[#666666] flex items-center">
                思考中...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t border-[#1A1A1A] p-4">
        <div className="max-w-2xl mx-auto">
          <div className="bg-[#1A1A1A] rounded-2xl p-3">
            <textarea
              rows={1}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  handleSend();
                }
                if (e.key === 'ArrowUp' && !inputValue && historyIndex === -1) {
                  e.preventDefault();
                  const userMsgs = messages.filter(m => m.role === 'user');
                  if (userMsgs.length > 0) {
                    const lastMsg = userMsgs[userMsgs.length - 1];
                    setHistoryIndex(userMsgs.length - 1);
                    setHistoryDraft(inputValue);
                    setInputValue(lastMsg.content);
                  }
                }
                if (e.key === 'ArrowUp' && historyIndex > 0) {
                  e.preventDefault();
                  const userMsgs = messages.filter(m => m.role === 'user');
                  const newIdx = historyIndex - 1;
                  setHistoryIndex(newIdx);
                  setInputValue(userMsgs[newIdx].content);
                }
                if (e.key === 'ArrowDown' && historyIndex >= 0) {
                  e.preventDefault();
                  const userMsgs = messages.filter(m => m.role === 'user');
                  if (historyIndex < userMsgs.length - 1) {
                    const newIdx = historyIndex + 1;
                    setHistoryIndex(newIdx);
                    setInputValue(userMsgs[newIdx].content);
                  } else {
                    setHistoryIndex(-1);
                    setInputValue(historyDraft);
                  }
                }
              }}
              placeholder={generateType === 'chat'
                ? '输入问题... (Cmd+Enter 发送)'
                : generateType === 'podcast'
                  ? '输入播客主题或直接粘贴脚本...'
                  : `输入${generateType === 'article' ? '文章' : generateType === 'poster' ? '海报' : '视频'}相关描述...`
              }
              className="w-full bg-transparent text-sm outline-none ring-0 focus:ring-0 focus:outline-none border-0 focus:border-0 text-[#A0A0A0] placeholder:text-[#666666] mb-3 resize-none min-h-[24px] max-h-[120px]"
              style={{ height: 'auto' }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = Math.min(target.scrollHeight, 120) + 'px';
              }}
            />
            <div className="flex items-center justify-between gap-2">
              {/* Left: generate type selector + preferences */}
              <div className="flex items-center gap-2">
                {/* Generate Type Selector */}
                <select
                  value={generateType}
                  onChange={(e) => setGenerateType(e.target.value as any)}
                  className="h-7 px-2 rounded-lg bg-[#1A1A1A] border border-white/10 text-[11px] text-[#A0A0A0] outline-none focus:border-white/20 cursor-pointer appearance-none"
                  style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23666'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 4px center', backgroundSize: '10px', paddingRight: '16px' }}
                >
                  <option value="chat">对话</option>
                  <option value="article">文章</option>
                  <option value="poster">海报</option>
                  <option value="video">视频</option>
                  <option value="podcast">播客</option>
                </select>

                {/* Dynamic preferences based on type */}
                {generateType === 'poster' && (
                  <select
                    value={posterRatio}
                    onChange={(e) => setPosterRatio(e.target.value)}
                    className="h-7 px-2 rounded-lg bg-[#1A1A1A] border border-white/10 text-[11px] text-[#A0A0A0] outline-none focus:border-white/20 cursor-pointer appearance-none"
                    style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23666'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 4px center', backgroundSize: '10px', paddingRight: '16px' }}
                  >
                    {POSTER_RATIOS.map(r => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                )}

                {generateType === 'video' && (
                  <select
                    value={videoDuration}
                    onChange={(e) => setVideoDuration(e.target.value)}
                    className="h-7 px-2 rounded-lg bg-[#1A1A1A] border border-white/10 text-[11px] text-[#A0A0A0] outline-none focus:border-white/20 cursor-pointer appearance-none"
                    style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23666'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 4px center', backgroundSize: '10px', paddingRight: '16px' }}
                  >
                    {VIDEO_DURATIONS.map(d => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                )}

                {/* Divider */}
                <div className="w-px h-4 bg-white/10" />

                {/* Source count badge */}
                <span className="text-[10px] text-[#555555] px-1">
                  {selectedSourceCount > 0
                    ? <span className="text-[#6680FF]">{selectedSourceCount} 来源</span>
                    : '无来源'
                  }
                </span>
              </div>

              {/* Right: session + clear + voice + send */}
              <div className="flex items-center gap-1.5 shrink-0">
                {voiceCopilot.isSupported && (
                  <button
                    onClick={() =>
                      voiceCopilot.state === 'listening'
                        ? voiceCopilot.stopListening()
                        : voiceCopilot.startListening()
                    }
                    title={voiceCopilot.state === 'listening' ? '停止录音' : '语音输入'}
                    className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${
                      voiceCopilot.state === 'listening'
                        ? 'bg-red-500/20 text-red-400 animate-pulse'
                        : voiceCopilot.state === 'speaking'
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'text-[#444444] hover:text-[#A0A0A0] hover:bg-white/5'
                    }`}
                  >
                    <i className={`text-xs ${
                      voiceCopilot.state === 'speaking' ? 'ri-volume-up-fill' : 'ri-mic-line'
                    }`}></i>
                  </button>
                )}
                <SessionSelector
                  currentSessionId={currentSessionId}
                  onSelectSession={handleSelectSession}
                  onNewSession={handleNewSession}
                />
                {messages.length > 1 && (
                  <button
                    onClick={handleClearChat}
                    title="清除对话"
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-[#444444] hover:text-[#A0A0A0] hover:bg-white/5 transition-all"
                  >
                    <i className="ri-delete-bin-line text-xs"></i>
                  </button>
                )}
                {streaming ? (
                  <button
                    onClick={handleStopStreaming}
                    title="停止生成"
                    className="w-8 h-8 bg-red-500/20 border border-red-500/30 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                  >
                    <i className="ri-stop-fill text-red-400 text-base"></i>
                  </button>
                ) : (
                  <button
                    onClick={handleSend}
                    disabled={!inputValue.trim()}
                    className="w-8 h-8 bg-white rounded-full flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95"
                  >
                    <i className="ri-arrow-up-line text-[#0A0A0A] text-base font-bold"></i>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Click-away overlay for prompt dropdown */}
      {promptDropdown && (
        <div className="fixed inset-0 z-40" onClick={() => setPromptDropdown(null)} />
      )}

      {/* Voice Selector Modal */}
      {showVoiceSelector && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[9999]" onClick={() => { setShowVoiceSelector(false); setOpenDropdown(null); }}>
          <div className="bg-[#1A1A1A] border border-white/10 rounded-2xl p-5 w-[380px] shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
            <div className="text-sm text-[#E0E0E0] font-medium mb-4 flex items-center justify-between">
              <span>播客音色选择</span>
              <button onClick={() => setShowVoiceSelector(false)} className="text-[#666] hover:text-white transition-colors">
                <i className="ri-close-line text-lg"></i>
              </button>
            </div>

            {/* Speaker count */}
            <div className="mb-4">
              <label className="text-[10px] text-[#666] mb-1.5 block">对话人数</label>
              <div className="flex gap-1.5">
                {[1, 2].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPodcastSpeakers(n)}
                    className={`flex-1 text-xs py-1.5 rounded-lg transition-all ${
                      podcastSpeakers === n
                        ? 'bg-white text-[#0A0A0A] font-medium'
                        : 'bg-white/5 text-[#666] hover:text-[#A0A0A0] hover:bg-white/10'
                    }`}
                  >
                    {n === 1 ? '单人' : '双人'}
                  </button>
                ))}
              </div>
            </div>

            {/* Host A voice */}
            <div className="mb-3 relative">
              <label className="text-[10px] text-[#666] mb-1.5 block">主持人 A {podcastSettings.hostAName ? `· ${podcastSettings.hostAName}` : ''}</label>
              <div
                onClick={() => setOpenDropdown(openDropdown === 'male' ? null : 'male')}
                className="w-full text-xs bg-[#2A2A2A] text-[#A0A0A0] rounded-lg px-3 py-2 border border-white/10 outline-none cursor-pointer flex items-center justify-between"
              >
                <span>
                  {(() => {
                    const selected = doubaoVoices.find(v => v.id === podcastVoices.male);
                    return selected ? `${selected.name}（${selected.description}）` : '';
                  })()}
                </span>
                <i className={`ri-arrow-down-s-line text-[#666] transition-transform ${openDropdown === 'male' ? 'rotate-180' : ''}`}></i>
              </div>
              {openDropdown === 'male' && (
                <div className="absolute z-[10000] top-full left-0 right-0 mt-1 bg-[#2A2A2A] border border-white/10 rounded-lg max-h-[200px] overflow-y-auto shadow-xl">
                  {doubaoVoices.map(v => (
                    <div
                      key={v.id}
                      onClick={() => {
                        setPodcastVoices(prev => ({ ...prev, male: v.id }));
                        setOpenDropdown(null);
                      }}
                      className={`px-3 py-2 text-xs cursor-pointer hover:bg-white/10 transition-colors ${
                        podcastVoices.male === v.id ? 'text-white bg-white/5' : 'text-[#A0A0A0]'
                      }`}
                    >
                      {v.name}（{v.description} / {v.gender === 'male' ? '男' : '女'}）
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Host B voice (only show for 2 speakers) */}
            {podcastSpeakers === 2 && (
              <div className="mb-4 relative">
                <label className="text-[10px] text-[#666] mb-1.5 block">主持人 B {podcastSettings.hostBName ? `· ${podcastSettings.hostBName}` : ''}</label>
                <div
                  onClick={() => setOpenDropdown(openDropdown === 'female' ? null : 'female')}
                  className="w-full text-xs bg-[#2A2A2A] text-[#A0A0A0] rounded-lg px-3 py-2 border border-white/10 outline-none cursor-pointer flex items-center justify-between"
                >
                  <span>
                    {(() => {
                      const selected = doubaoVoices.find(v => v.id === podcastVoices.female);
                      return selected ? `${selected.name}（${selected.description}）` : '';
                    })()}
                  </span>
                  <i className={`ri-arrow-down-s-line text-[#666] transition-transform ${openDropdown === 'female' ? 'rotate-180' : ''}`}></i>
                </div>
                {openDropdown === 'female' && (
                  <div className="absolute z-[10000] top-full left-0 right-0 mt-1 bg-[#2A2A2A] border border-white/10 rounded-lg max-h-[200px] overflow-y-auto shadow-xl">
                    {doubaoVoices.map(v => (
                      <div
                        key={v.id}
                        onClick={() => {
                          setPodcastVoices(prev => ({ ...prev, female: v.id }));
                          setOpenDropdown(null);
                        }}
                        className={`px-3 py-2 text-xs cursor-pointer hover:bg-white/10 transition-colors ${
                          podcastVoices.female === v.id ? 'text-white bg-white/5' : 'text-[#A0A0A0]'
                        }`}
                      >
                        {v.name}（{v.description} / {v.gender === 'male' ? '男' : '女'}）
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="text-[10px] text-[#555] mb-4 pt-2 border-t border-white/5">
              使用豆包 TTS 2.0 生成对话式播客
            </div>

            {/* Action buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => { setShowVoiceSelector(false); setOpenDropdown(null); }}
                className="flex-1 text-xs py-2 rounded-lg bg-white/5 text-[#888] hover:bg-white/10 transition-all"
              >
                取消
              </button>
              <button
                onClick={() => {
                  if (voiceSelectorMessageId) {
                    handleGeneratePodcast(voiceSelectorMessageId, voiceSelectorMessageContent, {
                      male: podcastVoices.male,
                      female: podcastVoices.female,
                      speakers: podcastSpeakers,
                    });
                  }
                  setShowVoiceSelector(false);
                  setOpenDropdown(null);
                  setVoiceSelectorMessageId(null);
                }}
                className="flex-1 text-xs py-2 rounded-lg bg-[#10B981] text-white hover:bg-[#059669] transition-all font-medium disabled:opacity-50"
                disabled={messages.some(m => m.audioGenerating)}
              >
                {voiceSelectorMessageId && messages.some(m => m.id === voiceSelectorMessageId && m.audioUrl) ? '重新生成' : '生成播客'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatPanel;
