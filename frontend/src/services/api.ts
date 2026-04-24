const API_BASE = '/api';

export async function getSources() {
  const response = await fetch(`${API_BASE}/sources`);
  return response.json();
}

export async function getSource(id: string) {
  const response = await fetch(`${API_BASE}/sources/${id}`);
  return response.json();
}

export async function getArticleDetail(id: string) {
  const response = await fetch(`${API_BASE}/sources/articles/${id}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch article detail (${response.status})`);
  }
  return response.json();
}

export async function chat(
  message: string,
  sourceIds: string[],
  style: string,
  branding?: {
    showName?: string;
    hostAName?: string;
    hostBName?: string;
  }
) {
  const response = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sourceIds, style, ...branding })
  });
  return response.json();
}

export async function chatStream(
  message: string,
  sourceIds: string[],
  style: string,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal,
  branding?: {
    showName?: string;
    hostAName?: string;
    hostBName?: string;
  }
): Promise<void> {
  const response = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sourceIds, style, ...branding }),
    signal
  });

  const reader = response.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data === '[DONE]') return;
        try {
          const parsed = JSON.parse(data);
          if (parsed.chunk) onChunk(parsed.chunk);
        } catch {
          // Skip invalid JSON
        }
      }
    }
  }
}

export async function generateArticle(sourceIds: string[], style: string, title?: string) {
  const response = await fetch(`${API_BASE}/generate/article`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceIds, style, title })
  });
  return response.json();
}

export async function generatePoster(platform: string, title: string, content: string, highlights?: string[]) {
  const response = await fetch(`${API_BASE}/poster`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ platform, title, content, highlights })
  });
  return response.json();
}

export async function getTTsVoices() {
  const response = await fetch(`${API_BASE}/tts/voices`);
  return response.json();
}

export async function textToSpeech(text: string, voice?: string, format?: string) {
  const response = await fetch(`${API_BASE}/tts/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice, format }),
  });
  return response.json();
}

export async function generatePodcastTTS(script: string, options?: {
  speakers?: number;
  maleVoice?: string;
  femaleVoice?: string;
  showName?: string;
  hostAName?: string;
  hostBName?: string;
  format?: string;
}) {
  const response = await fetch(`${API_BASE}/tts/script`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      script,
      maleVoice: options?.maleVoice || 'zh_male_m191_uranus_bigtts',
      femaleVoice: options?.femaleVoice || 'zh_female_shuangkuaisisi_emo_v2_mars_bigtts',
      showName: options?.showName || 'Talk NBA',
      hostAName: options?.hostAName || '妮娜',
      hostBName: options?.hostBName || '凯恩',
      format: options?.format || 'mp3',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`TTS request failed (${response.status}): ${errorText}`);
  }

  const data = await response.json();

  if (!data.audioUrl) {
    throw new Error(`No audioUrl in response: ${JSON.stringify(data)}`);
  }

  return data;
}

export async function webSearch(query: string, limit?: number) {
  const params = new URLSearchParams({ query });
  if (limit) params.set('limit', String(limit));
  const response = await fetch(`${API_BASE}/sources/web-search?${params}`);
  if (!response.ok) {
    throw new Error(`Web search failed (${response.status})`);
  }
  return response.json();
}

// ── Workflow API ──

export async function runWorkflow(workflowId: string, options?: { onError?: string; trigger?: string }) {
  const response = await fetch(`${API_BASE}/workflows/${workflowId}/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options || { onError: 'stop' }),
  });
  return response.json();
}

export async function getWorkflowRuns(workflowId: string, limit = 20) {
  const response = await fetch(`${API_BASE}/workflows/${workflowId}/runs?limit=${limit}`);
  return response.json();
}

export async function getRunDetail(workflowId: string, runId: string) {
  const response = await fetch(`${API_BASE}/workflows/${workflowId}/runs/${runId}`);
  return response.json();
}

export async function getWorkflowTemplates() {
  const response = await fetch(`${API_BASE}/workflows/templates`);
  return response.json();
}

export async function createWorkflowFromTemplate(templateId: string) {
  const response = await fetch(`${API_BASE}/workflows/templates/${templateId}`, {
    method: 'POST',
  });
  return response.json();
}
