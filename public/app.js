const state = {
  articles: [],
  trends: [],
  stats: { total: 0, sourcesCount: 0, breakingCount: 0, hotCount: 0 },
  updatedAt: null,
  nextUpdateAt: null,
  refreshIntervalMs: 5 * 60 * 1000,
  category: 'all',
  search: '',
  activeTrend: '',
  savedIds: new Set(JSON.parse(localStorage.getItem('hotNewsSavedIds') || '[]')),
  savedArticles: JSON.parse(localStorage.getItem('hotNewsSavedMap') || '{}')
};

const els = {
  tickerTrack: document.getElementById('tickerTrack'),
  searchInput: document.getElementById('searchInput'),
  countdownText: document.getElementById('countdownText'),
  refreshBtn: document.getElementById('refreshBtn'),
  themeToggle: document.getElementById('themeToggle'),
  themeIcon: document.getElementById('themeIcon'),
  metaStats: document.getElementById('metaStats'),
  lastUpdatedText: document.getElementById('lastUpdatedText'),
  trendsSection: document.getElementById('trendsSection'),
  trendsList: document.getElementById('trendsList'),
  categoryNav: document.getElementById('categoryNav'),
  savedCount: document.getElementById('savedCount'),
  heroSection: document.getElementById('heroSection'),
  feedTitle: document.getElementById('feedTitle'),
  feedCount: document.getElementById('feedCount'),
  newsGrid: document.getElementById('newsGrid'),
  emptyState: document.getElementById('emptyState'),
  resetFilterBtn: document.getElementById('resetFilterBtn'),
  toast: document.getElementById('toast'),
  mobileShareBtn: document.getElementById('mobileShareBtn'),
  mobileModal: document.getElementById('mobileModal'),
  closeMobileModal: document.getElementById('closeMobileModal'),
  lanUrlList: document.getElementById('lanUrlList')
};

function escapeHtml(str = '') {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatRelativeTime(iso) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  return `${Math.floor(hrs / 24)} ngày trước`;
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => els.toast.classList.add('hidden'), 3500);
}

function saveBookmarksToStorage() {
  localStorage.setItem('hotNewsSavedIds', JSON.stringify([...state.savedIds]));
  localStorage.setItem('hotNewsSavedMap', JSON.stringify(state.savedArticles));
  els.savedCount.textContent = state.savedIds.size;
}

function toggleBookmark(articleId) {
  if (state.savedIds.has(articleId)) {
    state.savedIds.delete(articleId);
    delete state.savedArticles[articleId];
  } else {
    const found = state.articles.find((a) => a.id === articleId);
    if (found) {
      state.savedIds.add(articleId);
      state.savedArticles[articleId] = found;
    }
  }
  saveBookmarksToStorage();
  renderAll();
}

function getFilteredArticles() {
  let list =
    state.category === 'saved'
      ? Object.values(state.savedArticles)
      : state.articles;

  if (state.category !== 'all' && state.category !== 'saved') {
    list = list.filter((a) => a.category === state.category);
  }

  const q = (state.activeTrend || state.search).trim().toLowerCase();
  if (q) {
    list = list.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.summary && a.summary.toLowerCase().includes(q)) ||
        a.source.toLowerCase().includes(q)
    );
  }

  return list;
}

function renderTicker() {
  const top = state.articles.slice(0, 12);
  if (!top.length) return;
  els.tickerTrack.innerHTML = top
    .map(
      (a) =>
        `<a href="${escapeHtml(a.link)}" target="_blank" rel="noopener noreferrer">• [${escapeHtml(
          a.source
        )}] ${escapeHtml(a.title)}</a>`
    )
    .join('');
}

function renderTrends() {
  if (!state.trends.length) {
    els.trendsSection.classList.add('hidden');
    return;
  }
  els.trendsSection.classList.remove('hidden');
  els.trendsList.innerHTML = state.trends
    .map((t) => {
      const active = state.activeTrend === t.keyword ? 'active' : '';
      return `
        <button class="trend-chip ${active}" data-trend="${escapeHtml(t.keyword)}">
          <span>${escapeHtml(t.keyword)}</span>
          <span class="trend-traffic">${escapeHtml(t.traffic)}</span>
        </button>
      `;
    })
    .join('');
}

function renderHero(articles) {
  const showHero =
    state.category === 'all' && !state.search.trim() && !state.activeTrend && articles.length >= 4;

  if (!showHero) {
    els.heroSection.classList.add('hidden');
    els.heroSection.innerHTML = '';
    return articles;
  }

  els.heroSection.classList.remove('hidden');
  const main = articles[0];
  const side = articles.slice(1, 5);

  const mainImg = main.image
    ? `<img class="hero-main-img" src="${escapeHtml(main.image)}" alt="" loading="lazy" onerror="this.remove()" />`
    : '';

  const sideHtml = side
    .map((a) => {
      const thumb = a.image
        ? `<img class="hero-side-thumb" src="${escapeHtml(a.image)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
        : `<div class="hero-side-thumb" style="display:grid;place-items:center;font-weight:800;font-size:12px;color:#64748b;">${escapeHtml(
            a.source.slice(0, 10)
          )}</div>`;

      return `
        <a class="hero-side-card" href="${escapeHtml(a.link)}" target="_blank" rel="noopener noreferrer">
          ${thumb}
          <div class="hero-side-body">
            <div class="badge-row">
              ${a.isBreaking ? '<span class="badge badge-breaking">MỚI</span>' : ''}
              <span class="badge badge-source">${escapeHtml(a.source)}</span>
              <span class="time-text">${formatRelativeTime(a.publishedAt)}</span>
            </div>
            <h4>${escapeHtml(a.title)}</h4>
          </div>
        </a>
      `;
    })
    .join('');

  els.heroSection.innerHTML = `
    <a class="hero-main" href="${escapeHtml(main.link)}" target="_blank" rel="noopener noreferrer">
      ${mainImg}
      <div class="hero-main-overlay">
        <div class="badge-row">
          <span class="badge badge-breaking">NÓNG NHẤT HÔM NAY</span>
          <span class="badge badge-source">${escapeHtml(main.source)}</span>
          <span class="time-text" style="color:#e2e8f0">${formatRelativeTime(main.publishedAt)}</span>
        </div>
        <h3>${escapeHtml(main.title)}</h3>
        ${main.summary ? `<p>${escapeHtml(main.summary)}</p>` : ''}
      </div>
    </a>
    <div class="hero-side">${sideHtml}</div>
  `;

  return articles.slice(5);
}

function renderGrid(articles) {
  els.feedCount.textContent = `${articles.length} bài viết`;

  if (!articles.length) {
    els.newsGrid.innerHTML = '';
    els.emptyState.classList.remove('hidden');
    return;
  }

  els.emptyState.classList.add('hidden');
  els.newsGrid.innerHTML = articles
    .map((a) => {
      const isSaved = state.savedIds.has(a.id);
      const media = a.image
        ? `<img class="card-thumb" src="${escapeHtml(a.image)}" alt="" loading="lazy" onerror="this.outerHTML='<div class=\\'card-thumb-fallback\\'>${escapeHtml(
            a.source
          )}</div>'" />`
        : `<div class="card-thumb-fallback">${escapeHtml(a.source)}</div>`;

      return `
        <article class="news-card">
          <div class="card-thumb-wrap">
            <a href="${escapeHtml(a.link)}" target="_blank" rel="noopener noreferrer">${media}</a>
            <button class="bookmark-btn ${isSaved ? 'saved' : ''}" data-bookmark="${escapeHtml(a.id)}" title="Lưu bài viết">
              ${isSaved ? '🔖 Đã lưu' : '🔖 Lưu'}
            </button>
          </div>
          <div class="card-body">
            <div class="badge-row">
              ${a.isBreaking ? '<span class="badge badge-breaking">MỚI</span>' : ''}
              ${a.isHot ? '<span class="badge badge-hot">HOT</span>' : ''}
              <span class="badge badge-source">${escapeHtml(a.source)}</span>
            </div>
            <a class="card-title" href="${escapeHtml(a.link)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(a.title)}
            </a>
            ${a.summary ? `<p class="card-summary">${escapeHtml(a.summary)}</p>` : '<div style="flex:1"></div>'}
            <div class="card-footer">
              <span>${escapeHtml(a.category)}</span>
              <span>${formatRelativeTime(a.publishedAt)}</span>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderMeta() {
  els.savedCount.textContent = state.savedIds.size;
  els.metaStats.innerHTML = `
    <span>📰 <strong>${state.stats.total}</strong> tin tổng hợp</span>
    <span>🔥 <strong>${state.stats.hotCount}</strong> tin nóng</span>
    <span>⚡ <strong>${state.stats.breakingCount}</strong> tin mới 90 phút qua</span>
    <span>📡 <strong>${state.stats.sourcesCount}</strong> nguồn báo &amp; mạng</span>
  `;
  if (state.updatedAt) {
    els.lastUpdatedText.textContent = `Cập nhật lần cuối: ${new Date(state.updatedAt).toLocaleTimeString('vi-VN')}`;
  }
}

function renderAll() {
  renderMeta();
  renderTicker();
  renderTrends();
  const filtered = getFilteredArticles();
  const remaining = renderHero(filtered);
  els.feedTitle.textContent = state.activeTrend
    ? `Tin liên quan: "${state.activeTrend}"`
    : state.category === 'all'
    ? 'Bảng tin tổng hợp'
    : state.category === 'saved'
    ? 'Bài viết đã lưu'
    : state.category;
  renderGrid(remaining);
}

function applyPayload(data, notify = false) {
  state.articles = data.articles || [];
  state.trends = data.trends || [];
  state.stats = data.stats || state.stats;
  state.updatedAt = data.updatedAt;
  state.nextUpdateAt = data.nextUpdateAt;
  state.refreshIntervalMs = data.refreshIntervalMs || 5 * 60 * 1000;
  renderAll();
  if (notify) {
    showToast(`Đã cập nhật ${state.articles.length} tin nóng mới nhất!`);
  }
}

async function fetchNews(manual = false) {
  els.refreshBtn.classList.add('spinning');
  try {
    const res = await fetch(manual ? '/api/refresh' : '/api/news', {
      method: manual ? 'POST' : 'GET'
    });
    if (!res.ok) throw new Error('Lỗi tải dữ liệu');
    const data = await res.json();
    applyPayload(data, manual);
  } catch (err) {
    showToast('Không thể cập nhật tin lúc này, sẽ thử lại sau.');
  } finally {
    els.refreshBtn.classList.remove('spinning');
  }
}

function startCountdown() {
  setInterval(() => {
    if (!state.nextUpdateAt) return;
    const diffMs = Math.max(0, new Date(state.nextUpdateAt).getTime() - Date.now());
    const totalSec = Math.floor(diffMs / 1000);
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    els.countdownText.textContent = `Cập nhật sau ${mm}:${ss}`;

    if (diffMs === 0) {
      fetchNews(false);
    }
  }, 1000);
}

function connectSSE() {
  const evtSource = new EventSource('/api/stream');
  evtSource.addEventListener('news-update', (e) => {
    try {
      const data = JSON.parse(e.data);
      applyPayload(data, true);
    } catch {}
  });
}

// Event Listeners
els.refreshBtn.addEventListener('click', () => fetchNews(true));

els.searchInput.addEventListener('input', (e) => {
  state.search = e.target.value;
  state.activeTrend = '';
  renderAll();
});

els.categoryNav.addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-btn');
  if (!btn) return;
  document.querySelectorAll('.cat-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  state.category = btn.dataset.category;
  renderAll();
});

els.trendsList.addEventListener('click', (e) => {
  const chip = e.target.closest('.trend-chip');
  if (!chip) return;
  const kw = chip.dataset.trend;
  state.activeTrend = state.activeTrend === kw ? '' : kw;
  renderAll();
});

els.newsGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-bookmark]');
  if (!btn) return;
  e.preventDefault();
  toggleBookmark(btn.dataset.bookmark);
});

els.resetFilterBtn.addEventListener('click', () => {
  state.category = 'all';
  state.search = '';
  state.activeTrend = '';
  els.searchInput.value = '';
  document.querySelectorAll('.cat-btn').forEach((b) => b.classList.toggle('active', b.dataset.category === 'all'));
  renderAll();
});

els.themeToggle.addEventListener('click', () => {
  const html = document.documentElement;
  const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  els.themeIcon.textContent = next === 'dark' ? '☀️' : '🌙';
  localStorage.setItem('hotNewsTheme', next);
});

// Init
const savedTheme = localStorage.getItem('hotNewsTheme');
if (savedTheme) {
  document.documentElement.setAttribute('data-theme', savedTheme);
  els.themeIcon.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// Auto-hide sticky header when scrolling down on mobile
(() => {
  const headerEl = document.querySelector('.site-header');
  if (!headerEl) return;
  let lastScrollY = window.scrollY;
  let ticking = false;

  const updateHeaderVisibility = () => {
    const currentY = window.scrollY;
    if (window.innerWidth > 768 || currentY < 70) {
      headerEl.classList.remove('header-hidden');
    } else if (currentY > lastScrollY + 10) {
      headerEl.classList.add('header-hidden');
    } else if (currentY < lastScrollY - 8) {
      headerEl.classList.remove('header-hidden');
    }
    lastScrollY = currentY;
    ticking = false;
  };

  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        window.requestAnimationFrame(updateHeaderVisibility);
        ticking = true;
      }
    },
    { passive: true }
  );

  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
      headerEl.classList.remove('header-hidden');
    }
  });
})();

async function openMobileModal() {
  els.mobileModal.classList.remove('hidden');
  try {
    const res = await fetch('/api/info');
    const info = await res.json();
    const urls = info.lanUrls && info.lanUrls.length ? info.lanUrls : [window.location.origin];
    els.lanUrlList.innerHTML = urls
      .map(
        (u) => `
        <div class="lan-url-row">
          <span>${escapeHtml(u)}</span>
          <button class="copy-btn" data-copy="${escapeHtml(u)}">Sao chép</button>
        </div>`
      )
      .join('');
  } catch {
    els.lanUrlList.innerHTML = `<div class="lan-url-row"><span>${escapeHtml(window.location.origin)}</span></div>`;
  }
}

els.mobileShareBtn?.addEventListener('click', openMobileModal);
els.closeMobileModal?.addEventListener('click', () => els.mobileModal.classList.add('hidden'));
els.mobileModal?.addEventListener('click', (e) => {
  if (e.target === els.mobileModal) els.mobileModal.classList.add('hidden');
  const copyBtn = e.target.closest('[data-copy]');
  if (copyBtn) {
    navigator.clipboard?.writeText(copyBtn.dataset.copy);
    showToast('Đã sao chép địa chỉ!');
  }
});

fetchNews(false);
startCountdown();
connectSSE();
