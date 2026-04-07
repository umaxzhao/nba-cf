const API_BASE = '/api';

export async function getSources() {
  const response = await fetch(`${API_BASE}/sources`);
  return response.json();
}

export async function getSource(id: number) {
  const response = await fetch(`${API_BASE}/sources/${id}`);
  return response.json();
}

export async function chat(message: string, sourceIds: number[], style: string) {
  const response = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sourceIds, style })
  });
  return response.json();
}

export async function generateArticle(sourceIds: number[], style: string, title?: string) {
  const response = await fetch(`${API_BASE}/generate/article`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceIds, style, title })
  });
  return response.json();
}