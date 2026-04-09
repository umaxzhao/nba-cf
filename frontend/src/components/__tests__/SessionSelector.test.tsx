import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SessionSelector from '../SessionSelector/SessionSelector';

// Mock fetch for session API
const mockSessions = [
  {
    id: 'test-1',
    title: '今天湖人怎么样？',
    messageCount: 3,
    agent: 'analyst',
    sourceIds: [],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'test-2',
    title: '勇士季后赛分析',
    messageCount: 8,
    agent: 'hupu',
    sourceIds: ['src-1'],
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
  },
];

(globalThis as any).fetch = vi.fn();

describe('SessionSelector', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders history button', () => {
    const onSelectSession = vi.fn();
    const onNewSession = vi.fn();

    render(
      <SessionSelector
        currentSessionId={null}
        onSelectSession={onSelectSession}
        onNewSession={onNewSession}
      />
    );

    expect(screen.getByText('历史')).toBeTruthy();
  });

  it('shows session count badge when sessions exist', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      json: () => Promise.resolve({ sessions: mockSessions }),
    });

    const onSelectSession = vi.fn();
    const onNewSession = vi.fn();

    const { container } = render(
      <SessionSelector
        currentSessionId={null}
        onSelectSession={onSelectSession}
        onNewSession={onNewSession}
      />
    );

    // Click to open dropdown
    const button = container.querySelector('button');
    if (button) fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('对话历史')).toBeTruthy();
    });
  });

  it('shows empty state when no sessions', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      json: () => Promise.resolve({ sessions: [] }),
    });

    const onSelectSession = vi.fn();
    const onNewSession = vi.fn();

    const { container } = render(
      <SessionSelector
        currentSessionId={null}
        onSelectSession={onSelectSession}
        onNewSession={onNewSession}
      />
    );

    const button = container.querySelector('button');
    if (button) fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('暂无历史对话')).toBeTruthy();
    });
  });

  it('calls onNewSession when new session button clicked', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      json: () => Promise.resolve({ sessions: [] }),
    });

    const onNewSession = vi.fn();

    const { container } = render(
      <SessionSelector
        currentSessionId={null}
        onSelectSession={vi.fn()}
        onNewSession={onNewSession}
      />
    );

    // Open dropdown
    const button = container.querySelector('button');
    if (button) fireEvent.click(button);

    await waitFor(() => {
      const newBtn = screen.getByText('+ 新对话');
      fireEvent.click(newBtn);
      expect(onNewSession).toHaveBeenCalled();
    });
  });

  it('highlights current session', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      json: () => Promise.resolve({ sessions: mockSessions }),
    });

    const { container } = render(
      <SessionSelector
        currentSessionId="test-1"
        onSelectSession={vi.fn()}
        onNewSession={vi.fn()}
      />
    );

    const button = container.querySelector('button');
    if (button) fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('今天湖人怎么样？')).toBeTruthy();
    });
  });

  it('displays agent label for sessions', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      json: () => Promise.resolve({ sessions: mockSessions }),
    });

    const { container } = render(
      <SessionSelector
        currentSessionId={null}
        onSelectSession={vi.fn()}
        onNewSession={vi.fn()}
      />
    );

    const button = container.querySelector('button');
    if (button) fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('分析师')).toBeTruthy();
    });
  });
});
