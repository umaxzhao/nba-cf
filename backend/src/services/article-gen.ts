import { getPromptTemplate } from './prompt-templates';
import { getArticlesByIds } from './newsfeed-api';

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

  // 从 NewsFeed API 获取实际内容
  const articles = await getArticlesByIds(sourceIds);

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

// Generate podcast script from article content + config
export async function generatePodcastScript(
  articleContent: string,
  config: {
    format?: string;
    language?: string;
    duration?: string;
    instructions?: string;
    showName?: string;
    hostAName?: string;
    hostBName?: string;
  }
): Promise<string> {
  const API_KEY = getApiKey();
  const showName = config.showName?.trim() || 'Talk NBA';
  const hostAName = config.hostAName?.trim() || '妮娜';
  const hostBName = config.hostBName?.trim() || '凯恩';

  const formatPrompts: Record<string, string> = {
    debate: '以两位主持人辩论的形式，呈现对同一话题的不同观点。',
    deep_dive: '以深度对话的形式，详细解读和关联话题中的主题。',
    summary: '以简短的对话形式，快速概括核心要点。',
    review: '以专家点评的视角，提供建设性分析和反馈。',
  };

  const formatDesc = formatPrompts[config.format || 'debate'] || formatPrompts.debate;
  const langDesc = config.language === '中文' ? '使用中文' : `使用${config.language || '中文'}`;
  const durationMode = config.duration || 'long';
  const durDesc = durationMode === 'short' ? '控制在2-3分钟' : durationMode === 'long' ? '控制在8-10分钟' : '控制在5-7分钟';
  const turnDesc = durationMode === 'short' ? '至少 8 段，严格交替' : durationMode === 'long' ? '至少 14 段，严格交替' : '至少 10 段，严格交替';
  const depthDesc = durationMode === 'short'
    ? '聚焦 2-3 个核心观点，减少铺陈'
    : durationMode === 'long'
      ? '要有完整开场、至少 3 轮深入追问、结尾总结和下期预告，内容要明显充实，不能像短口播'
      : '要有完整开场、至少 2 轮深入追问和结尾总结';

  const prompt = `你是一位资深播客脚本编剧，擅长把文章内容转化为有节目感、有来有回、听起来舒服的双主持人对谈脚本。

【核心目标】生成一段能直接合成音频、听起来像真实播客节目的脚本，而不是机械复述新闻稿。

格式要求：${formatDesc}
语言：${langDesc}
时长：${durDesc}
${config.instructions ? `额外要求：${config.instructions}` : ''}

文章内容（必须覆盖所有来源，每篇至少提取1-2个核心话题）：
${articleContent || 'NBA最新动态'}

【重要：多来源处理规则】
- 如果提供了多篇文章，必须覆盖每篇的核心内容，不能只聚焦一篇
- 每篇文章至少提炼1个核心观点或数据亮点融入对话
- 可以在对话中自然过渡："刚才聊完了雷霆的防守，接下来我们再看看文班亚马的首秀表现..."
- 不要机械罗列，要有机串联，让听众感觉是一期完整的多主题节目

【节目设定】
- 节目名：《${showName}》
- 主持人A：${hostAName}（负责开场、带节奏、追问、帮听众翻译重点）
- 主持人B：${hostBName}（负责分析、展开、给出判断，像分析师角色）

【格式规范】
只输出脚本正文，格式必须是：
${hostAName}：内容...
${hostBName}：内容...

不要写标题、提纲、说明、Markdown符号、舞台提示如[背景音乐]等。

【自然对话核心规则】

1. **接话必须回应对方**
   - 不要各说各话，每一句都要有承接感
   - 用”确实”、”没错”、”说到这个”、”你刚才提到”等自然过渡
   - ${hostBName}回答${hostAName}的问题时，先给判断，再展开解释

2. **口语化表达**
   - 用短句，避免长句（超过25字就拆）
   - 用”这”、”那”代替书面语里的完整名词
   - 比如：”这球打得漂亮”比”这场比赛的表现非常出色”更像播客
   - 适当用”其实”、”说白了”、”换句话说”做口语连接

3. **杜绝卡顿词**
   - 严禁：”嗯、呃、额、这个、那个、就是、然后、所以说、你看啊”
   - 替换方案：
     - “这个球员” → “他”
     - “然后呢” → “接下来的看点是”
     - “就是说” → “换句话说”
     - “嗯...我觉得” → “我觉得”
   - ${hostAName}的台词尤其要干净，不能有拖沓感

4. **情绪与节奏**
   - 开场要有”钩子”，用一句话让听众想继续听
   - 允许适度惊讶、兴奋、质疑，但要真实不做作
   - 不要全程平铺，要有”抛观点 → 稍等 → 给理由”的节奏
   - 关键信息前可以短停顿，比如”等一下，这个数据得细说一下”

5. **信息传递技巧**
   - 不要一次塞太多数据，分几句说
   - 用”这意味着什么”帮听众理解数据含义
   - 重要结论用”说白了就是...”做翻译
   - 每轮对话尽量推进一点，不要重复同义改写

6. **开场白规范（必须完整保留，不得压缩）**
${hostAName}：欢迎收听本期的《${showName}》，我是${hostAName}。今天我们要聊的是[用一句话概括本期涵盖的多个话题，比如"季后赛首轮G1的几条主线"，让听众知道内容丰富]。本期节目，我们邀请到了${hostBName}，他是资深NBA分析师，对今天的主题有独到见解。${hostBName}，先跟听众朋友们打个招呼吧。
${hostBName}：${hostAName}好，各位听众好，我是${hostBName}。很高兴能参与今天的节目。[简单自我介绍一句话，比如关注领域或最近在看的点]。
${hostAName}：好，那我们就直入主题。今天要聊的内容不少，先从[第一个话题]开始吧。${hostBName}，你怎么看？
${hostBName}：[先回应第一个话题，给出第一判断或核心观点，不要太长，控制在两句话内]。

【对话数量要求】
${turnDesc}
${depthDesc}

【趣味性技巧（至少用3处）】
- 出意料的切入句开场
- 对同一事实做对比：”上一场他得分才12，这场直接翻三倍”
- 用球迷视角提问：”如果是湖人球迷，看到这数据会不会有点慌？”
- 用”换句话说”翻译复杂信息
- 结尾做一个有记忆点的回扣或预告

【输出示例】
${hostAName}：欢迎收听本期的《${showName}》，我是${hostAName}。今天聊聊附加赛打完后的几条主线——尤其是湖人那场，打完之后风向已经很明确了。本期节目，我们邀请到了${hostBName}，他是资深NBA分析师。${hostBName}，跟听众打个招呼吧。
${hostBName}：${hostAName}好，各位听众好，我是${hostBName}。很高兴参与今天的节目，我最近一直在关注季后赛格局的变化。
${hostAName}：好，那我们直入主题。刚才说到附加赛后的风向变化，${hostBName}，你怎么看？
${hostBName}：附加赛不只是”能不能进季后赛”的问题，更重要的是它把一些球队的真实竞争力暴露出来了。湖人这场就是典型——表面看赢了，但深层问题其实更清楚了。
${hostAName}：你说的”深层问题”具体指什么？
${hostBName}：主要是两点：第一，詹眉组合的负载管理，现在几乎没有任何容错空间；第二，替补阵容在关键时段的得分能力，季后赛能不能撑住，是个问号。

请直接输出脚本内容，不需要其他说明。`;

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
          { role: 'system', content: '你是专业的播客脚本编剧，擅长把文章改写成真实、有来有回、有情绪起伏的双主持人中文对谈。' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: { result_format: 'message' }
    }),
  });

  const data = await response.json();
  return data.output?.choices?.[0]?.message?.content || '';
}
