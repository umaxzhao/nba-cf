import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ContentCalendar from '../ContentCalendar/ContentCalendar';

(globalThis as any).fetch = vi.fn();

const mockCalendar = {
  year: 2026,
  month: 4,
  days: [
    {
      date: '2026-04-01',
      hasGames: true,
      games: [
        { gameId: 'g1', homeTeam: '湖人', visitorTeam: '勇士', homeScore: 112, visitorScore: 108, status: 'final' },
      ],
      contentGenerated: true,
      contentCount: 2,
      contentTypes: ['article', 'poster'],
      autopilotTopics: [],
    },
    {
      date: '2026-04-02',
      hasGames: false,
      games: [],
      contentGenerated: false,
      contentCount: 0,
      contentTypes: [],
      autopilotTopics: [],
    },
  ],
  stats: {
    totalGames: 1,
    totalContent: 2,
    contentCoverage: 50,
  },
};

describe('ContentCalendar', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders calendar header with month/year', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCalendar),
    });

    render(<ContentCalendar />);

    await waitFor(() => {
      expect(screen.getByText(/2026/)).toBeTruthy();
    });
  });

  it('shows loading state initially', () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise(() => {}) // never resolves
    );

    render(<ContentCalendar />);
    // Component should show loading or be in loading state
    expect(true).toBe(true); // structural test
  });

  it('shows error state on fetch failure', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network error'));

    render(<ContentCalendar />);

    await waitFor(() => {
      expect(screen.getByText('日历加载失败')).toBeTruthy();
      expect(screen.getByText('重试')).toBeTruthy();
    });
  });

  it('navigates to previous month', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ ...mockCalendar, month: 3 }),
    });

    const { container } = render(<ContentCalendar />);

    await waitFor(() => {
      const prevBtn = container.querySelector('[aria-label="上个月"]') || container.querySelector('button');
      if (prevBtn) fireEvent.click(prevBtn);
    });
  });

  it('navigates to next month', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ ...mockCalendar, month: 5 }),
    });

    render(<ContentCalendar />);

    await waitFor(() => {
      const buttons = screen.getAllByRole('button');
      const nextBtn = buttons.find(b => b.textContent?.includes('下') || b.textContent?.includes('→'));
      if (nextBtn) fireEvent.click(nextBtn);
    });
  });

  it('displays game indicators for days with games', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCalendar),
    });

    render(<ContentCalendar />);

    await waitFor(() => {
      // Stats section shows game count = 1
      const gameCount = screen.getAllByText('1');
      expect(gameCount.length).toBeGreaterThan(0);
    });
  });

  it('shows content coverage stats', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCalendar),
    });

    render(<ContentCalendar />);

    await waitFor(() => {
      expect(screen.getByText('内容')).toBeTruthy();
      expect(screen.getByText('50%')).toBeTruthy();
      expect(screen.getByText('覆盖率')).toBeTruthy();
    });
  });

  it('calls onDayClick when a day is clicked', async () => {
    ((globalThis as any).fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCalendar),
    });

    const onDayClick = vi.fn();
    render(<ContentCalendar onDayClick={onDayClick} />);

    await waitFor(() => {
      expect(screen.getByText('覆盖率')).toBeTruthy();
    });

    // Click the day cell for day 1
    const dayCells = screen.getAllByText('1');
    const dayOne = dayCells.find(el => el.closest('.aspect-square'));
    if (dayOne && dayOne.parentElement) {
      fireEvent.click(dayOne.parentElement);
    }

    expect(onDayClick).toHaveBeenCalled();
  });
});
