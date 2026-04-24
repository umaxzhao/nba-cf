// Video Generation Service with FFmpeg fallback
import { getArticlesByIds } from './newsfeed-api';
import { generateSimpleVideo } from './video_worker';

function getApiKey(): string {
  return process.env.DASHSCOPE_API_KEY || '';
}

export interface VideoGenConfig {
  platform?: 'douyin' | 'x' | 'weibo';
  duration?: 'short' | 'default' | 'long'; // 30s, 1min, 3min
  style?: string;
  instructions?: string;
}

export interface VideoGenResult {
  videoUrl: string;
  prompt: string;
  duration: number;
  useFFmpegFallback?: boolean;
}

const platformVideoStyles: Record<string, { aspectRatio: string; styleHint: string }> = {
  douyin: { aspectRatio: '9:16', styleHint: '抖音竖屏短视频，快节奏，视觉冲击力强，适合移动端' },
  x: { aspectRatio: '16:9', styleHint: 'Twitter/X横屏视频，简洁大气，适合桌面端观看' },
  weibo: { aspectRatio: '1:1', styleHint: '微博方屏视频，信息密度适中' },
};

const durationMap: Record<string, number> = {
  short: 30, // 30 seconds (approximate)
  default: 60, // 1 minute
  long: 180, // 3 minutes
};

/**
 * Generate video prompt from article content using qwen-max
 */
export async function generateVideoPrompt(
  sourceIds: string[],
  config: VideoGenConfig
): Promise<string> {
  const API_KEY = getApiKey();
  const articles = await getArticlesByIds(sourceIds);

  const sourceContext = articles.map(a =>
    `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
  ).join('\n\n');

  const platformInfo = platformVideoStyles[config.platform || 'douyin'];
  const targetDuration = durationMap[config.duration || 'default'];

  const prompt = `你是一位专业的NBA短视频内容策划师。请根据以下素材生成一段视频画面描述。

素材内容：
${sourceContext}

平台要求：${platformInfo.styleHint}
比例：${platformInfo.aspectRatio}
目标时长：约${targetDuration}秒
${config.instructions ? `额外要求：${config.instructions}` : ''}

请输出一段简洁的视频画面描述（150字左右），用于AI视频生成。描述应包含：
1. 主体动作（球员动作、比赛场景、观众反应等）
2. 视觉风格（镜头运动、色调、特效等）
3. 节奏感（快慢切换、高潮节点）

只输出视频画面描述，不要其他内容。`;

  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'qwen-max',
      input: {
        messages: [
          { role: 'system', content: '你是专业的NBA短视频内容策划师，擅长将文章内容转化为视频画面描述。' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: { result_format: 'message' }
    }),
  });

  const data = await response.json();
  return data.output?.choices?.[0]?.message?.content || 'NBA球员精彩扣篮瞬间，慢动作回放，背景球场灯光闪烁，观众欢呼，蓝紫色滤镜';
}

/**
 * Generate video using FFmpeg fallback
 * (DashScope video generation models may not be available)
 */
export async function generateVideoWithAI(
  sourceIds: string[],
  config: VideoGenConfig
): Promise<VideoGenResult> {
  // First generate the video prompt using AI
  const videoPrompt = await generateVideoPrompt(sourceIds, config);

  // Use FFmpeg-based video generation as primary method
  // (DashScope wanx video models require special activation)
  const articles = await getArticlesByIds(sourceIds);
  const title = articles.length > 0 ? articles[0].caption?.slice(0, 40) || 'NBA精彩瞬间' : 'NBA精彩瞬间';
  const content = videoPrompt;

  try {
    const ffmpegResult = await generateSimpleVideo(
      title,
      content,
      config.platform || 'douyin'
    );

    return {
      videoUrl: ffmpegResult.videoUrl,
      prompt: videoPrompt,
      duration: ffmpegResult.duration,
      useFFmpegFallback: true,
    };
  } catch (error) {
    console.error('[VideoGen] FFmpeg video generation error:', error);
    return {
      videoUrl: '',
      prompt: videoPrompt,
      duration: 0,
      useFFmpegFallback: true,
    };
  }
}

/**
 * Generate video with full workflow
 * For longer durations, generate script first then use as context for video prompt
 */
export async function generateVideoFull(
  sourceIds: string[],
  config: VideoGenConfig
): Promise<{
  videoUrl: string;
  prompt: string;
  script: string;
  duration: number;
  title: string;
}> {
  const [videoResult, articles] = await Promise.all([
    generateVideoWithAI(sourceIds, config),
    getArticlesByIds(sourceIds),
  ]);

  // Generate title
  const title = articles.length > 0
    ? articles[0].caption?.slice(0, 40) || 'NBA精彩瞬间'
    : 'NBA精彩瞬间';

  // Generate short script/description for reference
  const script = articles.length > 0
    ? articles.map(a => a.content || a.caption).filter(Boolean).slice(0, 2).join('\n\n')
    : '';

  return {
    videoUrl: videoResult.videoUrl,
    prompt: videoResult.prompt,
    script,
    duration: videoResult.duration,
    title,
  };
}