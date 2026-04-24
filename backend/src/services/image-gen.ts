// Image Generation Service with multiple model support
// Supports: Nano Banana (via Replicate), Wanx (via DashScope), and Canvas fallback

import { getArticlesByIds } from './newsfeed-api';
import { generatePoster as generateCanvasPoster } from './poster-gen';
import {
  generateNanoBananaImage,
  generateNanoBananaPrompt,
  queueNanoBananaGeneration,
  NanoBananaConfig,
} from './nano-banana-gen';

function getDashScopeApiKey(): string {
  return process.env.DASHSCOPE_API_KEY || '';
}

export interface ImageGenConfig {
  platform?: 'xiaohongshu' | 'x' | 'douyin' | 'weibo';
  style?: string;
  instructions?: string;
  imageType?: 'infographic' | 'poster';
  imageModel?: 'wanx' | 'nano-banana';
}

export interface ImageGenResult {
  imageUrl: string;
  prompt: string;
  useCanvasFallback?: boolean;
  modelUsed?: string;
}

const platformStyles: Record<string, { size: string; styleHint: string }> = {
  xiaohongshu: { size: '720*960', styleHint: '小红书风格，清新明亮，适合分享' },
  x: { size: '1280*720', styleHint: 'Twitter/X风格，简洁大气' },
  douyin: { size: '720*1280', styleHint: '抖音竖屏，视觉冲击力强' },
  weibo: { size: '1024*1024', styleHint: '微博风格，信息密度适中' },
};

const imageTypeStyles: Record<string, { prompt: string }> = {
  infographic: {
    prompt: '信息图表设计，数据可视化，现代扁平风格，清晰的统计图表，专业的配色方案，适合社交媒体分享',
  },
  poster: {
    prompt: '宣传海报设计，电影级构图，戏剧性光影，大胆的字体排版，运动感强烈，NBA主题配色',
  },
};

/**
 * Generate image prompt from article content using qwen-max
 */
export async function generateImagePrompt(
  sourceIds: string[],
  config: ImageGenConfig
): Promise<string> {
  const API_KEY = getDashScopeApiKey();
  const articles = await getArticlesByIds(sourceIds);

  const sourceContext = articles.map(a =>
    `【${a.source || 'NBA'}】${a.caption || '无标题'}\n内容: ${a.content || a.caption || '(无详细内容)'}`
  ).join('\n\n');

  const platformInfo = platformStyles[config.platform || 'xiaohongshu'];
  const imageTypeInfo = imageTypeStyles[config.imageType || 'infographic'];

  const prompt = `你是一位专业的NBA内容视觉设计师。请根据以下素材生成一张${config.imageType === 'poster' ? '宣传海报' : '信息图'}的图像描述。

素材内容：
${sourceContext}

平台要求：${platformInfo.styleHint}
尺寸：${platformInfo.size}
风格要求：${imageTypeInfo.prompt}
${config.instructions ? `额外要求：${config.instructions}` : ''}

请输出一段简洁的图像描述（100字左右），用于AI图像生成。描述应包含：
1. 主体元素（球员、比赛场景、数据可视化等）
2. 色彩风格（NBA主题色、球队配色等）
3. 构图建议（主体位置、背景元素）

只输出图像描述，不要其他内容。`;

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
          { role: 'system', content: '你是专业的NBA内容视觉设计师，擅长将文章内容转化为视觉设计描述。' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: { result_format: 'message' }
    }),
  });

  const data = await response.json();
  return data.output?.choices?.[0]?.message?.content || 'NBA比赛精彩瞬间，球员扣篮特写，背景为球场灯光，蓝紫色调，动感十足';
}

/**
 * Generate image using Wanx model (via DashScope)
 */
async function generateWanxImage(
  sourceIds: string[],
  config: ImageGenConfig
): Promise<ImageGenResult> {
  const API_KEY = getDashScopeApiKey();
  const prompt = await generateImagePrompt(sourceIds, config);

  if (!API_KEY) {
    throw new Error('DashScope API key is not configured');
  }

  // Call Wanx image generation API
  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/image-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'wanx-v1',
      input: {
        prompt: prompt,
      },
      parameters: {
        size: config.platform === 'douyin' ? '1024x1792' : '1024x1024',
        n: 1,
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Wanx API error: ${error}`);
  }

  const data = await response.json();
  const imageUrl = data.output?.results?.[0]?.url;

  if (!imageUrl) {
    throw new Error('No image URL in response');
  }

  return {
    imageUrl,
    prompt,
    modelUsed: 'wanx',
  };
}

/**
 * Generate image using Canvas fallback
 */
async function generateCanvasImage(
  sourceIds: string[],
  config: ImageGenConfig
): Promise<ImageGenResult> {
  const prompt = await generateImagePrompt(sourceIds, config);
  const articles = await getArticlesByIds(sourceIds);
  const title = articles.length > 0 ? articles[0].caption?.slice(0, 50) || 'NBA精彩内容' : 'NBA精彩内容';
  const content = articles.length > 0 ? articles[0].content?.slice(0, 200) || prompt : prompt;

  try {
    const canvasResult = await generateCanvasPoster({
      platform: config.platform || 'xiaohongshu',
      title,
      content: content.slice(0, 150),
      highlights: articles.length > 1 ? articles.slice(1, 3).map(a => a.caption?.slice(0, 30) || '') : [],
      imageType: config.imageType || 'infographic',
    });

    return {
      imageUrl: canvasResult.dataUrl,
      prompt,
      useCanvasFallback: true,
      modelUsed: 'canvas',
    };
  } catch (error) {
    console.error('[ImageGen] Canvas generation error:', error);
    throw error;
  }
}

/**
 * Generate image with the selected model
 */
export async function generateImage(
  sourceIds: string[],
  config: ImageGenConfig
): Promise<ImageGenResult> {
  const model = config.imageModel || 'nano-banana';

  console.log(`[ImageGen] Generating image using model: ${model}, type: ${config.imageType || 'infographic'}`);

  try {
    switch (model) {
      case 'nano-banana':
        try {
          const result = await generateNanoBananaImage(sourceIds, config);
          return { ...result, modelUsed: 'nano-banana' };
        } catch (error) {
          console.warn('[ImageGen] Nano Banana failed, falling back to Wanx:', error);
          // Fall through to Wanx
        }

      case 'wanx':
        try {
          return await generateWanxImage(sourceIds, config);
        } catch (error) {
          console.warn('[ImageGen] Wanx failed, falling back to Canvas:', error);
          // Fall through to Canvas
        }

      default:
        return await generateCanvasImage(sourceIds, config);
    }
  } catch (error) {
    console.error('[ImageGen] All generation methods failed:', error);
    throw error;
  }
}

/**
 * Generate image with full workflow (prompt + image)
 */
export async function generateImageWithAI(
  sourceIds: string[],
  config: ImageGenConfig
): Promise<{
  imageUrl: string;
  prompt: string;
  title: string;
  description: string;
  modelUsed: string;
}> {
  const imageResult = await generateImage(sourceIds, config);
  const articles = await getArticlesByIds(sourceIds);

  // Generate title from articles
  const title = articles.length > 0
    ? articles[0].caption?.slice(0, 50) || 'NBA精彩内容'
    : 'NBA精彩内容';

  // Generate short description
  const description = articles.length > 0
    ? articles.map(a => a.caption).filter(Boolean).slice(0, 3).join(' | ')
    : '';

  return {
    imageUrl: imageResult.imageUrl,
    prompt: imageResult.prompt,
    title,
    description,
    modelUsed: imageResult.modelUsed || 'unknown',
  };
}

// Backward compatibility exports
export { generateCanvasPoster };
export const generatePosterWithAI = generateImageWithAI;
