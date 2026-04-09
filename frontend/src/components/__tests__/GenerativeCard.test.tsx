import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import GenerativeCard from '../GenerativeCard';

describe('GenerativeCard', () => {
  it('renders a summary card', () => {
    const card = {
      type: 'summary-card' as const,
      title: '关键要点',
      points: ['勒布朗 32 分', '浓眉 15 篮板', '东契奇三双']
    };

    render(<GenerativeCard card={card} />);

    expect(screen.getByText('关键要点')).toBeTruthy();
    expect(screen.getByText('勒布朗 32 分')).toBeTruthy();
    expect(screen.getByText('浓眉 15 篮板')).toBeTruthy();
    expect(screen.getByText('东契奇三双')).toBeTruthy();
  });

  it('renders a data-comparison card', () => {
    const card = {
      type: 'data-comparison' as const,
      title: '命中率对比',
      metric: 'TS%',
      unit: '%',
      items: [
        { label: '詹姆斯', value: 62.5 },
        { label: '库里', value: 68.2 },
      ]
    };

    render(<GenerativeCard card={card} />);

    expect(screen.getByText('命中率对比')).toBeTruthy();
    expect(screen.getByText('詹姆斯')).toBeTruthy();
    expect(screen.getByText('62.5%')).toBeTruthy();
  });

  it('shows Push to Studio button when callback provided', () => {
    const card = {
      type: 'text-card' as const,
      title: '测试卡片',
      content: '测试内容'
    };
    const onPush = vi.fn();

    render(<GenerativeCard card={card} onPushToStudio={onPush} />);

    expect(screen.getByText('Push to Studio')).toBeTruthy();
    fireEvent.click(screen.getByText('Push to Studio'));
    expect(onPush).toHaveBeenCalled();
  });

  it('does not show Push to Studio button when no callback', () => {
    const card = {
      type: 'text-card' as const,
      title: '测试卡片',
      content: '测试内容'
    };

    render(<GenerativeCard card={card} />);

    expect(screen.queryByText('Push to Studio')).toBeNull();
  });
});
