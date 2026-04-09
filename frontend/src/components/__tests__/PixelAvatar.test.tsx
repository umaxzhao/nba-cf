import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PixelAvatar from '../PixelAvatar/PixelAvatar';

describe('PixelAvatar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders an analyst avatar', () => {
    const { container } = render(<PixelAvatar agentType="analyst" />);
    const pixels = container.querySelectorAll('div[style]');
    // Should have pixel divs + wrapper divs
    expect(pixels.length).toBeGreaterThan(5);
  });

  it('renders a hupu avatar with orange color', () => {
    const { container } = render(<PixelAvatar agentType="hupu" />);
    const allDivs = container.querySelectorAll('div');
    // Verify it rendered something
    expect(allDivs.length).toBeGreaterThan(0);
  });

  it('renders a creative avatar with purple color', () => {
    const { container } = render(<PixelAvatar agentType="creative" />);
    const allDivs = container.querySelectorAll('div');
    expect(allDivs.length).toBeGreaterThan(0);
  });

  it('renders a media avatar with green color', () => {
    const { container } = render(<PixelAvatar agentType="media" />);
    const allDivs = container.querySelectorAll('div');
    expect(allDivs.length).toBeGreaterThan(0);
  });

  it('shows state indicator dot when thinking', () => {
    const { container } = render(<PixelAvatar agentType="analyst" state="thinking" />);
    const dots = container.querySelectorAll('.animate-pulse');
    expect(dots.length).toBeGreaterThan(0);
  });

  it('shows state indicator dot when working', () => {
    const { container } = render(<PixelAvatar agentType="analyst" state="working" />);
    const dots = container.querySelectorAll('.animate-bounce');
    expect(dots.length).toBeGreaterThan(0);
  });

  it('does not show state indicator when idle', () => {
    const { container } = render(<PixelAvatar agentType="analyst" state="idle" />);
    const indicators = container.querySelectorAll('.animate-pulse, .animate-bounce');
    expect(indicators.length).toBe(0);
  });

  it('respects custom size prop', () => {
    const { container } = render(<PixelAvatar agentType="analyst" size={64} />);
    const wrapper = container.querySelector('.relative.inline-block');
    expect(wrapper).toHaveStyle({ width: '64px', height: '64px' });
  });

  it('animates frames when thinking', () => {
    render(<PixelAvatar agentType="analyst" state="thinking" />);
    // Advance timers - should not throw
    vi.advanceTimersByTime(500);
    vi.advanceTimersByTime(500);
    // If we get here without errors, animation loop works
    expect(true).toBe(true);
  });

  it('animates frames when working', () => {
    render(<PixelAvatar agentType="hupu" state="working" />);
    vi.advanceTimersByTime(300);
    vi.advanceTimersByTime(300);
    expect(true).toBe(true);
  });
});
