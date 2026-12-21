import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

const PORT = Number(process.env.PORT) || 3080;
const REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

const FEEDS = [
  // Ưu tiên cao: AI, Công nghệ, Mẹo vặt & Hot Mạng xã hội (FB, Threads, X, Telegram)
  {
    id: 'gnews-ai',
    name: 'Google News • AI',
    category: 'AI & Công nghệ',
    url: 'https://news.google.com/rss/search?q=AI+OR+%22tr%C3%AD+tu%E1%BB%87+nh%C3%A2n+t%E1%BA%A1o%22+OR+ChatGPT+OR+Gemini+OR+OpenAI&hl=vi&gl=VN&ceid=VN:vi',
    weight: 38,
    isHotSource: true
  },
  {
    id: 'gnews-tips',
    name: 'Google News • Mẹo Tech',
    category: 'Mẹo Máy tính & ĐT',
    url: 'https://news.google.com/rss/search?q=th%E1%BB%A7+thu%E1%BA%ADt+OR+%22m%E1%BA%B9o+hay%22+OR+%22m%E1%BA%B9o+v%E1%BA%B7t%22+OR+%22c%C3%A1ch+b%E1%BA%ADt%22+OR+%22c%C3%A1ch+d%C3%B9ng%22+iPhone+OR+Android+OR+Windows+OR+%C4%91i%E1%BB%87n+tho%E1%BA%A1i+OR+m%C3%A1y+t%C3%ADnh&hl=vi&gl=VN&ceid=VN:vi',
    weight: 36,
    isHotSource: true
  },
  {
    id: 'gnews-social',
    name: 'Hot MXH • FB/Threads/X/Tele',
    category: 'Hot MXH',
    url: 'https://news.google.com/rss/search?q=Facebook+OR+Threads+OR+Telegram+OR+%22X.com%22+OR+%22m%E1%BA%A1ng+x%C3%A3+h%E1%BB%99i%22+OR+x%C3%B4n+xao+OR+viral&hl=vi&gl=VN&ceid=VN:vi',
    weight: 36,
    isHotSource: true
  },
  { id: 'tinhte', name: 'Tinh tế', category: 'Công nghệ', url: 'https://tinhte.vn/rss', weight: 32, isHotSource: true },
  { id: 'genk', name: 'GenK', category: 'Công nghệ', url: 'https://genk.vn/rss/home.rss', weight: 30, isHotSource: true },
  { id: 'genk-ict', name: 'GenK ICT', category: 'AI & Công nghệ', url: 'https://genk.vn/rss/tin-ict.rss', weight: 28, isHotSource: true },
  { id: 'vnexpress-tech', name: 'VnExpress Số hóa', category: 'Công nghệ', url: 'https://vnexpress.net/rss/so-hoa.rss', weight: 28, isHotSource: true },
  { id: 'vietnamnet-tech', name: 'VietNamNet Công nghệ', category: 'Công nghệ', url: 'https://vietnamnet.vn/rss/cong-nghe.rss', weight: 26 },
  { id: 'tuoitre-tech', name: 'Tuổi Trẻ Nhịp sống số', category: 'Công nghệ', url: 'https://tuoitre.vn/rss/nhip-song-so.rss', weight: 26 },
  { id: 'kenh14', name: 'Kenh14', category: 'Hot MXH', url: 'https://kenh14.vn/rss/home.rss', weight: 26, isHotSource: true },

  // Tin tổng hợp & thời sự trong ngày
  { id: 'vnexpress-hot', name: 'VnExpress Xem Nhiều', category: 'Nóng nhất', url: 'https://vnexpress.net/rss/tin-xem-nhieu.rss', weight: 30, isHotSource: true },
  { id: 'googlenews-vn', name: 'Google News VN', category: 'Nóng nhất', url: 'https://news.google.com/rss?hl=vi&gl=VN&ceid=VN:vi', weight: 24, isHotSource: true },
  { id: 'vnexpress-new', name: 'VnExpress', category: 'Thời sự', url: 'https://vnexpress.net/rss/tin-moi-nhat.rss', weight: 16 },
  { id: 'tuoitre', name: 'Tuổi Trẻ', category: 'Thời sự', url: 'https://tuoitre.vn/rss/tin-moi-nhat.rss', weight: 16 },
  { id: 'thanhnien', name: 'Thanh Niên', category: 'Thời sự', url: 'https://thanhnien.vn/rss/home.rss', weight: 15 },
  { id: 'dantri', name: 'Dân Trí', category: 'Thời sự', url: 'https://dantri.com.vn/rss/home.rss', weight: 15 },
  { id: 'vnexpress-world', name: 'VnExpress Thế giới', category: 'Thế giới', url: 'https://vnexpress.net/rss/the-gioi.rss', weight: 14 },
  { id: 'vnexpress-ent', name: 'VnExpress Giải trí', category: 'Giải trí', url: 'https://vnexpress.net/rss/giai-tri.rss', weight: 14 },
  { id: 'vnexpress-biz', name: 'VnExpress Kinh doanh', category: 'Kinh doanh', url: 'https://vnexpress.net/rss/kinh-doanh.rss', weight: 14 },
  { id: 'vnexpress-sport', name: 'VnExpress Thể thao', category: 'Thể thao', url: 'https://vnexpress.net/rss/the-thao.rss', weight: 14 }
];

const GOOGLE_TRENDS_URL = 'https://trends.google.com/trending/rss?geo=VN';
const VI_DIACRITICS_RE = /[ăâđêôơưàảãạầấẩẫậằắẳẵặèẻẽẹềếểễệìỉĩịòỏõọồốổỗộờớởỡợùủũụừứửữựỳỷỹỵ]/i;

function isVietnameseText(text = '') {
  return VI_DIACRITICS_RE.test(text);
}

function classifyArticle(title = '', summary = '', fallbackCategory = 'Thời sự') {
  const hay = `${title} ${summary}`.toLowerCase();
  if (/\b(ai|chatgpt|gemini|openai|claude|copilot|deepseek|llm|midjourney|sora|deepfake)\b|trí tuệ nhân tạo/.test(hay)) {
    return 'AI & Công nghệ';
  }
  if (/mẹo|thủ thuật|hướng dẫn|khắc phục|tăng tốc|tiết kiệm pin|cách bật|cách tắt|cách dùng|cách sửa/.test(hay)) {
    return 'Mẹo Máy tính & ĐT';
  }
  if (/\b(facebook|threads|telegram|tiktok|twitter|x\.com|zalo)\b|mạng xã hội|cộng đồng mạng|xôn xao|viral/.test(hay)) {
    return 'Hot MXH';
  }
  return fallbackCategory;
}

let cache = {
  updatedAt: null,
  nextUpdateAt: null,
  refreshIntervalMs: REFRESH_INTERVAL_MS,
  trends: [],
  articles: [],
  stats: { total: 0, sourcesCount: 0, breakingCount: 0, hotCount: 0 },
  isRefreshing: false,
  lastError: null
};

const sseClients = new Set();

function decodeEntities(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(html = '') {
  return decodeEntities(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
  const match = block.match(re);
  return match ? match[1].trim() : '';
}

function extractImage(itemXml, rawDesc) {
  const enclosureMatch = itemXml.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
  if (enclosureMatch) return enclosureMatch[1];

  const mediaMatch = itemXml.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch) return mediaMatch[1];

  const htPic = extractTag(itemXml, 'ht:picture');
  if (htPic && htPic.startsWith('http')) return htPic;

  const decodedDesc = decodeEntities(rawDesc);
  const imgMatch = decodedDesc.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch) return imgMatch[1];

  return null;
}

function normalizeTitle(title = '') {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssItems(xml, feed) {
  const items = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const itemXml of itemMatches.slice(0, 20)) {
    const rawTitle = extractTag(itemXml, 'title');
    const rawLink = extractTag(itemXml, 'link');
    const rawDesc = extractTag(itemXml, 'description');
    const rawPubDate = extractTag(itemXml, 'pubDate') || extractTag(itemXml, 'dc:date');

    const title = stripHtml(rawTitle);
    const link = decodeEntities(rawLink).trim();
    if (!title || !link || !link.startsWith('http')) continue;

    const summary = stripHtml(rawDesc).slice(0, 240);
    const image = extractImage(itemXml, rawDesc);
    const parsedDate = rawPubDate ? new Date(rawPubDate) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    items.push({
      id: crypto.createHash('md5').update(link).digest('hex').slice(0, 12),
      title,
      summary: summary && summary !== title ? summary : '',
      link,
      image,
      source: feed.name,
      sourceId: feed.id,
      category: classifyArticle(title, summary, feed.category),
      publishedAt: publishedAt.toISOString(),
      timestamp: publishedAt.getTime(),
      weight: feed.weight,
      isHotSource: Boolean(feed.isHotSource)
    });
  }
  return items;
}

async function fetchGoogleTrends() {
  try {
    const res = await fetch(GOOGLE_TRENDS_URL, {
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!res.ok) return { trends: [], trendArticles: [] };
    const xml = await res.text();
    const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
    const trends = [];
    const trendArticles = [];

    for (const itemXml of itemMatches.slice(0, 15)) {
      const keyword = stripHtml(extractTag(itemXml, 'title'));
      const traffic = stripHtml(extractTag(itemXml, 'ht:approx_traffic'));
      const pubDateRaw = extractTag(itemXml, 'pubDate');
      const pubDate = pubDateRaw ? new Date(pubDateRaw) : new Date();
      const picture = stripHtml(extractTag(itemXml, 'ht:picture'));

      if (keyword) {
        trends.push({
          keyword,
          traffic: traffic || 'Đang hot',
          picture: picture.startsWith('http') ? picture : null,
          url: `https://www.google.com/search?q=${encodeURIComponent(keyword)}`
        });
      }

      const newsBlocks = itemXml.match(/<ht:news_item>[\s\S]*?<\/ht:news_item>/gi) || [];
      for (const nb of newsBlocks.slice(0, 2)) {
        const newsTitle = stripHtml(extractTag(nb, 'ht:news_item_title'));
        const newsUrl = decodeEntities(extractTag(nb, 'ht:news_item_url')).trim();
        const newsSource = stripHtml(extractTag(nb, 'ht:news_item_source')) || 'Google Trends';
        const newsPic = stripHtml(extractTag(nb, 'ht:news_item_picture')) || picture;

        if (newsTitle && newsUrl.startsWith('http') && isVietnameseText(newsTitle)) {
          trendArticles.push({
            id: crypto.createHash('md5').update(newsUrl).digest('hex').slice(0, 12),
            title: newsTitle,
            summary: `Xu hướng tìm kiếm: "${keyword}" (${traffic || 'Nóng trên mạng'})`,
            link: newsUrl,
            image: newsPic && newsPic.startsWith('http') ? newsPic : null,
            source: `${newsSource} • Trend`,
            sourceId: 'google-trends',
            category: classifyArticle(newsTitle, keyword, 'Hot MXH'),
            publishedAt: (Number.isNaN(pubDate.getTime()) ? new Date() : pubDate).toISOString(),
            timestamp: (Number.isNaN(pubDate.getTime()) ? new Date() : pubDate).getTime(),
            weight: 42,
            isHotSource: true,
            trendKeyword: keyword,
            trendTraffic: traffic
          });
        }
      }
    }

    return { trends, trendArticles };
  } catch {
    return { trends: [], trendArticles: [] };
  }
}

async function fetchFeed(feed) {
  try {
    const res = await fetch(feed.url, {
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssItems(xml, feed);
  } catch {
    return [];
  }
}

function scoreAndDeduplicate(rawArticles) {
  const now = Date.now();
  const seenUrls = new Set();
  const seenTitles = new Map();
  const result = [];

  for (const item of rawArticles) {
    if (!isVietnameseText(item.title)) continue;
    const cleanUrl = item.link.split('?')[0].replace(/\/$/, '');
    if (seenUrls.has(cleanUrl)) continue;

    const norm = normalizeTitle(item.title);
    if (!norm) continue;

    // Skip near-duplicate titles (first 48 chars match)
    const prefix = norm.slice(0, 48);
    if (seenTitles.has(prefix)) {
      const existing = seenTitles.get(prefix);
      existing.weight += 6; // Boost if multiple outlets cover it!
      if (!existing.image && item.image) existing.image = item.image;
      continue;
    }

    seenUrls.add(cleanUrl);
    const ageMinutes = Math.max(0, (now - item.timestamp) / 60000);
    // Recency score decays over 24 hours
    const recencyScore = Math.max(0, 60 - ageMinutes * 0.12);
    const hotScore = Math.round((item.weight + recencyScore) * 10) / 10;
    const isBreaking = ageMinutes <= 90;
    const isHot = item.isHotSource || hotScore >= 72;

    const enriched = {
      ...item,
      hotScore,
      isBreaking,
      isHot
    };

    seenTitles.set(prefix, enriched);
    result.push(enriched);
  }

  result.sort((a, b) => b.hotScore - a.hotScore || b.timestamp - a.timestamp);
  return result.slice(0, 180);
}

function broadcastUpdate() {
  const payload = JSON.stringify({
    updatedAt: cache.updatedAt,
    nextUpdateAt: cache.nextUpdateAt,
    refreshIntervalMs: cache.refreshIntervalMs,
    trends: cache.trends,
    articles: cache.articles,
    stats: cache.stats
  });

  for (const res of sseClients) {
    try {
      res.write(`event: news-update\ndata: ${payload}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

async function refreshAllNews(reason = 'scheduled') {
  if (cache.isRefreshing) return cache;
  cache.isRefreshing = true;

  try {
    const [feedResults, trendsResult] = await Promise.all([
      Promise.all(FEEDS.map(fetchFeed)),
      fetchGoogleTrends()
    ]);

    const combined = [
      ...trendsResult.trendArticles,
      ...feedResults.flat()
    ];

    const articles = scoreAndDeduplicate(combined);
    const sourcesSet = new Set(articles.map((a) => a.source));
    const now = Date.now();

    cache = {
      updatedAt: new Date(now).toISOString(),
      nextUpdateAt: new Date(now + REFRESH_INTERVAL_MS).toISOString(),
      refreshIntervalMs: REFRESH_INTERVAL_MS,
      trends: trendsResult.trends,
      articles,
      stats: {
        total: articles.length,
        sourcesCount: sourcesSet.size,
        breakingCount: articles.filter((a) => a.isBreaking).length,
        hotCount: articles.filter((a) => a.isHot).length
      },
      isRefreshing: false,
      lastError: null
    };

    console.log(
      `[${new Date().toLocaleTimeString('vi-VN')}] Refreshed (${reason}): ${articles.length} articles, ${cache.trends.length} trends`
    );
    broadcastUpdate();
  } catch (err) {
    cache.isRefreshing = false;
    cache.lastError = err.message;
    console.error('Refresh failed:', err);
  }

  return cache;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/info' && req.method === 'GET') {
    const nets = os.networkInterfaces();
    const lanUrls = [];
    for (const ifaces of Object.values(nets)) {
      for (const iface of ifaces || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          lanUrls.push(`http://${iface.address}:${PORT}`);
        }
      }
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ port: PORT, lanUrls }));
    return;
  }

  if (url.pathname === '/api/news' && req.method === 'GET') {
    if (!cache.updatedAt) {
      await refreshAllNews('initial');
    }
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(
      JSON.stringify({
        updatedAt: cache.updatedAt,
        nextUpdateAt: cache.nextUpdateAt,
        refreshIntervalMs: cache.refreshIntervalMs,
        trends: cache.trends,
        articles: cache.articles,
        stats: cache.stats
      })
    );
    return;
  }

  if (url.pathname === '/api/refresh' && req.method === 'POST') {
    const lastMs = cache.updatedAt ? new Date(cache.updatedAt).getTime() : 0;
    if (Date.now() - lastMs > 8000) {
      await refreshAllNews('manual');
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(
      JSON.stringify({
        updatedAt: cache.updatedAt,
        nextUpdateAt: cache.nextUpdateAt,
        refreshIntervalMs: cache.refreshIntervalMs,
        trends: cache.trends,
        articles: cache.articles,
        stats: cache.stats
      })
    );
    return;
  }

  if (url.pathname === '/api/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  // Static files
  let reqPath = url.pathname === '/' ? '/index.html' : url.pathname;
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const content = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }
});

server.listen(PORT, '0.0.0.0', async () => {
  console.log(`Hot News Hub running at http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const ifaces of Object.values(nets)) {
    for (const iface of ifaces || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        console.log(`LAN / Mobile URL: http://${iface.address}:${PORT}`);
      }
    }
  }
  await refreshAllNews('startup');
  setInterval(() => {
    refreshAllNews('interval-5m');
  }, REFRESH_INTERVAL_MS);
});
