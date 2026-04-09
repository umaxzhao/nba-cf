import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage, SourceType, ArticleSource, ImageSource, VideoSource, GameDataSource, PlayerDataSource, TeamDataSource, AgentType, GenerativeCard, Citation } from '../../types';
import { chatStream } from '../../services/api';
import AgentSelector from '../AgentSelector';
import GenerativeCardView from '../GenerativeCard';
import CitationBadge from '../Citation';
import PixelAvatar from '../PixelAvatar';
import PixelWorkspace from '../PixelWorkspace';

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

const ChatPanel: React.FC<ChatPanelProps> = ({
  selectedSourceCount,
  selectedSourceKeys,
  sources,
  onSourceSelect,
  onPushToStudio,
  onCitationHover
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: '您好！我是 NBA Bot。选择左侧资料后开始对话，我可以分析比赛数据、生成内容或回答篮球相关问题。',
      timestamp: Date.now()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingCards, setStreamingCards] = useState<GenerativeCard[]>([]);
  const [agent, setAgent] = useState<AgentType>('analyst');
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [historyDraft, setHistoryDraft] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingTextRef = useRef('');

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, streamingCards]);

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

  const handleSend = async () => {
    if (!inputValue.trim() || streaming) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: inputValue,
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

    try {
      const articleIds = selectedSourceKeys
        .filter(k => k.startsWith('article-'))
        .map(k => k.slice('article-'.length));

      await chatStream(userMessage.content, articleIds, agentStyleMap[agent], (chunk) => {
        setStreamingText(prev => prev + chunk);
        streamingTextRef.current += chunk;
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
        agent
      };
      setMessages(prev => [...prev, assistantMessage]);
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
      <div className="flex-1 relative overflow-hidden">
        {/* Pixel Workspace Background */}
        <PixelWorkspace agentStates={[
          { type: 'analyst', state: agent === 'analyst' ? (streaming ? 'thinking' : 'working') : 'idle' },
          { type: 'hupu', state: agent === 'hupu' ? (streaming ? 'thinking' : 'working') : 'idle' },
          { type: 'creative', state: agent === 'creative' ? (streaming ? 'thinking' : 'working') : 'idle' },
          { type: 'media', state: agent === 'media' ? (streaming ? 'thinking' : 'working') : 'idle' }
        ]} />

        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar relative z-20">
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
                  <div className="text-[9px] text-[#666666] mb-1" style={{ color: agentColor[msg.agent] }}>
                    {msg.agent === 'analyst' ? '数据分析师' : msg.agent === 'hupu' ? '资深球迷' : msg.agent === 'creative' ? '设计狮' : '媒体记者'}
                  </div>
                )}
                <div className={`text-sm leading-relaxed ${
                  msg.role === 'user' ? 'text-white whitespace-pre-wrap' : 'text-[#A0A0A0] markdown-body'
                }`}>
                  {renderMessageContent(msg)}
                </div>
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
      </div>

      {/* Input Area */}
      <div className="border-t border-[#1A1A1A] p-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center mb-3">
            <span className="px-3 py-1.5 bg-[#1A1A1A] text-[10px] text-[#666666] rounded-xl">
              {selectedSourceCount} 个来源
            </span>
          </div>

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
                // Arrow up: navigate to previous user messages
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
                // Arrow up/down: navigate history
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
              placeholder="输入问题... (Cmd+Enter 发送)"
              className="w-full bg-transparent text-sm outline-none ring-0 focus:ring-0 focus:outline-none border-0 focus:border-0 text-[#A0A0A0] placeholder:text-[#666666] mb-3 resize-none min-h-[24px] max-h-[120px]"
              style={{ height: 'auto' }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = Math.min(target.scrollHeight, 120) + 'px';
              }}
            />
            <div className="flex items-center justify-between">
              <AgentSelector selectedAgent={agent} onAgentChange={setAgent} />
              <button
                onClick={handleSend}
                disabled={streaming || !inputValue.trim()}
                className="w-9 h-9 bg-white rounded-full flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95 shrink-0"
              >
                <i className="ri-arrow-up-line text-[#0A0A0A] text-lg font-bold"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatPanel;
