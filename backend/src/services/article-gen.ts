import { getPromptTemplate } from './prompt-templates';
import { prisma } from './database';

function getApiKey(): string {
  return process.env.DASHSCOPE_API_KEY || '';
}

const MODEL = 'qwen-max';

interface Article {
  title: string;
  content: string;
  highlights: string[];
  sources: string[]; // 改为 string[] 类型
  style: string;
  createdAt: string;
}

export async function generateArticle(
  sourceIds: string[], // 改为 string[] 类型
  style: string,
  customTitle?: string
): Promise<Article> {
  const API_KEY = getApiKey();

  // 从数据库获取实际内容
  const articles = await prisma.newsfeed.findMany({
    where: { id: { in: sourceIds } }
  });

  const sources = articles.map(a => ({
    platform: a.source || 'NBA',
    title: a.caption || '无标题',
    content: a.content || a.caption || '(无详细内容)'
  }));

  const stylePrompt = getStylePrompt(style);
  const sourceContext = sources.map(s =>
    `【${s.platform}】${s.title}\n内容: ${s.content}`
  ).join('\n\n');

  const prompt = `${stylePrompt}\n\n请根据以下素材生成一篇NBA分析文章：\n\n${sourceContext}\n\n${customTitle ? `标题要求: ${customTitle}` : ''}\n\n请按以下JSON格式输出：\n{\n  "title": "文章标题",\n  "content": "正文内容（分段，每段之间用\\n\\n分隔）",\n  "highlights": ["数据亮点1", "数据亮点2", "数据亮点3"]\n}`;

  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      input: {
        messages: [
          { role: 'system', content: '你是专业的NBA内容编辑，擅长撰写篮球分析文章。请严格按照JSON格式输出。' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: {
        result_format: 'message'
      }
    })
  });

  const data = await response.json();
  const outputText = data.output?.choices?.[0]?.message?.content || '';

  // Parse JSON from response
  try {
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        title: parsed.title || 'NBA分析报告',
        content: parsed.content || outputText,
        highlights: parsed.highlights || [],
        sources: sourceIds,
        style,
        createdAt: new Date().toISOString()
      };
    }
  } catch (e) {
    console.error('JSON parse error:', e);
  }

  // Fallback: return raw text as content
  return {
    title: customTitle || 'NBA分析报告',
    content: outputText,
    highlights: [],
    sources: sourceIds,
    style,
    createdAt: new Date().toISOString()
  };
}

function getStylePrompt(style: string): string {
  const styles = {
    default: '撰写一篇专业的NBA赛后分析文章，结构清晰，数据详实。',
    hupu: '撰写一篇虎扑风格的篮球分析文章，语言接地气，有老球迷的感觉，适当使用圈内梗。',
    espn: '撰写一篇ESPN深度分析风格的文章，结构严谨，数据专业，适合追求高质量内容的读者。',
    viral: '撰写一篇适合短视频的爆款文案，开头抓眼球，信息密度高，结尾有互动感，控制在150字左右。'
  };

  return styles[style as keyof typeof styles] || styles.default;
}