import { getPromptTemplate } from './prompt-templates';
import sourcesData from '../../../data/sources.json';

function getApiKey(): string {
  return process.env.DASHSCOPE_API_KEY || '';
}

const MODEL = 'qwen-max';

export interface Source {
  id: number;
  platform: string;
  title: string;
  content: string;
  author: string;
}

// Using DashScope HTTP API
export async function chatWithAI(
  message: string,
  sourceIds: number[],
  style: string
): Promise<string> {
  const API_KEY = getApiKey();
  const sources = getSourcesByIds(sourceIds);
  const systemPrompt = getPromptTemplate(style);
  const contextPrompt = buildContextPrompt(sources);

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
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `${contextPrompt}\n\n用户问题: ${message}` }
        ]
      },
      parameters: {
        result_format: 'message'
      }
    })
  });

  const data = await response.json();
  console.log('DashScope response:', JSON.stringify(data, null, 2));

  // Handle different response formats
  if (data.output?.text) {
    return data.output.text;
  }
  if (data.output?.choices?.[0]?.message?.content) {
    return data.output.choices[0].message.content;
  }

  console.error('Unexpected response format:', data);
  return '抱歉，我无法生成回复。';
}

export async function chatWithAIStream(
  message: string,
  sourceIds: number[],
  style: string,
  onChunk: (chunk: string) => void
): Promise<void> {
  const API_KEY = getApiKey();
  const sources = getSourcesByIds(sourceIds);
  const systemPrompt = getPromptTemplate(style);
  const contextPrompt = buildContextPrompt(sources);

  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      'X-DashScope-SSE': 'enable',
    },
    body: JSON.stringify({
      model: MODEL,
      input: {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `${contextPrompt}\n\n用户问题: ${message}` }
        ]
      },
      parameters: {
        result_format: 'message',
        incremental_output: true
      }
    })
  });

  const reader = response.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split('\n');
    for (const line of lines) {
      if (line.startsWith('data:')) {
        try {
          const data = JSON.parse(line.slice(5));
          if (data.output?.choices?.[0]?.message?.content) {
            onChunk(data.output.choices[0].message.content);
          }
        } catch (e) {
          // Skip invalid JSON
        }
      }
    }
  }
}

function getSourcesByIds(ids: number[]): Source[] {
  const allSources = [
    ...(sourcesData as any).articles || [],
    ...(sourcesData as any).images || [],
    ...(sourcesData as any).videos || []
  ];
  return allSources.filter((s: any) => ids.includes(s.id));
}

function buildContextPrompt(sources: Source[]): string {
  if (sources.length === 0) {
    return '';
  }

  const contextParts = sources.map(s =>
    `[${s.platform}] ${s.title}\n来源: ${s.author}\n内容摘要: ${s.content}`
  );

  return `以下是用户选中的相关资料，请在回答时参考这些内容：\n\n${contextParts.join('\n\n')}`;
}