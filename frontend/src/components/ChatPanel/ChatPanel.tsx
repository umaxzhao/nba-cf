import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage, SourceType, ArticleSource, ImageSource, VideoSource, GameDataSource, PlayerDataSource, TeamDataSource, AgentType, GenerativeCard, Citation } from '../../types';
import { chatStream } from '../../services/api';
import AgentSelector from '../AgentSelector';
import GenerativeCardView from '../GenerativeCard';
import CitationBadge from '../Citation';
import PixelAvatar from '../PixelAvatar';
import SessionSelector from '../SessionSelector/SessionSelector';
import { useVoiceCopilot } from '../../hooks/useVoiceCopilot';

type ContentType = 'chat' | 'article' | 'poster' | 'video' | 'podcast';

const CONTENT_TYPES: { value: ContentType; label: string; icon: string }[] = [
  { value: 'chat', label: '对话', icon: 'ri-chat-1-line' },
  { value: 'article', label: '文章', icon: 'ri-article-line' },
  { value: 'poster', label: '海报', icon: 'ri-image-line' },
  { value: 'video', label: '视频', icon: 'ri-video-line' },
  { value: 'podcast', label: '播客', icon: 'ri-mic-line' },
];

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
}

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
  onCitationHover
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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
  const [contentType, setContentType] = useState<ContentType>('chat');
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [historyDraft, setHistoryDraft] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingTextRef = useRef('');
  const abortControllerRef = useRef<AbortController | null>(null);

  const voiceCopilot = useVoiceCopilot();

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

    // Prepend content type instruction when not chatting
    let messageText = text;
    if (contentType !== 'chat') {
      const typeLabels: Record<string, string> = {
        article: '请根据以上要求生成一篇完整的NBA文章。',
        poster: '请根据以上要求生成适合社交媒体的海报文案。',
        video: '请根据以上要求生成一段NBA短视频脚本。',
        podcast: '请根据以上要求生成一段播客/视频脚本。',
      };
      messageText = `【内容类型：${contentType}】${text}\n${typeLabels[contentType] || ''}`;
    }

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

      await chatStream(messageText, articleIds, agentStyleMap[agent], (chunk) => {
        setStreamingText(prev => prev + chunk);
        streamingTextRef.current += chunk;
      }, controller.signal);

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
        agent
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
  }, [streaming, contentType, agent, selectedSourceKeys, selectedSourcesList, voiceCopilot]);

  const handleSend = async () => {
    if (!inputValue.trim() || streaming) return;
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
        agent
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
          setMessages(loadedMessages);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(loadedMessages));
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

  const handlePushToStudio = useCallback((card: GenerativeCard) => {
    onPushToStudio?.(card);
  }, [onPushToStudio]);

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
                    {msg.content.startsWith('【内容类型：') && (() => {
                      const typeMatch = msg.content.match(/【内容类型：(\w+)】/);
                      if (!typeMatch) return null;
                      const type = typeMatch[1];
                      const typeLabel: Record<string, string> = { article: '文章', poster: '海报', video: '视频', podcast: '播客' };
                      const typeIcon: Record<string, string> = { article: 'ri-article-line', poster: 'ri-image-line', video: 'ri-video-line', podcast: 'ri-mic-line' };
                      return (
                        <span className="text-[8px] px-1.5 py-0.5 rounded bg-white/5 text-[#A0A0A0] flex items-center gap-0.5">
                          <i className={typeIcon[type] || 'ri-file-text-line'}></i>
                          {typeLabel[type] || type}
                        </span>
                      );
                    })()}
                  </div>
                )}
                <div className={`text-sm leading-relaxed ${
                  msg.role === 'user' ? 'text-white whitespace-pre-wrap' : 'text-[#A0A0A0] markdown-body'
                }`}>
                  {renderMessageContent(msg)}
                </div>
                {msg.role === 'assistant' && (
                  <button
                    onClick={() => navigator.clipboard?.writeText(msg.content)}
                    className="mt-1 text-[9px] text-[#444] hover:text-[#888] transition-colors"
                    title="复制内容"
                  >
                    <i className="ri-file-copy-line mr-0.5"></i>复制
                  </button>
                )}
              </div>
            </div>
          ))}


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
              placeholder={contentType === 'chat' ? '输入问题... (Cmd+Enter 发送)' : `生成${CONTENT_TYPES.find(c => c.value === contentType)?.label}... (Cmd+Enter 发送)`}
              className="w-full bg-transparent text-sm outline-none ring-0 focus:ring-0 focus:outline-none border-0 focus:border-0 text-[#A0A0A0] placeholder:text-[#666666] mb-3 resize-none min-h-[24px] max-h-[120px]"
              style={{ height: 'auto' }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = Math.min(target.scrollHeight, 120) + 'px';
              }}
            />
            <div className="flex items-center justify-between gap-2">
              {/* Left: content type icon-buttons */}
              <div className="flex items-center gap-0.5">
                {CONTENT_TYPES.map(ct => (
                  <button
                    key={ct.value}
                    onClick={() => setContentType(ct.value)}
                    title={ct.label}
                    className={`relative group w-7 h-7 flex items-center justify-center rounded-lg transition-all ${
                      contentType === ct.value
                        ? 'bg-white text-[#0A0A0A]'
                        : 'text-[#555555] hover:text-[#A0A0A0] hover:bg-white/5'
                    }`}
                  >
                    <i className={`${ct.icon} text-xs`}></i>
                    {/* Tooltip */}
                    <span className="absolute -top-7 left-1/2 -translate-x-1/2 bg-[#2A2A2A] text-white text-[9px] px-1.5 py-0.5 rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none border border-white/10">
                      {ct.label}
                    </span>
                  </button>
                ))}

                {/* Divider */}
                <div className="w-px h-4 bg-white/10 mx-1" />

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
    </div>
  );
};

export default ChatPanel;
