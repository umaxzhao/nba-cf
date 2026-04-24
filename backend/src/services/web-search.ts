/**
 * Web Search Service
 * Uses DuckDuckGo HTML search to fetch web search results.
 */

export interface WebSearchResult {
  id: string;
  title: string;
  summary: string;
  url: string;
  platform: string;
  time: string;
}

interface DuckDuckGoResult {
  title: string;
  snippet: string;
  url: string;
}

/**
 * Search using DuckDuckGo HTML search page.
 * Parses the HTML to extract search results.
 */
export async function searchWeb(query: string, limit = 10): Promise<WebSearchResult[]> {
  if (!query || query.trim().length === 0) {
    return [];
  }

  try {
    // DuckDuckGo HTML search endpoint
    const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html',
        'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7',
      },
    });

    if (!response.ok) {
      throw new Error(`DuckDuckGo search failed: ${response.status}`);
    }

    const html = await response.text();
    const results = parseDuckDuckGoHtml(html);

    return results.slice(0, limit).map((r, i) => ({
      id: `web-${Date.now()}-${i}`,
      title: r.title,
      summary: r.snippet,
      url: r.url,
      platform: extractPlatform(r.url),
      time: new Date().toLocaleDateString('zh-CN'),
    }));
  } catch (error) {
    console.error('Web search error:', error);
    return [];
  }
}

/**
 * Parse DuckDuckGo HTML search results.
 */
function parseDuckDuckGoHtml(html: string): DuckDuckGoResult[] {
  const results: DuckDuckGoResult[] = [];

  // DuckDuckGo HTML structure: results are in <div class="result__body">
  // Each result has:
  // - <a class="result__a" href="...">Title</a>
  // - <a class="result__url">Domain</a>
  // - <span class="result__snippet">Snippet</span>

  // Simple regex-based parsing (more reliable than DOM parsing in Node.js without libraries)
  const resultPattern = /<div[^>]*class="[^"]*result[^"]*"[^>]*>(.*?)<\/div>/gi;
  const matches = html.matchAll(resultPattern);

  for (const match of matches) {
    const block = match[1];

    // Extract title and URL from <a class="result__a">
    const titleMatch = block.match(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/i);
    if (!titleMatch) continue;

    let url = titleMatch[1];
    const title = cleanHtml(titleMatch[2]);

    // DuckDuckGo URLs are often redirect URLs like /l/?uddg=...
    if (url.startsWith('/l/')) {
      const decodedMatch = url.match(/uddg=([^&]+)/);
      if (decodedMatch) {
        url = decodeURIComponent(decodedMatch[1]);
      }
    }

    // Extract snippet
    const snippetMatch = block.match(/<[^>]*class="[^"]*result__snippet[^"]*"[^>]*>(.*?)<\/[^>]*>/i);
    const snippet = snippetMatch ? cleanHtml(snippetMatch[1]) : '';

    if (title && url) {
      results.push({ title, snippet, url });
    }
  }

  return results;
}

/**
 * Clean HTML tags and entities from text.
 */
function cleanHtml(text: string): string {
  return text
    .replace(/<[^>]+>/g, '') // Remove HTML tags
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extract platform/domain name from URL.
 */
function extractPlatform(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    // Remove www. prefix and get main domain
    return hostname.replace(/^www\./, '').split('.')[0].toUpperCase();
  } catch {
    return 'Web';
  }
}