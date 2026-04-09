import { describe, it, expect } from 'vitest';
import type { SourceType, Citation } from '../../types';

// Replicate the parsing logic from ChatPanel for testing
function parseMessageContent(
  rawText: string,
  sourceList: { id: string | number; sourceType: string; title: string }[]
): { text: string; citations: Citation[] } {
  const citations: Citation[] = [];

  const citationRegex = /\[(\d+)\]/g;
  let citeMatch;
  const seen = new Set<number>();
  while ((citeMatch = citationRegex.exec(rawText)) !== null) {
    const idx = parseInt(citeMatch[1]);
    if (!seen.has(idx)) {
      seen.add(idx);
      const source = sourceList[idx - 1];
      citations.push({
        index: idx,
        sourceId: source?.id ?? '',
        sourceType: (source?.sourceType ?? 'article') as SourceType,
        text: source?.title ?? `来源 ${idx}`
      });
    }
  }

  return { text: rawText, citations };
}

describe('Citation parsing', () => {
  it('parses single citation [1]', () => {
    const result = parseMessageContent('这是引用[1]的内容', [
      { id: 'src-1', sourceType: 'article', title: '文章A' }
    ]);

    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]).toMatchObject({
      index: 1,
      sourceId: 'src-1',
      sourceType: 'article',
      text: '文章A'
    });
  });

  it('parses multiple citations [1][2][3]', () => {
    const sources = [
      { id: 'src-1', sourceType: 'article', title: '来源1' },
      { id: 'src-2', sourceType: 'image', title: '来源2' },
      { id: 'src-3', sourceType: 'video', title: '来源3' },
    ];

    const result = parseMessageContent('综合[1][2][3]来看', sources);

    expect(result.citations).toHaveLength(3);
    expect(result.citations.map(c => c.index)).toEqual([1, 2, 3]);
    expect(result.citations[1].sourceType).toBe('image');
    expect(result.citations[2].sourceType).toBe('video');
  });

  it('deduplicates repeated citations [1][1]', () => {
    const result = parseMessageContent('如[1]所述，[1]也提到', [
      { id: 'src-1', sourceType: 'article', title: '唯一来源' }
    ]);

    expect(result.citations).toHaveLength(1);
    expect(result.citations[0].index).toBe(1);
  });

  it('handles missing source gracefully', () => {
    const result = parseMessageContent('引用了[5]但没有对应来源', []);

    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]).toMatchObject({
      index: 5,
      sourceId: '',
      sourceType: 'article',
      text: '来源 5'
    });
  });

  it('handles mixed existing and missing sources', () => {
    const result = parseMessageContent('[1]正确，[9]缺失', [
      { id: 'real', sourceType: 'data', title: '真实数据' }
    ]);

    expect(result.citations).toHaveLength(2);
    expect(result.citations[0].sourceId).toBe('real');
    expect(result.citations[1].sourceId).toBe('');
  });

  it('returns empty citations for text without markers', () => {
    const result = parseMessageContent('没有引用的纯文本', []);
    expect(result.citations).toHaveLength(0);
  });

  it('parses sourceId as string for article and number for data', () => {
    const result = parseMessageContent('数据[1]文章[2]', [
      { id: 42, sourceType: 'data', title: '球员数据' },
      { id: 'article-abc', sourceType: 'article', title: '分析文章' },
    ]);

    expect(result.citations[0].sourceId).toBe(42);
    expect(result.citations[1].sourceId).toBe('article-abc');
  });
});
