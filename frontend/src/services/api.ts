const API_BASE = '/api';

export async function getSources() {
  const response = await fetch(`${API_BASE}/sources`);
  return response.json();
}

export async function getSource(id: string) {
  const response = await fetch(`${API_BASE}/sources/${id}`);
  return response.json();
}

export async function chat(message: string, sourceIds: string[], style: string) {
  const response = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sourceIds, style })
  });
  return response.json();
}

export async function chatStream(
  message: string,
  sourceIds: string[],
  style: string,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sourceIds, style }),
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