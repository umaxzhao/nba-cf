import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Message, SourceType, ArticleSource, ImageSource, VideoSource, DataSource } from '../../types';
import { chat } from '../../services/api';

interface ChatPanelProps {
  selectedSourceCount: number;
  selectedSourceIds: number[];
  sources: {
    articles: ArticleSource[];
    images: ImageSource[];
    videos: VideoSource[];
    data: DataSource[];
  };
  onSourceSelect: (id: number, type: SourceType) => void;
}

const ChatPanel: React.FC<ChatPanelProps> = ({ 
  selectedSourceCount, 
  selectedSourceIds, 
  sources,
  onSourceSelect
}) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: '您好！我是 NBA Bot。选择左侧资料后开始对话，我可以分析比赛数据、生成内容或回答篮球相关问题。' }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [generating, setGenerating] = useState(false);
  const [chatStyle, setChatStyle] = useState('default');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Get selected source objects
  const selectedSourcesList = useMemo(() => {
    const all = [
      ...sources.articles.map(s => ({ ...s, type: 'article' as SourceType })),
      ...sources.images.map(s => ({ ...s, type: 'image' as SourceType })),
      ...sources.videos.map(s => ({ ...s, type: 'video' as SourceType })),
      ...sources.data.map(s => ({ ...s, type: 'data' as SourceType })),
    ];
    return all.filter(s => selectedSourceIds.includes(s.id));
  }, [sources, selectedSourceIds]);

  const handleSend = async () => {
    if (!inputValue.trim() || generating) return;

    const userMessage = inputValue;
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setInputValue('');
    setGenerating(true);

    try {
      const response = await chat(userMessage, selectedSourceIds, chatStyle);
      setMessages(prev => [...prev, { role: 'assistant', content: response.response }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'assistant', content: '抱歉，连接服务器时出现错误。' }]);
    }

    setGenerating(false);
  };

  const styles = [
    { id: 'default', label: '专业' },
    { id: 'hupu', label: '虎扑' },
    { id: 'espn', label: 'ESPN' },
    { id: 'viral', label: '爆款' },
  ];

  const contentTypes = [
    { id: 'article', label: '文章', icon: 'ri-file-text-line', color: '#6680FF' },
    { id: 'poster', label: '海报', icon: 'ri-image-line', color: '#FF6B6B' },
    { id: 'video', label: '视频', icon: 'ri-play-circle-line', color: '#4ECDC4' },
    { id: 'podcast', label: '播客', icon: 'ri-mic-line', color: '#FFE66D' },
  ];

  const [contentType, setContentType] = useState('article');

  return (
    <div className="flex flex-col h-full">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
        <div className="max-w-2xl mx-auto space-y-5">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                msg.role === 'user' ? 'bg-[#6680FF]' : 'bg-[#1A1A1A]'
              }`}>
                {msg.role === 'user' ? (
                  <i className="ri-user-line text-white text-sm"></i>
                ) : (
                  <i className="ri-basketball-line text-[#A0A0A0] text-sm"></i>
                )}
              </div>
              <div className={`max-w-[75%] ${msg.role === 'user' ? 'text-right' : ''}`}>
                <div className={`text-sm leading-relaxed ${
                  msg.role === 'user' ? 'text-white' : 'text-[#A0A0A0]'
                }`}>
                  {msg.content}
                </div>
              </div>
            </div>
          ))}

          {generating && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#1A1A1A] flex items-center justify-center">
                <i className="ri-basketball-line text-[#A0A0A0] text-sm"></i>
              </div>
              <div className="text-sm text-[#666666] flex items-center gap-2">
                <i className="ri-loader-4-line animate-spin"></i> 思考中...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area - Fixed at Bottom */}
      <div className="border-t border-[#1A1A1A] p-4">
        <div className="max-w-2xl mx-auto">
          {/* Selected sources tags */}
          {selectedSourcesList.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {selectedSourcesList.map(source => (
                <div
                  key={`${source.type}-${source.id}`}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1A1A1A] rounded-xl group transition-colors"
                >
                  <span className="text-[10px] text-[#666666]">{source.platform}</span>
                  <span className="text-[10px] text-[#A0A0A0] max-w-[120px] truncate">{source.title}</span>
                  <button
                    onClick={() => onSourceSelect(source.id, source.type)}
                    className="w-4 h-4 flex items-center justify-center text-[#666666] hover:text-white transition-colors"
                  >
                    <i className="ri-close-line text-xs"></i>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Source count */}
          <div className="flex items-center mb-3">
            <span className="px-3 py-1.5 bg-[#1A1A1A] text-[10px] text-[#666666] rounded-xl">
              {selectedSourceCount} 个来源
            </span>
          </div>

          {/* Input with integrated controls */}
          <div className="bg-[#1A1A1A] rounded-2xl p-3">
            {/* Input - top row */}
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="输入问题..."
              className="w-full bg-transparent text-sm outline-none ring-0 focus:ring-0 focus:outline-none border-0 focus:border-0 text-[#A0A0A0] placeholder:text-[#666666] mb-3"
            />
            {/* Controls - bottom row */}
            <div className="flex items-center justify-between">
              {/* Left: Content type + Style */}
              <div className="flex items-center gap-3">
                {/* Content type dropdown with icon */}
                <div className="relative">
                  <div
                    className="flex items-center gap-1 rounded-xl px-2.5 py-1.5"
                    style={{ backgroundColor: `${contentTypes.find(t => t.id === contentType)?.color}20` }}
                  >
                    <i className={`${contentTypes.find(t => t.id === contentType)?.icon} text-sm`} style={{ color: contentTypes.find(t => t.id === contentType)?.color }}></i>
                    <select
                      value={contentType}
                      onChange={(e) => setContentType(e.target.value)}
                      className="appearance-none bg-transparent text-[11px] text-[#A0A0A0] cursor-pointer outline-none pr-3"
                    >
                      {contentTypes.map(t => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                    <i className="ri-arrow-down-s-line text-[#666666] text-xs absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                  </div>
                </div>
                {/* Style selector */}
                <div className="flex bg-[#141414] rounded-xl p-0.5">
                  {styles.map(s => (
                    <button
                      key={s.id}
                      onClick={() => setChatStyle(s.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                        chatStyle === s.id
                          ? 'bg-white text-[#0A0A0A]'
                          : 'text-[#666666] hover:text-[#A0A0A0]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* Right: Send button */}
              <button
                onClick={handleSend}
                disabled={generating || !inputValue.trim()}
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