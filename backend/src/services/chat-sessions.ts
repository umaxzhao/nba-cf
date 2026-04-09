// Chat session persistence service
import { randomUUID } from 'crypto';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  agent?: string;
  cards?: unknown[];
  citations?: unknown[];
  pushedToStudio?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  sourceIds: string[];
  agent: string;
  createdAt: string;
  updatedAt: string;
}

interface SessionSummary {
  id: string;
  title: string;
  messageCount: number;
  agent: string;
  sourceIds: string[];
  updatedAt: string;
}

/**
 * Create a new chat session.
 */
export async function createSession(
  title: string = '新对话',
  agent: string = 'analyst',
  sourceIds: string[] = []
): Promise<string> {
  const id = randomUUID();
  const { prisma } = await import('./database');

  await prisma.$executeRawUnsafe(
    `INSERT INTO chat_sessions (id, title, messages, source_ids, agent) VALUES ($1, $2, $3::jsonb, $4, $5)`,
    id,
    title,
    '[]',
    sourceIds,
    agent
  );

  return id;
}

/**
 * Get a single session by ID with full messages.
 */
export async function getSession(id: string): Promise<ChatSession | null> {
  const { prisma } = await import('./database');

  const rows = await prisma.$queryRawUnsafe<Array<{
    id: string;
    title: string;
    messages: unknown;
    source_ids: string[];
    agent: string;
    created_at: string;
    updated_at: string;
  }>>(`SELECT id, title, messages, source_ids, agent, created_at, updated_at FROM chat_sessions WHERE id = $1`, id);

  if (rows.length === 0) return null;

  const row = rows[0];
  return {
    id: row.id,
    title: row.title,
    messages: (row.messages as ChatMessage[]) || [],
    sourceIds: row.source_ids || [],
    agent: row.agent,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * List all sessions (most recent first), with message count.
 */
export async function listSessions(limit: number = 20): Promise<SessionSummary[]> {
  const { prisma } = await import('./database');

  const rows = await prisma.$queryRawUnsafe<Array<{
    id: string;
    title: string;
    messages: unknown;
    source_ids: string[];
    agent: string;
    updated_at: string;
  }>>(`SELECT id, title, messages, source_ids, agent, updated_at FROM chat_sessions ORDER BY updated_at DESC LIMIT $1`, limit);

  return rows.map(row => ({
    id: row.id,
    title: row.title,
    messageCount: Array.isArray(row.messages) ? (row.messages as unknown[]).length : 0,
    agent: row.agent,
    sourceIds: row.source_ids || [],
    updatedAt: row.updated_at,
  }));
}

/**
 * Update session messages and title (auto-generated from first user message).
 */
export async function updateSession(
  id: string,
  messages: ChatMessage[],
  sourceIds?: string[]
): Promise<void> {
  const { prisma } = await import('./database');

  // Auto-generate title from first user message
  const firstUserMsg = messages.find(m => m.role === 'user');
  const title = firstUserMsg ? firstUserMsg.content.slice(0, 50) : '新对话';

  await prisma.$executeRawUnsafe(
    `UPDATE chat_sessions SET messages = $1::jsonb, title = $2, source_ids = $3, updated_at = NOW() WHERE id = $4`,
    JSON.stringify(messages),
    title,
    sourceIds || [],
    id
  );
}

/**
 * Delete a session.
 */
export async function deleteSession(id: string): Promise<void> {
  const { prisma } = await import('./database');

  await prisma.$executeRawUnsafe(`DELETE FROM chat_sessions WHERE id = $1`, id);
}
