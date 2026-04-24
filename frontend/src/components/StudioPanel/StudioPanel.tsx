import React, { useState, DragEvent, useEffect, useRef } from 'react';
import { Output, GenerativeCard } from '../../types';

interface StudioPanelProps {
  selectedSourceCount: number;
  onGenerate: (type: string, config: GenerateConfig) => void;
  outputs: Output[];
  generating: boolean;
  generationStatus?: { phase: string; message: string } | null;
  podcastSettings: {
    showName: string;
    hostAName: string;
    hostBName: string;
  };
  onPodcastSettingsChange?: (settings: { showName: string; hostAName: string; hostBName: string }) => void;
  onDropCard?: (card: GenerativeCard) => void;
  onRegenerate?: (output: Output, config: GenerateConfig) => void;
  modalType?: string | null;
  onModalClose?: () => void;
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

interface GeneratorModalProps {
  type: string;
  title: string;
  onClose: () => void;
  onGenerate: (config: GenerateConfig) => void;
  generating: boolean;
  selectedSourceCount: number;
  podcastSettings: {
    showName: string;
    hostAName: string;
    hostBName: string;
  };
  onPodcastSettingsChange?: (settings: { showName: string; hostAName: string; hostBName: string }) => void;
}

const typeIcons: Record<string, string> = {
  article: 'ri-article-line',
  image: 'ri-image-line',
  video: 'ri-video-line',
  podcast: 'ri-mic-line',
};

const typeColors: Record<string, string> = {
  article: '#6680FF',
  image: '#FF6B35',
  video: '#A78BFA',
  podcast: '#10B981',
};

const GeneratorModal: React.FC<GeneratorModalProps> = ({
  type,
  title,
  onClose,
  onGenerate,
  generating,
  selectedSourceCount,
  podcastSettings,
  onPodcastSettingsChange
}) => {
  const [language, setLanguage] = useState('中文');
  const [instructions, setInstructions] = useState('');

  // Article-specific
  const [articleStyle, setArticleStyle] = useState('default');

  // Image-specific
  const [imagePlatform, setImagePlatform] = useState('xiaohongshu');
  const [imageType, setImageType] = useState<'infographic' | 'poster'>('infographic');
  const [imageModel, setImageModel] = useState<'wanx' | 'nano-banana'>('nano-banana');

  // Video-specific
  const [videoPreset, setVideoPreset] = useState('douyin');
  const [videoDuration, setVideoDuration] = useState('default');

  // Podcast-specific
  const [podcastSpeakers, setPodcastSpeakers] = useState(2);
  const [voiceA, setVoiceA] = useState('zh_female_shuangkuaisisi_emo_v2_mars_bigtts');
  const [voiceB, setVoiceB] = useState('zh_male_m191_uranus_bigtts');
  const [podcastInputMode, setPodcastInputMode] = useState<'sources' | 'paste'>(selectedSourceCount > 0 ? 'sources' : 'paste');
  const [podcastContent, setPodcastContent] = useState('');
  const [showName, setShowName] = useState(podcastSettings.showName);
  const [hostAName, setHostAName] = useState(podcastSettings.hostAName);
  const [hostBName, setHostBName] = useState(podcastSettings.hostBName);

  // Voice preview states - load pre-generated previews
  const [preGeneratedPreviews, setPreGeneratedPreviews] = useState<Record<string, string>>({});
  const [playingPreview, setPlayingPreview] = useState<'A' | 'B' | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Load pre-generated voice previews on mount
  useEffect(() => {
    fetch('/api/tts/previews')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          const mapping: Record<string, string> = {};
          data.forEach((p: { id: string; audioUrl: string }) => {
            mapping[p.id] = p.audioUrl;
          });
          setPreGeneratedPreviews(mapping);
          console.log('[Studio] Loaded voice previews:', mapping);
        }
      })
      .catch(e => console.error('[Studio] Failed to load previews:', e));
  }, []);

  // Play/stop preview audio
  const togglePreview = (which: 'A' | 'B') => {
    const voiceId = which === 'A' ? voiceA : voiceB;
    const url = preGeneratedPreviews[voiceId];

    if (!url) return;

    if (playingPreview === which) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setPlayingPreview(null);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        setPlayingPreview(null);
        audioRef.current = null;
      };
      audio.play();
      setPlayingPreview(which);
    }
  };

  const articleStyles = [
    { id: 'default', title: '专业分析', desc: '结构清晰，数据详实，赛后复盘' },
    { id: 'hupu', title: '虎扑风格', desc: '接地气，老球迷视角，有梗有趣' },
    { id: 'espn', title: 'ESPN深度', desc: '结构严谨，数据专业，高质量内容' },
    { id: 'viral', title: '爆款文案', desc: '开头抓眼球，信息密度高，适合传播' },
  ];

  const imagePlatforms = [
    { id: 'xiaohongshu', label: '小红书', ratio: '3:4', size: 'AI生成', desc: '清新明亮风格' },
    { id: 'x', label: 'X/Twitter', ratio: '16:9', size: 'AI生成', desc: '简洁大气风格' },
    { id: 'douyin', label: '抖音', ratio: '9:16', size: 'AI生成', desc: '视觉冲击力强' },
    { id: 'weibo', label: '微博', ratio: '1:1', size: 'AI生成', desc: '信息密度适中' },
  ];

  const imageTypes = [
    { id: 'infographic', label: '信息图', desc: '数据可视化，图表展示', icon: 'ri-pie-chart-line' },
    { id: 'poster', label: '海报', desc: '宣传海报，视觉冲击力', icon: 'ri-poster-line' },
  ];

  const imageModels = [
    { id: 'nano-banana', label: 'Nano Banana', desc: '高质量图像生成', provider: 'Replicate' },
    { id: 'wanx', label: 'Wanx', desc: '阿里云通义万相', provider: 'DashScope' },
  ];

  const videoPresets = [
    { id: 'douyin', label: '抖音/TikTok', ratio: '9:16', desc: 'AI竖屏短视频' },
    { id: 'x', label: 'X/Twitter', ratio: '16:9', desc: 'AI横屏视频' },
    { id: 'weibo', label: '微博', ratio: '1:1', desc: 'AI方屏视频' },
  ];

  const podcastVoices = [
    // 女声
    { id: 'zh_female_vv_uranus_bigtts', label: 'Vivi', gender: '女', desc: '多语种/情感变化' },
    { id: 'zh_female_xiaohe_uranus_bigtts', label: '小何', gender: '女', desc: '自然亲切' },
    { id: 'zh_female_cancan_uranus_bigtts', label: '灿灿', gender: '女', desc: '知性优雅' },
    { id: 'zh_female_sophie_uranus_bigtts', label: '苏菲', gender: '女', desc: '优雅魅力' },
    { id: 'zh_female_kailangjiejie_uranus_bigtts', label: '开朗姐姐', gender: '女', desc: '热情开朗' },
    { id: 'zh_female_qingxinnvsheng_uranus_bigtts', label: '清新女声', gender: '女', desc: '清新自然' },
    { id: 'zh_female_linjianvhai_uranus_bigtts', label: '邻家女孩', gender: '女', desc: '亲切自然' },
    { id: 'zh_female_zhixingnv_uranus_bigtts', label: '知性女声', gender: '女', desc: '知性专业' },
    { id: 'zh_female_wenroumama_uranus_bigtts', label: '温柔妈妈', gender: '女', desc: '温柔亲和' },
    { id: 'zh_female_qingchezizi_uranus_bigtts', label: '清澈梓梓', gender: '女', desc: '清澈干净' },
    { id: 'zh_female_wenrouxiaoya_uranus_bigtts', label: '温柔小雅', gender: '女', desc: '温柔柔和' },
    { id: 'zh_female_shuangkuaisisi_emo_v2_mars_bigtts', label: '爽快思思', gender: '女', desc: '多情感变化' },
    // 男声
    { id: 'zh_male_m191_uranus_bigtts', label: '云舟', gender: '男', desc: '温和儒雅' },
    { id: 'zh_male_dayi_uranus_bigtts', label: '大壹', gender: '男', desc: '沉稳专业' },
    { id: 'zh_male_liufei_uranus_bigtts', label: '刘飞', gender: '男', desc: '磁性嗓音' },
    { id: 'zh_male_taocheng_uranus_bigtts', label: '小天', gender: '男', desc: '阳光活力' },
    { id: 'zh_male_ruyayichen_uranus_bigtts', label: '逸辰', gender: '男', desc: '儒雅大气' },
    { id: 'zh_male_shenyeboke_uranus_bigtts', label: '深夜播客', gender: '男', desc: '深沉磁性' },
    { id: 'zh_male_jieshuoxiaoming_uranus_bigtts', label: '解说小明', gender: '男', desc: '专业解说' },
    { id: 'zh_male_cixingjieshuonan_uranus_bigtts', label: 'Morgan', gender: '男', desc: '磁性解说' },
    { id: 'zh_male_gaolengchenwen_uranus_bigtts', label: '高冷沉稳', gender: '男', desc: '沉稳冷静' },
    { id: 'zh_male_huolixiaoge_uranus_bigtts', label: '活力小哥', gender: '男', desc: '活力阳光' },
    { id: 'zh_male_kailangxuezhang_uranus_bigtts', label: '开朗学长', gender: '男', desc: '开朗亲切' },
    { id: 'zh_male_wenrouxiaoge_uranus_bigtts', label: '温柔小哥', gender: '男', desc: '温柔柔和' },
  ];

  const articleSuggestions = ['球迷文化解析', '产品价值分析', '用户场景模拟'];
  const imageSuggestions = ['强调数据可视化', '突出球员引用', '增加话题标签'];
  const videoSuggestions = ['快节奏剪辑', '加入比赛片段', '配乐节奏感强'];
  const podcastSuggestions = ['引用社交媒体热评', '增加数据对比', '加入赛前背景'];

  const getSuggestions = () => {
    switch (type) {
      case 'article': return articleSuggestions;
      case 'image': return imageSuggestions;
      case 'video': return videoSuggestions;
      case 'podcast': return podcastSuggestions;
      default: return [];
    }
  };

  const handleGenerate = () => {
    const config: GenerateConfig = { language, additionalInstructions: instructions };

    switch (type) {
      case 'article':
        config.style = articleStyle;
        break;
      case 'image':
        config.style = imagePlatform;
        config.imageType = imageType;
        config.imageModel = imageModel;
        break;
      case 'video':
        config.style = videoPreset;
        config.duration = videoDuration;
        break;
      case 'podcast':
        config.voiceStyle = String(podcastSpeakers);
        config.voiceA = voiceA;
        config.voiceB = voiceB;
        config.duration = 'long';
        config.showName = showName.trim() || podcastSettings.showName;
        config.hostAName = hostAName.trim() || podcastSettings.hostAName;
        config.hostBName = hostBName.trim() || podcastSettings.hostBName;
        config.content = podcastInputMode === 'paste' ? podcastContent.trim() : '';
        onPodcastSettingsChange?.({
          showName: config.showName,
          hostAName: config.hostAName,
          hostBName: config.hostBName,
        });
        break;
    }

    onGenerate(config);
    onClose();
  };

  const ModalHeader = () => (
    <div className="flex items-center justify-between p-8 pb-4">
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ backgroundColor: `${typeColors[type]}1A`, color: typeColors[type] }}
        >
          <i className={`${typeIcons[type]} text-xl`}></i>
        </div>
        <h3 className="text-xl font-medium text-white">生成{title}</h3>
      </div>
      <button
        onClick={onClose}
        className="w-12 h-12 flex items-center justify-center rounded-full bg-white/5 text-white/40 hover:text-white hover:bg-white/10 transition-all border border-white/5"
      >
        <i className="ri-close-line text-2xl"></i>
      </button>
    </div>
  );

  const InstructionsSection = () => (
    <div>
      <div className="text-[14px] font-medium text-white/40 mb-4">
        {type === 'article' && 'AI 应着重于哪些方面？'}
        {type === 'image' && imageType === 'infographic' ? '信息图设计需要着重于哪些方面？' : '海报设计需要着重于哪些方面？'}
        {type === 'video' && '视频制作需要着重于哪些方面？'}
        {type === 'podcast' && '本期节目应着重于哪些方面？'}
      </div>
      <div className="bg-[#141414] border border-white/5 rounded-[24px] overflow-hidden focus-within:border-[#6680FF]/30 transition-all shadow-inner">
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder={
            type === 'article' ? '深入分析战术变化与球员表现。' :
            type === 'image' ? (imageType === 'infographic' ? '突出数据对比，使用图表展示。' : '突出关键数据，配色鲜明。') :
            type === 'video' ? '快节奏，配上热门BGM。' :
            '深入讲解虎扑梗与网络表情包的流行背景。'
          }
          className="w-full h-[140px] bg-transparent p-6 text-white/80 placeholder:text-white/10 outline-none resize-none text-[15px] leading-relaxed"
        ></textarea>
        <div className="px-6 pb-6 flex flex-wrap gap-2">
          {getSuggestions().map(tag => (
            <button
              key={tag}
              onClick={() => setInstructions(prev => prev + (prev ? ' ' : '') + tag)}
              className="px-3 py-1.5 rounded-lg border border-white/10 text-[12px] text-white/40 hover:bg-white/5 hover:text-white/60 transition-all"
            >
              + {tag}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const LanguageRow = () => (
    <div className="flex gap-12">
      <div className="flex-1">
        <div className="text-[14px] font-medium text-white/40 mb-3">语言</div>
        <div className="relative group">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full bg-[#141414] border border-white/5 rounded-2xl px-5 py-4 text-white/80 appearance-none focus:outline-none focus:border-[#6680FF]/50 transition-all cursor-pointer"
          >
            <option>中文</option>
            <option>English</option>
            <option>日本語</option>
            <option>Français</option>
          </select>
          <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-white/20">
            <i className="ri-arrow-down-s-line text-xl"></i>
          </div>
        </div>
      </div>
    </div>
  );

  const Footer = () => (
    <div className="flex items-center justify-between p-8 pt-0">
      <div className="text-[12px] text-white/30">
        {type === 'podcast'
          ? (podcastInputMode === 'sources'
            ? (selectedSourceCount > 0 ? `将基于 ${selectedSourceCount} 个已选来源先生成脚本，再直接生成播客` : '请先在左侧内容库选择来源')
            : (podcastContent.trim() ? '使用粘贴内容直接生成脚本和播客' : '粘贴内容后即可直接生成播客'))
          : type === 'image'
            ? (selectedSourceCount > 0 ? `将基于 ${selectedSourceCount} 个来源生成${imageType === 'infographic' ? '信息图' : '海报'}` : '请先在左侧内容库选择来源')
            : type === 'video'
              ? (selectedSourceCount > 0 ? `将基于 ${selectedSourceCount} 个来源生成AI短视频` : '请先在左侧内容库选择来源')
              : `${selectedSourceCount} 个来源`}
      </div>
      <button
        onClick={handleGenerate}
        disabled={generating || (type === 'podcast'
          ? (podcastInputMode === 'sources' ? selectedSourceCount === 0 : !podcastContent.trim())
          : selectedSourceCount === 0)}
        className="px-10 py-4 rounded-full text-[#0A0A0A] font-semibold transition-all flex items-center gap-2 disabled:opacity-50 disabled:scale-100 active:scale-95 hover:opacity-90"
        style={{ backgroundColor: typeColors[type] === '#6680FF' ? 'white' : typeColors[type] }}
      >
        {generating ? '生成中...' : '生成'}
      </button>
    </div>
  );

  // ── Article Modal ──
  if (type === 'article') {
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[100]" onClick={onClose}>
        <div
          className="bg-[#0D0D0D] rounded-[32px] w-[880px] overflow-hidden border border-white/5 shadow-2xl animate-modal-zoom"
          onClick={(e) => e.stopPropagation()}
        >
          <ModalHeader />
          <div className="px-8 pb-8 space-y-8">
            {/* Style Grid */}
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-4">文章风格</div>
              <div className="grid grid-cols-4 gap-4">
                {articleStyles.map(s => (
                  <div
                    key={s.id}
                    onClick={() => setArticleStyle(s.id)}
                    className={`relative p-5 rounded-2xl cursor-pointer transition-all border-[1.5px] h-[160px] flex flex-col justify-between ${
                      articleStyle === s.id
                        ? 'bg-[#1A1C26] border-[#6680FF] shadow-[0_0_20px_rgba(102,128,255,0.15)]'
                        : 'bg-[#141414] border-transparent hover:border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <div className={`text-[15px] font-medium ${articleStyle === s.id ? 'text-white' : 'text-white/60'}`}>{s.title}</div>
                        {articleStyle === s.id && (
                          <div className="w-5 h-5 rounded-full bg-[#6680FF] flex items-center justify-center">
                            <i className="ri-check-line text-white text-[12px] font-bold"></i>
                          </div>
                        )}
                      </div>
                      <div className="text-[12px] leading-[1.6] text-white/30 line-clamp-3">{s.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <LanguageRow />
            <InstructionsSection />
          </div>
          <Footer />
        </div>
      </div>
    );
  }

  // ── Image Modal ──
  if (type === 'image') {
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[100]" onClick={onClose}>
        <div
          className="bg-[#0D0D0D] rounded-[32px] w-[880px] overflow-hidden border border-white/5 shadow-2xl animate-modal-zoom"
          onClick={(e) => e.stopPropagation()}
        >
          <ModalHeader />
          <div className="px-8 pb-8 space-y-8">
            {/* Image Type Selection */}
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-4">图片类型</div>
              <div className="grid grid-cols-2 gap-4">
                {imageTypes.map(t => (
                  <div
                    key={t.id}
                    onClick={() => setImageType(t.id as 'infographic' | 'poster')}
                    className={`relative p-5 rounded-2xl cursor-pointer transition-all border-[1.5px] h-[120px] flex flex-col justify-between ${
                      imageType === t.id
                        ? 'bg-[#1A1C26] border-[#FF6B35] shadow-[0_0_20px_rgba(255,107,53,0.15)]'
                        : 'bg-[#141414] border-transparent hover:border-white/10'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className={`text-[15px] font-medium ${imageType === t.id ? 'text-white' : 'text-white/60'}`}>{t.label}</div>
                      <i className={`${t.icon} text-lg ${imageType === t.id ? 'text-[#FF6B35]' : 'text-white/30'}`}></i>
                    </div>
                    <div className="text-[12px] leading-[1.6] text-white/30">{t.desc}</div>
                    {imageType === t.id && (
                      <div className="absolute top-5 right-5 w-5 h-5 rounded-full bg-[#FF6B35] flex items-center justify-center">
                        <i className="ri-check-line text-white text-[12px] font-bold"></i>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Model Selection */}
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-4">生成模型</div>
              <div className="grid grid-cols-2 gap-4">
                {imageModels.map(m => (
                  <div
                    key={m.id}
                    onClick={() => setImageModel(m.id as 'wanx' | 'nano-banana')}
                    className={`relative p-5 rounded-2xl cursor-pointer transition-all border-[1.5px] h-[140px] flex flex-col justify-between ${
                      imageModel === m.id
                        ? 'bg-[#1A1C26] border-[#FF6B35] shadow-[0_0_20px_rgba(255,107,53,0.15)]'
                        : 'bg-[#141414] border-transparent hover:border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <div className={`text-[15px] font-medium ${imageModel === m.id ? 'text-white' : 'text-white/60'}`}>{m.label}</div>
                        {imageModel === m.id && (
                          <div className="w-5 h-5 rounded-full bg-[#FF6B35] flex items-center justify-center">
                            <i className="ri-check-line text-white text-[12px] font-bold"></i>
                          </div>
                        )}
                      </div>
                      <div className="text-[12px] text-white/30 mb-3">{m.desc}</div>
                      <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/5 text-[10px] text-white/40">
                        <i className="ri-server-line"></i>
                        {m.provider}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Platform Grid */}
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-4">发布平台</div>
              <div className="grid grid-cols-4 gap-4">
                {imagePlatforms.map(p => (
                  <div
                    key={p.id}
                    onClick={() => setImagePlatform(p.id)}
                    className={`relative p-5 rounded-2xl cursor-pointer transition-all border-[1.5px] h-[180px] flex flex-col justify-between ${
                      imagePlatform === p.id
                        ? 'bg-[#1A1C26] border-[#FF6B35] shadow-[0_0_20px_rgba(255,107,53,0.15)]'
                        : 'bg-[#141414] border-transparent hover:border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-3">
                        <div className={`text-[15px] font-medium ${imagePlatform === p.id ? 'text-white' : 'text-white/60'}`}>{p.label}</div>
                        {imagePlatform === p.id && (
                          <div className="w-5 h-5 rounded-full bg-[#FF6B35] flex items-center justify-center">
                            <i className="ri-check-line text-white text-[12px] font-bold"></i>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-3 mt-3">
                        <div className="flex-1 bg-white/5 rounded-lg py-3 text-center">
                          <div className="text-[10px] text-white/30">比例</div>
                          <div className={`text-[13px] font-medium ${imagePlatform === p.id ? 'text-white' : 'text-white/50'}`}>{p.ratio}</div>
                        </div>
                        <div className="flex-1 bg-white/5 rounded-lg py-3 text-center">
                          <div className="text-[10px] text-white/30">风格</div>
                          <div className={`text-[11px] font-medium ${imagePlatform === p.id ? 'text-white' : 'text-white/50'}`}>{p.desc}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <LanguageRow />
            <InstructionsSection />
          </div>
          <Footer />
        </div>
      </div>
    );
  }

  // ── Video Modal ──
  if (type === 'video') {
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[100]" onClick={onClose}>
        <div
          className="bg-[#0D0D0D] rounded-[32px] w-[880px] overflow-hidden border border-white/5 shadow-2xl animate-modal-zoom"
          onClick={(e) => e.stopPropagation()}
        >
          <ModalHeader />
          <div className="px-8 pb-8 space-y-8">
            {/* Format Selection */}
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-4">视频格式</div>
              <div className="grid grid-cols-3 gap-4">
                {videoPresets.map(v => (
                  <div
                    key={v.id}
                    onClick={() => setVideoPreset(v.id)}
                    className={`relative p-5 rounded-2xl cursor-pointer transition-all border-[1.5px] h-[140px] flex flex-col justify-between ${
                      videoPreset === v.id
                        ? 'bg-[#1A1C26] border-[#A78BFA] shadow-[0_0_20px_rgba(167,139,250,0.15)]'
                        : 'bg-[#141414] border-transparent hover:border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <div className={`text-[15px] font-medium ${videoPreset === v.id ? 'text-white' : 'text-white/60'}`}>{v.label}</div>
                        {videoPreset === v.id && (
                          <div className="w-5 h-5 rounded-full bg-[#A78BFA] flex items-center justify-center">
                            <i className="ri-check-line text-white text-[12px] font-bold"></i>
                          </div>
                        )}
                      </div>
                      <div className="text-[12px] text-white/30">{v.desc}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-white/20">{v.ratio}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Duration */}
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-3">时长</div>
              <div className="flex bg-[#141414] rounded-full p-1 border border-white/5 h-[62px] max-w-[400px]">
                {['short', 'default', 'long'].map((d) => (
                  <button
                    key={d}
                    onClick={() => setVideoDuration(d)}
                    className={`flex-1 rounded-full text-[14px] font-medium transition-all ${
                      videoDuration === d
                        ? 'bg-[#262626] text-white shadow-lg'
                        : 'text-white/30 hover:text-white/50'
                    }`}
                  >
                    {d === 'short' ? '30s' : d === 'default' ? '1min' : '3min'}
                  </button>
                ))}
              </div>
            </div>

            <LanguageRow />
            <InstructionsSection />
          </div>
          <Footer />
        </div>
      </div>
    );
  }

  // ── Podcast Modal ──
  if (type === 'podcast') {
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[100]" onClick={onClose}>
        <div
          className="bg-[#0D0D0D] rounded-[32px] w-[880px] overflow-hidden border border-white/5 shadow-2xl animate-modal-zoom"
          onClick={(e) => e.stopPropagation()}
        >
          <ModalHeader />
          <div className="px-8 pb-8 space-y-8">
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-4">生成方式</div>
              <div className="flex bg-[#141414] rounded-full p-1 border border-white/5 h-[54px] max-w-[420px]">
                {[
                  { id: 'sources' as const, label: '用来源生成' },
                  { id: 'paste' as const, label: '粘贴文字生成' },
                ].map((option) => (
                  <button
                    key={option.id}
                    onClick={() => setPodcastInputMode(option.id)}
                    className={`flex-1 rounded-full text-[14px] font-medium transition-all ${
                      podcastInputMode === option.id
                        ? 'bg-[#262626] text-white shadow-lg'
                        : 'text-white/30 hover:text-white/50'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[14px] font-medium text-white/40 mb-4">节目信息</div>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { value: showName, setter: setShowName, label: '节目名', placeholder: podcastSettings.showName },
                  { value: hostAName, setter: setHostAName, label: '主持人 A', placeholder: podcastSettings.hostAName },
                  { value: hostBName, setter: setHostBName, label: '主持人 B', placeholder: podcastSettings.hostBName },
                ].map((field) => (
                  <div key={field.label}>
                    <div className="text-[12px] text-white/40 mb-2">{field.label}</div>
                    <input
                      value={field.value}
                      onChange={(e) => field.setter(e.target.value)}
                      placeholder={field.placeholder}
                      className="w-full rounded-2xl bg-[#141414] border border-white/5 px-4 py-3 text-sm text-white outline-none focus:border-[#10B981]/40"
                    />
                  </div>
                ))}
              </div>
            </div>

            {podcastInputMode === 'sources' ? (
              <div className="bg-[#141414] border border-white/5 rounded-[24px] p-6">
                <div className="text-[14px] font-medium text-white mb-2">基于来源自动生成脚本并合成播客</div>
                <div className="text-[13px] text-white/45 leading-relaxed">
                  会读取左侧已选来源，先自动生成双人播客脚本，再直接调用豆包播客模型合成完整音频。
                </div>
                <div className={`mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12px] ${
                  selectedSourceCount > 0
                    ? 'bg-[#10B981]/10 text-[#B5F5D5] border border-[#10B981]/20'
                    : 'bg-[#EF4444]/10 text-[#FCA5A5] border border-[#EF4444]/20'
                }`}>
                  <i className={selectedSourceCount > 0 ? 'ri-checkbox-circle-line' : 'ri-alert-line'}></i>
                  {selectedSourceCount > 0 ? `已选 ${selectedSourceCount} 个来源` : '当前还没有选择来源'}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-[14px] font-medium text-white/40 mb-4">播客内容</div>
                <div className="bg-[#141414] border border-white/5 rounded-[24px] overflow-hidden focus-within:border-[#10B981]/40 transition-all shadow-inner">
                  <textarea
                    value={podcastContent}
                    onChange={(e) => setPodcastContent(e.target.value)}
                    placeholder={`把要合成的播客内容直接贴到这里。支持双人脚本，例如：\n${hostAName || podcastSettings.hostAName}：欢迎收听本期的《${showName || podcastSettings.showName}》...\n\n${hostBName || podcastSettings.hostBName}：大家好，今天我们先从附加赛聊起。`}
                    className="w-full h-[220px] bg-transparent p-6 text-white/85 placeholder:text-white/15 outline-none resize-none text-[15px] leading-relaxed"
                  ></textarea>
                  <div className="px-6 pb-5 text-[12px] text-white/25">
                    会直接使用你贴的内容生成播客，不再依赖左侧已选素材。
                  </div>
                </div>
              </div>
            )}

            {/* Speaker Count Toggle */}
            <div>
              <div className="text-[14px] font-medium text-white/40 mb-3">主持人数量</div>
              <div className="flex bg-[#141414] rounded-full p-1 border border-white/5 h-[52px] max-w-[300px]">
                {[1, 2].map((n) => (
                  <button
                    key={n}
                    onClick={() => setPodcastSpeakers(n)}
                    className={`flex-1 rounded-full text-[14px] font-medium transition-all ${
                      podcastSpeakers === n
                        ? 'bg-[#262626] text-white shadow-lg'
                        : 'text-white/30 hover:text-white/50'
                    }`}
                  >
                    {n === 1 ? '单人' : '双人'}
                  </button>
                ))}
              </div>
            </div>

            {/* Voice Selection */}
            {podcastSpeakers === 2 && (
              <div>
                <div className="text-[14px] font-medium text-white/40 mb-4">主持人声音</div>
                <div className="flex gap-12">
                  <div className="flex-1">
                    <div className="text-[11px] text-white/30 mb-2">主持人 A · {podcastSettings.hostAName}</div>
                    <div className="flex items-center gap-2">
                      <select
                        value={voiceA}
                        onChange={(e) => setVoiceA(e.target.value)}
                        className="flex-1 rounded-xl bg-[#141414] border border-white/10 px-4 py-3 text-[13px] text-white outline-none focus:border-[#10B981]/50 cursor-pointer appearance-none"
                        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23A0A0A0'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', backgroundSize: '16px' }}
                      >
                        <optgroup label="女声">
                          {podcastVoices.filter(v => v.gender === '女').map(v => (
                            <option key={v.id} value={v.id}>{v.label} - {v.desc}</option>
                          ))}
                        </optgroup>
                        <optgroup label="男声">
                          {podcastVoices.filter(v => v.gender === '男').map(v => (
                            <option key={v.id} value={v.id}>{v.label} - {v.desc}</option>
                          ))}
                        </optgroup>
                      </select>
                      {/* Play preview button */}
                      {preGeneratedPreviews[voiceA] && (
                        <button
                          onClick={() => togglePreview('A')}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                            playingPreview === 'A'
                              ? 'bg-[#10B981] text-white'
                              : 'bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20'
                          }`}
                          title={playingPreview === 'A' ? '暂停' : '播放预览'}
                        >
                          <i className={`${playingPreview === 'A' ? 'ri-pause-line' : 'ri-play-line'}`}></i>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="text-[11px] text-white/30 mb-2">主持人 B · {podcastSettings.hostBName}</div>
                    <div className="flex items-center gap-2">
                      <select
                        value={voiceB}
                        onChange={(e) => setVoiceB(e.target.value)}
                        className="flex-1 rounded-xl bg-[#141414] border border-white/10 px-4 py-3 text-[13px] text-white outline-none focus:border-[#10B981]/50 cursor-pointer appearance-none"
                        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23A0A0A0'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', backgroundSize: '16px' }}
                      >
                        <optgroup label="女声">
                          {podcastVoices.filter(v => v.gender === '女').map(v => (
                            <option key={v.id} value={v.id}>{v.label} - {v.desc}</option>
                          ))}
                        </optgroup>
                        <optgroup label="男声">
                          {podcastVoices.filter(v => v.gender === '男').map(v => (
                            <option key={v.id} value={v.id}>{v.label} - {v.desc}</option>
                          ))}
                        </optgroup>
                      </select>
                      {/* Play preview button */}
                      {preGeneratedPreviews[voiceB] && (
                        <button
                          onClick={() => togglePreview('B')}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                            playingPreview === 'B'
                              ? 'bg-[#10B981] text-white'
                              : 'bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20'
                          }`}
                          title={playingPreview === 'B' ? '暂停' : '播放预览'}
                        >
                          <i className={`${playingPreview === 'B' ? 'ri-pause-line' : 'ri-play-line'}`}></i>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          <Footer />
        </div>
      </div>
    );
  }

  return null;
};

const StudioPanel: React.FC<StudioPanelProps> = ({
  selectedSourceCount,
  onGenerate,
  outputs,
  generating,
  generationStatus,
  podcastSettings,
  onPodcastSettingsChange,
  onDropCard,
  onRegenerate,
  modalType,
  onModalClose
}) => {
  const [internalModalType, setInternalModalType] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [editingOutput, setEditingOutput] = useState<Output | null>(null);
  const [regenStyle, setRegenStyle] = useState('default');
  const [seoTitles, setSeoTitles] = useState<{ platform: string; titles: string[] }[]>([]);
  const [seoLoading, setSeoLoading] = useState(false);

  // Use external modalType if provided, otherwise use internal
  const activeModalType = modalType ?? internalModalType;
  const handleModalClose = () => {
    setInternalModalType(null);
    onModalClose?.();
  };

  const fetchSeoTitles = async () => {
    setSeoLoading(true);
    try {
      const res = await fetch('/api/seo-titles/generate-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editingOutput?.title, content: editingOutput?.content || '' }),
      });
      const data = await res.json();
      if (data.results) {
        setSeoTitles(data.results);
      }
    } catch { /* ignore */ }
    setSeoLoading(false);
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const data = e.dataTransfer.getData('application/x-generative-card');
    if (data && onDropCard) {
      try {
        const card = JSON.parse(data) as GenerativeCard;
        onDropCard(card);
      } catch { /* ignore invalid data */ }
    }
  };

  // Reset SEO titles when editing output changes
  useEffect(() => {
    setSeoTitles([]);
    setSeoLoading(false);
  }, [editingOutput]);

  const generators = [
    { id: 'article', title: '文章', icon: 'ri-article-line', color: '#6680FF', bgColor: 'rgba(102, 128, 255, 0.12)' },
    { id: 'image', title: '图片', icon: 'ri-image-line', color: '#FF6B35', bgColor: 'rgba(255, 107, 53, 0.12)' },
    { id: 'video', title: '视频', icon: 'ri-video-line', color: '#A78BFA', bgColor: 'rgba(167, 139, 250, 0.12)' },
    { id: 'podcast', title: '播客', icon: 'ri-mic-line', color: '#10B981', bgColor: 'rgba(16, 185, 129, 0.12)' },
  ];

  const getIcon = (type: string) => {
    switch (type) {
      case 'article': return 'ri-article-line';
      case 'image': return 'ri-image-line';
      case 'video': return 'ri-video-line';
      case 'podcast': return 'ri-mic-line';
      default: return 'ri-file-line';
    }
  };

  const getIconColor = (type: string) => {
    switch (type) {
      case 'article': return '#6680FF';
      case 'image': return '#FF6B35';
      case 'video': return '#A78BFA';
      case 'podcast': return '#10B981';
      default: return '#A0A0A0';
    }
  };

  return (
    <>
      <aside className="w-[320px] flex flex-col bg-[#141414] rounded-2xl overflow-hidden shrink-0 border border-white/10">
        <div className="p-4 border-b border-white/5">
          <h2 className="text-xs font-semibold text-white">Studio</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3 custom-scrollbar">
          <div className="p-2 grid grid-cols-2 gap-2">
            {generators.map(gen => (
              <div
                key={gen.id}
                onClick={() => setInternalModalType(gen.id)}
                className="group relative h-[84px] rounded-2xl cursor-pointer transition-all border border-transparent hover:border-white/10 flex flex-col justify-between p-3"
                style={{ backgroundColor: gen.bgColor }}
              >
                <div className="flex justify-between items-start w-full">
                  <i className={`${gen.icon} text-lg opacity-80`} style={{ color: gen.color }}></i>
                  <div className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <i className="ri-arrow-right-s-line text-sm text-white/40"></i>
                  </div>
                </div>
                <div className="text-[11px] font-medium leading-tight opacity-90" style={{ color: gen.color }}>
                  {gen.title}
                </div>
              </div>
            ))}
          </div>

          <div className="px-1 py-4">
            <div className="h-px bg-white/5 mb-4"></div>
            
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`rounded-xl transition-all p-2 ${
                isDragOver ? 'bg-[#6680FF]/10 border border-[#6680FF]/30 border-dashed' : ''
              }`}
            >
              {isDragOver && (
                <div className="text-center py-3 text-[11px] text-[#6680FF]">
                  <i className="ri-download-line text-lg mb-1 block"></i>
                  拖放卡片到此处
                </div>
              )}
              
              <div className="text-[10px] text-[#666666] font-medium px-1 mb-2">
                产出 ({outputs.length})
              </div>
              
              <div className="space-y-1.5">
                {/* Generation Progress Card */}
                {generating && generationStatus && (
                  <div className="p-3 rounded-xl bg-[#1A1A1A] border border-[#10B981]/30 animate-pulse">
                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-[#10B981]/20 flex items-center justify-center">
                        <i className="ri-loader-4-line text-[#10B981] text-xs animate-spin"></i>
                      </div>
                      <div className="flex-1">
                        <div className="text-[11px] text-white font-medium">{generationStatus.message}</div>
                        <div className="text-[9px] text-[#666666] mt-0.5">
                          {generationStatus.phase === 'script' && 'AI 正在分析素材并编写脚本...'}
                          {generationStatus.phase === 'tts' && '语音合成引擎正在工作...'}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse"></div>
                        <div className="w-1.5 h-1.5 rounded-full bg-[#10B981]/50 animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                        <div className="w-1.5 h-1.5 rounded-full bg-[#10B981]/30 animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                      </div>
                    </div>
                  </div>
                )}

                {outputs.length === 0 && !generating ? (
                  <div className="text-center py-6 text-[#666666] text-[11px]">
                    暂无产出
                  </div>
                ) : (
                  outputs.map(output => (
                    <div
                      key={output.id}
                      onClick={() => setEditingOutput(output)}
                      className="p-3 rounded-xl bg-[#1A1A1A] hover:bg-[#202020] transition-colors cursor-pointer border border-white/5 group"
                    >
                      <div className="flex items-center gap-2">
                        <i className={`${getIcon(output.type)} text-sm`} style={{ color: getIconColor(output.type) }}></i>
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] text-[#A0A0A0] line-clamp-1">{output.title}</div>
                          <div className="text-[9px] text-[#666666] mt-0.5">{output.time}</div>
                        </div>
                        {output.url && (
                          <a
                            href={output.url}
                            download={`${output.title}.png`}
                            onClick={(e) => e.stopPropagation()}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-[#2A2A2A]"
                          >
                            <i className="ri-download-2-line text-[#6680FF] text-xs"></i>
                          </a>
                        )}
                        <i className="ri-settings-3-line text-[#666666] group-hover:text-white transition-colors text-xs"></i>
                      </div>
                      {output.content && output.type !== 'podcast' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(output.content || '');
                          }}
                          className="mt-2 w-full py-1 text-[9px] rounded-lg bg-[#1A1A1A] text-[#666666] hover:text-white hover:bg-[#202020] transition-colors border border-white/5"
                        >
                          <i className="ri-file-copy-line mr-1"></i>复制全文
                        </button>
                      )}
                      {output.type === 'podcast' && output.url && (
                        <div className="mt-2 flex items-center gap-2">
                          <audio
                            src={output.url}
                            controls
                            className="flex-1 h-8 rounded-lg"
                            onClick={(e) => e.stopPropagation()}
                          />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const a = document.createElement('a');
                              a.href = output.url || '';
                              a.download = `${output.title || 'podcast'}.mp3`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                            }}
                            className="px-2 py-2 text-[9px] rounded-lg bg-[#1A1A1A] text-[#666666] hover:text-white hover:bg-[#202020] transition-colors border border-white/5"
                            title="下载音频"
                          >
                            <i className="ri-download-line"></i>
                          </button>
                        </div>
                      )}
                      {output.type === 'video' && output.url && (
                        <div className="mt-2 flex items-center gap-2">
                          <video
                            src={output.url}
                            controls
                            className="flex-1 rounded-lg bg-black"
                            onClick={(e) => e.stopPropagation()}
                          />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const a = document.createElement('a');
                              a.href = output.url || '';
                              a.download = `${output.title || 'video'}.mp4`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                            }}
                            className="px-2 py-2 text-[9px] rounded-lg bg-[#1A1A1A] text-[#666666] hover:text-white hover:bg-[#202020] transition-colors border border-white/5"
                            title="下载视频"
                          >
                            <i className="ri-download-line"></i>
                          </button>
                        </div>
                      )}
                      {output.type === 'podcast' && !output.url && output.content && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(output.content || '');
                          }}
                          className="mt-2 w-full py-1 text-[9px] rounded-lg bg-[#1A1A1A] text-[#666666] hover:text-white hover:bg-[#202020] transition-colors border border-white/5"
                        >
                          <i className="ri-file-copy-line mr-1"></i>复制脚本
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-white/5 bg-black/20">
          <div className="text-center text-[10px] text-[#666666]">
            {selectedSourceCount} 个来源已选择
          </div>
        </div>
      </aside>

      {activeModalType && (
        <GeneratorModal
          type={activeModalType}
          title={generators.find(g => g.id === activeModalType)?.title || ''}
          onClose={handleModalClose}
          onGenerate={(config) => onGenerate(activeModalType, config)}
          generating={generating}
          selectedSourceCount={selectedSourceCount}
          podcastSettings={podcastSettings}
          onPodcastSettingsChange={onPodcastSettingsChange}
        />
      )}

      {/* Regenerate Modal */}
      {editingOutput && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
          onClick={() => setEditingOutput(null)}
        >
          <div
            className="bg-[#141414] rounded-2xl p-6 w-[340px] animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-semibold text-white">重新生成</h3>
                <p className="text-[10px] text-[#666666] mt-1">{editingOutput.title}</p>
              </div>
              <button
                onClick={() => setEditingOutput(null)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#666666] hover:text-white hover:bg-[#1A1A1A] transition-all"
              >
                <i className="ri-close-line text-lg"></i>
              </button>
            </div>

            {editingOutput.type === 'article' && (
              <>
                <div className="text-[11px] text-[#666666] mb-2">文章风格</div>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {[
                    { id: 'default', label: '专业分析' },
                    { id: 'hupu', label: '虎扑风格' },
                    { id: 'espn', label: 'ESPN深度' },
                    { id: 'viral', label: '爆款文案' },
                  ].map(s => (
                    <button
                      key={s.id}
                      onClick={() => setRegenStyle(s.id)}
                      className={`py-2.5 px-3 rounded-xl text-[11px] font-medium text-left transition-all ${
                        regenStyle === s.id
                          ? 'bg-white text-[#0A0A0A]'
                          : 'bg-[#1A1A1A] text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {editingOutput.type === 'image' && (
              <>
                <div className="text-[11px] text-[#666666] mb-2">发布平台</div>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {[
                    { id: 'xiaohongshu', label: '小红书', ratio: '3:4' },
                    { id: 'x', label: 'X/Twitter', ratio: '16:9' },
                    { id: 'douyin', label: '抖音', ratio: '9:16' },
                    { id: 'weibo', label: '微博', ratio: '1:1' },
                  ].map(s => (
                    <button
                      key={s.id}
                      onClick={() => setRegenStyle(s.id)}
                      className={`py-2.5 px-3 rounded-xl text-[11px] font-medium text-left transition-all ${
                        regenStyle === s.id
                          ? 'bg-white text-[#0A0A0A]'
                          : 'bg-[#1A1A1A] text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      <div>{s.label}</div>
                      <div className="text-[9px] opacity-60">{s.ratio}</div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* SEO Title Suggestions */}
            {(editingOutput.type === 'article' || editingOutput.type === 'image') && (
              <div className="border-t border-white/5 pt-3 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-[11px] text-[#666666]">爆款标题推荐</div>
                  <button
                    onClick={fetchSeoTitles}
                    disabled={seoLoading}
                    className="text-[9px] px-2 py-1 rounded-lg bg-[#6680FF]/10 text-[#6680FF] hover:bg-[#6680FF]/20 transition-all disabled:opacity-50 flex items-center gap-1"
                  >
                    <i className="ri-magic-line"></i>
                    {seoLoading ? '生成中...' : 'AI 优化'}
                  </button>
                </div>
                {seoTitles.length > 0 && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                    {seoTitles.map((platformResult, idx) => (
                      <div key={idx} className="text-[9px] text-[#A0A0A0]">
                        <div className="text-[#666666] mb-0.5">
                          {platformResult.platform === 'xiaohongshu' ? '小红书' :
                           platformResult.platform === 'x' ? 'X/Twitter' :
                           platformResult.platform === 'douyin' ? '抖音' : '微博'}
                        </div>
                        <div className="space-y-0.5">
                          {platformResult.titles?.slice(0, 3).map((t: string, ti: number) => (
                            <div
                              key={ti}
                              className="px-2 py-1 bg-[#1A1A1A] rounded-lg hover:bg-[#202020] cursor-pointer truncate transition-colors"
                              onClick={() => {
                                setEditingOutput(prev => prev ? { ...prev, title: t } : null);
                              }}
                            >
                              {t}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={() => {
                const config: GenerateConfig = {};
                if (editingOutput.type === 'article') config.style = regenStyle;
                else if (editingOutput.type === 'image') config.style = regenStyle;
                onRegenerate?.(editingOutput, config);
                setEditingOutput(null);
              }}
              disabled={generating}
              className="w-full py-3 bg-white text-[#0A0A0A] rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {generating ? '重新生成中...' : '重新生成'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default StudioPanel;
