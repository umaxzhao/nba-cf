import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import InsightEngine from '../InsightEngine/InsightEngine';

(globalThis as any).fetch = vi.fn();

const mockInsights = [
  {
    id: 'ins-1',
    type: 'milestone' as const,
    severity: 'high' as const,
    title: 'LeBron reaches 42000 points',
    titleCn: '詹姆斯生涯得分突破 42000 分',
    description: '勒布朗·詹姆斯在对阵掘金的比赛中砍下 35 分，生涯总得分达到 42000 分大关。',
    data: { player: 'LeBron James', milestone: '42000 points' },
    relatedEntities: [{ type: 'player' as const, id: 'lebron' }],
    suggestedContent: 'Write an article about LeBron milestone',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'ins-2',
    type: 'anomaly' as const,
    severity: 'medium' as const,
    title: 'Warriors 3PT% unusually low',
    titleCn: '勇士三分命中率异常低迷',
    description: '金州勇士连续 5 场比赛三分命中率低于 30%，远低于赛季平均 38.5%。',
    data: { team: 'Warriors', avg: 30, seasonAvg: 38.5 },
    relatedEntities: [{ type: 'team' as const, id: 'gsw' }],
    suggestedContent: 'Analyze Warriors shooting slump',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'ins-3',
    type: 'streak' as const,
    severity: 'high' as const,
    title: 'Celtics 8 game win streak',
    titleCn: '凯尔特人 8 连胜',
    description: '波士顿凯尔特人取得 8 连胜，东部第一位置稳固。',
    data: { team: 'Celtics', streak: 8 },
    relatedEntities: [{ type: 'team' as const, id: 'bos' }],
    suggestedContent: 'Cover Celtics hot streak',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
  {
    id: 'ins-4',
    type: 'trend' as const,
    severity: 'low' as const,
    title: 'League scoring trending up',
    titleCn: '联盟整体得分上升趋势',
    description: '近 30 天联盟场均得分 118.5 分，较上月提升 2.3 分。',
    data: { avgScore: 118.5, delta: 2.3 },
    relatedEntities: [],
    suggestedContent: 'Report on league scoring trend',
    createdAt: new Date(Date.now() - 259200000).toISOString(),
  },
];

describe('InsightEngine', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders insight cards', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ insights: mockInsights }),
    });

    render(<InsightEngine />);

    await waitFor(() => {
      const titles = screen.getAllByText(/詹姆斯/);
      expect(titles.length).toBeGreaterThan(0);
    });
  });

  it('shows empty state when no insights', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ insights: [] }),
    });

    render(<InsightEngine />);

    await waitFor(() => {
      expect(screen.getByText('暂无洞察数据')).toBeTruthy();
    });
  });

  it('shows error state on fetch failure', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network error'));

    render(<InsightEngine />);

    await waitFor(() => {
      expect(screen.getByText('洞察数据加载失败')).toBeTruthy();
      expect(screen.getByText('重试')).toBeTruthy();
    });
  });

  it('filters by high priority', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ insights: mockInsights }),
    });

    render(<InsightEngine />);

    await waitFor(() => {
      const titles = screen.getAllByText(/詹姆斯/);
      expect(titles.length).toBeGreaterThan(0);
    });

    // Click high priority filter - use getAllByText and pick the button
    const buttons = screen.getAllByText('高');
    const filterBtn = buttons[0]; // first '高' is the filter button
    fireEvent.click(filterBtn);

    // Should still show high severity items
    await waitFor(() => {
      const jamesTitles = screen.getAllByText(/詹姆斯/);
      expect(jamesTitles.length).toBeGreaterThan(0);
    });
  });

  it('displays severity badges', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ insights: mockInsights }),
    });

    render(<InsightEngine />);

    await waitFor(() => {
      const highs = screen.getAllByText('高');
      expect(highs.length).toBeGreaterThan(0);
    });
  });

  it('displays insight type labels', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ insights: mockInsights }),
    });

    render(<InsightEngine />);

    await waitFor(() => {
      expect(screen.getByText('里程碑')).toBeTruthy();
    });
  });

  it('allows refreshing insights', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ insights: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ insights: mockInsights }),
      });

    render(<InsightEngine />);

    await waitFor(() => {
      expect(screen.queryByText('暂无洞察数据')).toBeTruthy();
    });

    // Get all buttons and find refresh by icon (second button on the page)
    const allButtons = screen.getAllByRole('button');
    const refreshBtn = allButtons.find(b => b.querySelector('.ri-refresh-line'));
    expect(refreshBtn).toBeDefined();
    if (refreshBtn) fireEvent.click(refreshBtn);

    await waitFor(() => {
      const titles = screen.getAllByText(/詹姆斯/);
      expect(titles.length).toBeGreaterThan(0);
    });
  });
});
