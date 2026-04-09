// SEO title generation service - platform-optimized titles
import { getPromptTemplate } from './prompt-templates';

export type Platform = 'xiaohongshu' | 'x' | 'douyin' | 'weibo';

export interface SeoTitleResult {
  platform: Platform;
  titles: string[];
}

const platformPrompts: Record<Platform, string> = {
  xiaohongshu: `你是小红书标题专家。请根据内容生成5个吸引眼球的小红书风格标题。
要求：
- 使用emoji增强表现力（最多2个）
- 包含数字或悬念
- 口语化、情绪化表达
- 长度15-25字
- 常用词汇：震惊、绝了、必看、神仙、封神、太香了

返回JSON格式：{"titles": ["标题1", "标题2", ...]}`,

  x: `你是X/Twitter标题专家。请根据内容生成5个适合X平台的标题。
要求：
- 简洁有力，不超过140字符
- 使用话题标签（最多2个）
- 包含数据或争议观点
- 英文或中英混合
- 常用格式：数字开头、问题式、"Breaking"风格

返回JSON格式：{"titles": ["标题1", "标题2", ...]}`,

  douyin: `你是抖音标题专家。请根据内容生成5个抖音风格标题。
要求：
- 短平快，10-20字
- 使用热门标签词：太燃了、炸裂、神仙操作、绝杀
- 制造紧迫感：速看、刚刚
- 情绪化、感叹号
- 口语化表达

返回JSON格式：{"titles": ["标题1", "标题2", ...]}`,

  weibo: `你是微博标题专家。请根据内容生成5个微博风格标题。
要求：
- 包含热搜话题标签
- 信息密度高
- 客观中带观点
- 长度20-40字
- 使用"#"话题"#"格式

返回JSON格式：{"titles": ["标题1", "标题2", ...]}`,
};

export async function generateSeoTitles(
  title: string,
  content: string,
  platform: Platform
): Promise<SeoTitleResult> {
  const API_KEY = process.env.DASHSCOPE_API_KEY || '';

  const prompt = `${platformPrompts[platform]}

原始标题：${title}
内容摘要：${content.slice(0, 500)}`;

  try {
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
            { role: 'system', content: '你是专业的社交媒体内容优化专家。请严格按照JSON格式输出。' },
            { role: 'user', content: prompt }
          ]
        },
        parameters: { result_format: 'message' }
      })
    });

    const data = await response.json();
    const outputText = data.output?.choices?.[0]?.message?.content || '';

    // Parse JSON
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        platform,
        titles: parsed.titles || [title],
      };
    }
  } catch (error) {
    console.error('SEO title generation error:', error);
  }

  // Fallback: return original title
  return { platform, titles: [title] };
}

// Generate titles for all platforms at once
export async function generateAllPlatformTitles(
  title: string,
  content: string
): Promise<SeoTitleResult[]> {
  const platforms: Platform[] = ['xiaohongshu', 'x', 'douyin', 'weibo'];

  const results = await Promise.allSettled(
    platforms.map(platform => generateSeoTitles(title, content, platform))
  );

  return results
    .filter((r): r is PromiseFulfilledResult<SeoTitleResult> => r.status === 'fulfilled')
    .map(r => r.value);
}
