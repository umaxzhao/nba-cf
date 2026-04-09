import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CitationBadge from '../Citation';
import type { SourceType, Citation } from '../../types';

function makeCitation(overrides: Partial<Citation> = {}): Citation {
  return {
    index: 1,
    sourceId: 'test-001',
    sourceType: 'article' as SourceType,
    text: '测试来源',
    ...overrides,
  };
}

describe('Citation', () => {
  it('renders citation badge with correct index', () => {
    render(<CitationBadge citation={makeCitation({ index: 2 })} />);
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('calls onHover with citation on mouse enter', () => {
    const handleHover = vi.fn();
    const citation = makeCitation();
    render(
      <CitationBadge citation={citation} onHover={handleHover} />
    );

    fireEvent.mouseEnter(screen.getByText('1'));
    expect(handleHover).toHaveBeenCalledWith(citation);
  });

  it('calls onHover with null on mouse leave', () => {
    const handleHover = vi.fn();
    render(
      <CitationBadge citation={makeCitation()} onHover={handleHover} />
    );

    fireEvent.mouseLeave(screen.getByText('1'));
    expect(handleHover).toHaveBeenCalledWith(null);
  });

  it('calls onClick with citation', () => {
    const handleClick = vi.fn();
    const citation = makeCitation({ sourceId: 'click-test', sourceType: 'data' as SourceType });
    render(
      <CitationBadge citation={citation} onClick={handleClick} />
    );

    fireEvent.click(screen.getByText('1'));
    expect(handleClick).toHaveBeenCalledWith(citation);
  });

  it('renders with correct styling classes', () => {
    render(<CitationBadge citation={makeCitation()} />);
    const badge = screen.getByText('1');
    expect(badge.className).toContain('rounded');
    expect(badge.className).toContain('cursor-pointer');
  });

  it('handles all source types correctly', () => {
    const sourceTypes: { type: SourceType; label: string }[] = [
      { type: 'article', label: '文章' },
      { type: 'image', label: '图片' },
      { type: 'video', label: '视频' },
      { type: 'data', label: '数据' },
    ];

    sourceTypes.forEach(({ type, label }) => {
      const citation = makeCitation({ sourceType: type, text: label });
      const handleHover = vi.fn();
      const { container } = render(
        <CitationBadge
          citation={citation}
          onHover={handleHover}
        />
      );

      const badge = container.firstChild as HTMLElement;
      fireEvent.mouseEnter(badge);
      expect(handleHover).toHaveBeenCalledWith(
        expect.objectContaining({
          sourceType: type,
          text: label,
        })
      );
    });
  });
});
