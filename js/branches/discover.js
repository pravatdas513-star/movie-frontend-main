// Branch: Immersive Home Shelves, Full-Bleed Hero Carousel, Search, Randomizer & Sort/Filter
import { loadTitleMedia } from './titleMedia.js';
import { loadWatchOrderGuide, getFranchiseItems } from './titleGuide.js?v=11';
import { FAN_REACTIONS, getUserVoteForTitle, loadGlobalFanRating, submitFanRating, askInlineTitleAI } from './titleSocial.js';
import { computePsychProfile, applyPsychTheme, scoreItemForProfile, rankShelvesForProfile, recordPsychInteraction, getItemAccentColor, applyPosterTheme, extractPosterTheme } from './psychMap.js';
import { getVaultState } from './storage.js';
import { registerCatalogPosters } from './posters.js';

const ALL_GENRES = [
    "Retro Anime",
    "Mind-Bending Sci-Fi",
    "Cozy Anime",
    "90s Thrillers",
    "Dark Psychological",
    "Hidden Gems",
    "Emotional Drama",
    "Action & Adventure",
    "Crime & Mystery",
    "Comedy & Feel-Good",
    "Fantasy",
    "Horror"
];

const SHELVES = [
    { id: "top-picks", title: "Top Picks", mode: "ranked", filter: () => true },
    { id: "cozy-anime", title: "Cozy Anime", mode: "grid", filter: m => (m.categories || []).includes("Cozy Anime") },
    { id: "mind-bending", title: "Mind-Bending Sci-Fi", mode: "grid", filter: m => (m.categories || []).includes("Mind-Bending Sci-Fi") },
    { id: "hidden-gems", title: "Hidden Gems", mode: "ranked", filter: m => (m.categories || []).includes("Hidden Gems") },
    { id: "top-anime", title: "Top Anime", mode: "ranked", filter: m => m.is_movie === false },
    { id: "top-movies", title: "Top Movies", mode: "ranked", filter: m => m.is_movie === true },
    { id: "90s-thrillers", title: "90s Thrillers", mode: "grid", filter: m => (m.categories || []).includes("90s Thrillers") },
    { id: "dark-psych", title: "Dark Psychological", mode: "grid", filter: m => (m.categories || []).includes("Dark Psychological") },
    { id: "retro-anime", title: "Retro Anime", mode: "grid", filter: m => (m.categories || []).includes("Retro Anime") },
    { id: "action", title: "Action & Adventure", mode: "grid", filter: m => (m.categories || []).includes("Action & Adventure") },
    { id: "drama", title: "Emotional Drama", mode: "grid", filter: m => (m.categories || []).includes("Emotional Drama") },
    { id: "crime", title: "Crime & Mystery", mode: "grid", filter: m => (m.categories || []).includes("Crime & Mystery") },
    { id: "fantasy", title: "Fantasy", mode: "grid", filter: m => (m.categories || []).includes("Fantasy") },
    { id: "comedy", title: "Comedy & Feel-Good", mode: "grid", filter: m => (m.categories || []).includes("Comedy & Feel-Good") },
    { id: "horror", title: "Horror", mode: "grid", filter: m => (m.categories || []).includes("Horror") }
];

const RECENT_SEARCH_KEY = "chillipick_recent_searches_v1";
const PAGE_SIZE = 40;

let catalogData = [];
let heroItems = [];
let heroIndex = 0;
let heroTimer = null;

// Search & Filter state
let searchQuery = "";
let _sf = {}; try { _sf = JSON.parse(localStorage.getItem('ww_saved_filters') || '{}') || {}; } catch(e) {}
let filterFormat = _sf.format || 'all';
let filterSort = _sf.sort || 'default';
let filterGenres = new Set(Array.isArray(_sf.genres) ? _sf.genres : []);
function _saveFilters(){ try { localStorage.setItem('ww_saved_filters', JSON.stringify({format:filterFormat,sort:filterSort,genres:Array.from(filterGenres)})); } catch(e){} }
let draftFormat = "all";
let draftSort = "default";
let draftGenres = new Set();
let visibleLimit = PAGE_SIZE;

// Active overlays
let activeSeeAllShelf = null;
let seeAllLimit = PAGE_SIZE;
let activeDetailSeed = null;

export async function loadCatalog() {
    if (catalogData.length > 0) return catalogData;
    try {
        const res = await fetch('data/catalog.json?v=22');
        if (!res.ok) throw new Error("Catalog fetch failed");
        catalogData = await res.json();
        try {
            const res2 = await fetch('data/catalog_2.json?v=4');
            if (res2.ok) {
                const extra = await res2.json();
                if (Array.isArray(extra) && extra.length > 0) {
                    catalogData = catalogData.concat(extra);
                }
            }
        } catch (e2) {}
        try {
            const res3 = await fetch('data/catalog_3.json?v=1');
            if (res3.ok) {
                const extra3 = await res3.json();
                if (Array.isArray(extra3) && extra3.length > 0) {
                    catalogData = catalogData.concat(extra3);
                }
            }
        } catch (e3) {}
        try {
            const res4 = await fetch('data/catalog_4.json?v=1');
            if (res4.ok) {
                const extra4 = await res4.json();
                if (Array.isArray(extra4) && extra4.length > 0) {
                    catalogData = catalogData.concat(extra4);
                }
            }
        } catch (e4) {}
        catalogData.forEach(m => { if (m.poster && !m.poster.startsWith('http') && !m.poster.includes('?')) m.poster += '?v=hd13'; });
        registerCatalogPosters(catalogData);
    } catch (e) {
        console.log("Catalog load error:", e);
        catalogData = [];
    }
    return catalogData;
}

export function getCatalogData() {
    return catalogData;
}

function escapeAttr(str) {
    return (str || "").replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function escapeHtml(str) {
    return (str || "")
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function getTrailerUrl(item) {
    return item.trailer_id
        ? `https://www.youtube.com/watch?v=${encodeURIComponent(item.trailer_id)}`
        : `https://www.youtube.com/results?search_query=${encodeURIComponent(item.title + " " + (item.year || "") + " official trailer")}`;
}

function scoreSimilarity(seed, candidate) {
    if (!seed || !candidate || seed.title === candidate.title) return -1;
    let score = 0;
    const seedSim = (seed.similar || []).map(s => s.toLowerCase());
    if (seedSim.includes(candidate.title.toLowerCase())) score += 10;

    const seedTags = new Set((seed.tags || []).map(t => t.toLowerCase()));
    (candidate.tags || []).forEach(t => {
        if (seedTags.has(t.toLowerCase())) score += 2;
    });

    const seedCats = new Set(seed.categories || []);
    (candidate.categories || []).forEach(c => {
        if (seedCats.has(c)) score += 2;
    });

    if (Boolean(seed.is_movie) === Boolean(candidate.is_movie)) score += 1;
    return score;
}

function getSimilarItems(seed) {
    return catalogData
        .map(item => ({ item, score: scoreSimilarity(seed, item) }))
        .filter(x => x.score > 1)
        .sort((a, b) => b.score - a.score)
        .slice(0, 14)
        .map(x => x.item);
}

/* =========================================
   HERO CAROUSEL
========================================= */
function _getTastePref(){ try{ return localStorage.getItem('ww_taste_pref') || ''; }catch(e){ return ''; } }
function _matchesTastePref(m){ const p=_getTastePref(); if(Object.is(p,'anime')) return m && Object.is(m.is_movie,false); if(Object.is(p,'movies')) return m && Object.is(m.is_movie,true); return true; }
function _maybeShowTasteModal(){ if(Object.is(typeof document,'undefined') || _getTastePref() || document.getElementById('ww-taste-modal')) return; const el=document.createElement('div'); el.id='ww-taste-modal'; el.style.cssText='position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(8,10,12,0.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);'; el.innerHTML='<div style="width:100%;max-width:340px;background:#14171c;border:1px solid rgba(255,255,255,0.1);border-radius:20px;padding:24px 20px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.6);"><div style="font-size:20px;font-weight:700;color:#fff;margin-bottom:6px;">What&#39;s your vibe?</div><div style="font-size:13px;color:#9aa4b2;margin-bottom:18px;line-height:1.4;">Pick what you love most - we&#39;ll tune your feed right away.</div><div style="display:flex;flex-direction:column;gap:10px;"><button type="button" data-pref="anime" onclick="window.setTastePref(this.dataset.pref)" style="padding:13px 16px;border-radius:12px;border:1px solid rgba(6,193,73,0.45);background:rgba(6,193,73,0.12);color:#fff;font-size:15px;font-weight:600;cursor:pointer;">Anime <span style="display:block;font-size:11px;font-weight:400;color:#a8b3c2;margin-top:2px;">Series &amp; animated films</span></button><button type="button" data-pref="movies" onclick="window.setTastePref(this.dataset.pref)" style="padding:13px 16px;border-radius:12px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#fff;font-size:15px;font-weight:600;cursor:pointer;">Movies <span style="display:block;font-size:11px;font-weight:400;color:#a8b3c2;margin-top:2px;">Live-action cinema</span></button><button type="button" data-pref="both" onclick="window.setTastePref(this.dataset.pref)" style="padding:13px 16px;border-radius:12px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#fff;font-size:15px;font-weight:600;cursor:pointer;">Both <span style="display:block;font-size:11px;font-weight:400;color:#a8b3c2;margin-top:2px;">Best of both worlds</span></button></div></div>'; document.body.appendChild(el); }
export function setTastePref(pref){ try{ localStorage.setItem('ww_taste_pref', pref); }catch(e){} const m=document.getElementById('ww-taste-modal'); if(m) m.remove(); heroItems=[]; heroIndex=0; renderHeroCarousel(); renderHomeShelves(); }
if(!Object.is(typeof window,'undefined')){ window.setTastePref=setTastePref; }
function pickHeroSpotlight() {
    const withPosters = catalogData.filter(m => m && m.poster).filter(_matchesTastePref);
    if (withPosters.length === 0) return [];
    const profile = computePsychProfile(catalogData);
    applyPsychTheme(profile); _maybeShowTasteModal();
    if (profile.hasSignals) {
        const state = getVaultState();
        const watchedSet = new Set((state.checkedMovies || []).map(t => t.toLowerCase()));
        const scored = withPosters
            .filter(m => !watchedSet.has(m.title.toLowerCase()))
            .map(m => ({ m, s: scoreItemForProfile(m, profile) }))
            .filter(x => x.s > 0)
            .sort((a, b) => b.s - a.s)
            .slice(0, 8)
            .map(x => x.m);
        if (scored.length >= 4) return scored;
    }
    const preferred = [
        "Whisper of the Heart",
        "Your Name",
        "Interstellar",
        "Cowboy Bebop",
        "Blade Runner 2049",
        "Spirited Away",
        "Inception",
        "Akira"
    ];
    const picked = [];
    preferred.forEach(title => {
        const match = withPosters.find(m => m.title.toLowerCase() === title.toLowerCase());
        if (match) picked.push(match);
    });
    for (let i = 0; i < withPosters.length && picked.length < 8; i++) {
        if (!picked.some(p => p.title === withPosters[i].title)) {
            picked.push(withPosters[i]);
        }
    }
    return picked;
}

export function renderHeroCarousel() {
    const el = document.getElementById('hero-carousel');
    if (!el || catalogData.length === 0) return;

    if (heroItems.length === 0) {
        heroItems = pickHeroSpotlight();
    }

    const state = getVaultState();
    const savedSet = new Set((state.watchlist || []).map(m => (m.title || "").toLowerCase()));

    el.innerHTML = heroItems.map((m, idx) => {
        const isSaved = savedSet.has(m.title.toLowerCase());
        const safeTitle = escapeAttr(m.title);
        const genres = (m.categories && m.categories.length > 0 ? m.categories : [m.is_movie ? "Movie" : "Anime"]).slice(0, 3).join(", ");
        const trailerUrl = getTrailerUrl(m);

        return `
            <div class="hero-slide ${idx === heroIndex ? 'active' : ''}" data-title="${safeTitle}" onclick="showSimilarTo(this.dataset.title)">
                <img class="hero-bg-img" src="${escapeAttr(m.poster)}" alt="${safeTitle}">
                <div class="hero-gradient"></div>
                <div class="hero-content">
                    <h1 class="hero-title">${escapeHtml(m.title)}</h1>
                    <div class="hero-genres">${escapeHtml(genres)} • ${escapeHtml(String(m.year || ''))}</div>
                    <div class="hero-actions" onclick="event.stopPropagation()">
                        <button type="button" class="hero-btn-primary" onclick="window.playDirectTrailer(this)" data-title="${safeTitle}" data-year="${m.year || ''}" data-trailerid="${m.trailer_id || ''}">▶ Trailer</button>
                        <button type="button" class="hero-btn-secondary ${isSaved ? 'saved' : ''}" onclick="quickToggleSave('${safeTitle}', this)">${isSaved ? '✓ My List' : '+ My List'}</button>
                    </div>
                </div>
            </div>
        `;
    }).join('') + `
        <div class="hero-dots">
            ${heroItems.map((_, idx) => `<button class="hero-dot ${idx === heroIndex ? 'active' : ''}" onclick="goToHeroSlide(${idx})" aria-label="Slide ${idx + 1}"></button>`).join('')}
        </div>
    `;

    attachHeroSwipe(el);
    startHeroAutoRotate();
}

function attachHeroSwipe(el) {
    if (!el || el.dataset.swipeBound) return;
    el.dataset.swipeBound = "1";
    let startX = 0, startY = 0, isDragging = false, didSwipe = false;

    const onStart = (x, y) => { startX = x; startY = y; isDragging = true; didSwipe = false; };
    const onEnd = (x, y) => {
        if (!isDragging) return;
        isDragging = false;
        const dx = x - startX;
        const dy = y - startY;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) && heroItems.length > 1) {
            didSwipe = true;
            const next = dx < 0
                ? (heroIndex + 1) % heroItems.length
                : (heroIndex - 1 + heroItems.length) % heroItems.length;
            goToHeroSlide(next);
            startHeroAutoRotate();
            setTimeout(() => { didSwipe = false; }, 120);
        }
    };

    el.addEventListener('touchstart', e => {
        if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    el.addEventListener('touchend', e => {
        if (e.changedTouches.length === 1) onEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }, { passive: true });
    el.addEventListener('mousedown', e => onStart(e.clientX, e.clientY));
    el.addEventListener('mouseup', e => onEnd(e.clientX, e.clientY));
    el.addEventListener('click', e => {
        if (didSwipe) { e.preventDefault(); e.stopPropagation(); }
    }, true);
}

function startHeroAutoRotate() {
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = setInterval(() => {
        if (heroItems.length < 2) return;
        const homeView = document.getElementById('home-view');
        if (!homeView || !homeView.classList.contains('active')) return;
        goToHeroSlide((heroIndex + 1) % heroItems.length);
    }, 6500);
}

let _lastBrowseList=[]; let _franchiseNav=[];
function _syncHeroColor(m){ const e=document.getElementById('hero-carousel'); if(!e||!m) return; const fb=getItemAccentColor(m); e.style.setProperty('--green',fb); e.style.setProperty('--green-hover',fb); if(m.poster) extractPosterTheme(m.poster,m).then(t=>{ if(t&&t['--green']){ e.style.setProperty('--green',t['--green']); e.style.setProperty('--green-hover',t['--green-hover']||t['--green']); if(t['--green-soft']) e.style.setProperty('--green-soft',t['--green-soft']); } }); }
export function goToHeroSlide(idx) {
    heroIndex = idx;
    const slides = document.querySelectorAll('#hero-carousel .hero-slide');
    const dots = document.querySelectorAll('#hero-carousel .hero-dot');
    slides.forEach((s, i) => s.classList.toggle('active', i === heroIndex));
    dots.forEach((d, i) => d.classList.toggle('active', i === heroIndex)); _syncHeroColor(heroItems[heroIndex]);
}

/* =========================================
   HOME HORIZONTAL SHELVES
========================================= */
function renderPosterCard(m, watchedSet, extraClass = "shelf-card") {
    const safeTitle = escapeAttr(m.title);
    const isWatched = watchedSet.has(m.title.toLowerCase());
    const typeLabel = m.is_movie ? "MOVIE" : "ANIME";
    const typeClass = m.is_movie ? "movie-badge" : "";

    return `
        <div class="${extraClass}" data-title="${safeTitle}" onclick="showSimilarTo(this.dataset.title)">
            <div class="poster-frame">
                <img src="${escapeAttr(m.poster || '')}" alt="${safeTitle}" loading="lazy" decoding="async">
                <span class="poster-badge-tl ${typeClass}" style="background:${getItemAccentColor(m)}" data-poster="${escapeAttr(m.poster || '')}">${typeLabel}</span>
                ${isWatched ? '<span class="poster-badge-seen">✓</span>' : ''}
                ${m.year ? `<span class="poster-badge-bl">${escapeHtml(String(m.year))}</span>` : ''}
            </div>
            <div class="${extraClass === 'shelf-card' ? 'shelf-card-title' : 'grid-poster-title'}">${escapeHtml(m.title)}</div>
        </div>
    `;
}

export function renderHomeShelves() {
    const container = document.getElementById('home-shelves');
    if (!container) return;

    const state = getVaultState();
    const watchedSet = new Set((state.checkedMovies || []).map(t => t.toLowerCase()));
    const profile = computePsychProfile(catalogData);
    applyPsychTheme(profile);

    let psychShelfHtml = '';
    if (profile.hasSignals) {
        const psychItems = catalogData
            .filter(m => m && m.poster && _matchesTastePref(m) && !watchedSet.has(m.title.toLowerCase()))
            .map(m => ({ m, s: scoreItemForProfile(m, profile) }))
            .filter(x => x.s > 0)
            .sort((a, b) => b.s - a.s)
            .slice(0, 15)
            .map(x => x.m);
        if (psychItems.length > 0) {
            psychShelfHtml = `
                <div class="shelf-block">
                    <div class="section-row-head">
                        <span class="section-row-title">${escapeHtml(profile.dominant.shelfTitle)}</span>
                    </div>
                    <div class="shelf-track">
                        ${psychItems.map(m => renderPosterCard(m, watchedSet, "shelf-card")).join('')}
                    </div>
                </div>
            `;
        }
    }

    const orderedShelves = rankShelvesForProfile(SHELVES, profile);
    const html = psychShelfHtml + orderedShelves.map(shelf => {
        const items = catalogData.filter(m => _matchesTastePref(m) && shelf.filter(m)).slice(0, 15);
        if (items.length === 0) return '';

        return `
            <div class="shelf-block">
                <div class="section-row-head">
                    <span class="section-row-title">${escapeHtml(shelf.title)}</span>
                    <button class="text-green-btn" onclick="openSeeAll('${shelf.id}')">See all</button>
                </div>
                <div class="shelf-track">
                    ${items.map(m => renderPosterCard(m, watchedSet, "shelf-card")).join('')}
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = html;
}

/* =========================================
   "SEE ALL" FULL-SCREEN OVERLAY (RANKED OR 2-COL GRID)
========================================= */
export function openSeeAll(shelfId) {
    const shelf = SHELVES.find(s => s.id === shelfId);
    if (!shelf) return;
    activeSeeAllShelf = shelf;
    seeAllLimit = PAGE_SIZE;

    const overlay = document.getElementById('see-all-overlay');
    const titleEl = document.getElementById('see-all-title');
    if (titleEl) titleEl.textContent = shelf.title;
    if (overlay) overlay.style.display = 'flex';

    renderSeeAllContent();
}

export function closeSeeAll() {
    const overlay = document.getElementById('see-all-overlay');
    if (overlay) overlay.style.display = 'none';
    activeSeeAllShelf = null;
}

export function loadMoreSeeAll() {
    seeAllLimit += PAGE_SIZE;
    renderSeeAllContent();
}

function renderSeeAllContent() {
    const body = document.getElementById('see-all-body');
    if (!body || !activeSeeAllShelf) return;

    const allItems = catalogData.filter(activeSeeAllShelf.filter);
    const items = allItems.slice(0, seeAllLimit);
    const state = getVaultState();
    const watchedSet = new Set((state.checkedMovies || []).map(t => t.toLowerCase()));
    const savedSet = new Set((state.watchlist || []).map(m => (m.title || "").toLowerCase()));

    let inner = '';
    if (activeSeeAllShelf.mode === 'ranked') {
        inner = `<div class="ranked-list">` + items.map((m, idx) => {
            const safeTitle = escapeAttr(m.title);
            const isSaved = savedSet.has(m.title.toLowerCase());
            const typeLabel = (m.is_movie && !Object.is(m.anime_type, "TV")) ? "Movie" : (m.is_movie ? "Series" : "Anime");
            return `
                <div class="ranked-row" data-title="${safeTitle}" onclick="showSimilarTo(this.dataset.title)">
                    <div class="ranked-poster-wrap">
                        <div class="poster-frame">
                            <img src="${escapeAttr(m.poster || '')}" alt="${safeTitle}" loading="lazy" decoding="async">
                            <span class="poster-badge-tl ${m.is_movie ? 'movie-badge' : ''}" style="background:${getItemAccentColor(m)}" data-poster="${escapeAttr(m.poster || '')}">${typeLabel}</span>
                        </div>
                        <span class="ranked-number">${idx + 1}</span>
                    </div>
                    <div class="ranked-info">
                        <div class="ranked-title">${escapeHtml(m.title)}</div>
                        <div class="ranked-meta">${escapeHtml(String(m.year || ''))} | ${typeLabel}</div>
                        <div class="ranked-desc">${escapeHtml(m.desc || '')}</div>
                        <button type="button" class="ranked-mylist-btn ${isSaved ? 'saved' : ''}" onclick="event.stopPropagation(); quickToggleSave('${safeTitle}', this)">${isSaved ? '✓ My List' : '+ My List'}</button>
                    </div>
                </div>
            `;
        }).join('') + `</div>`;
    } else {
        inner = `<div class="poster-grid-2col">` +
            items.map(m => renderPosterCard(m, watchedSet, "grid-poster-card")).join('') +
            `</div>`;
    }

    const remaining = allItems.length - items.length;
    const footer = remaining > 0
        ? `<div id="see-all-sentinel" class="infinite-sentinel"><div class="infinite-spinner"></div><span class="discover-count-note">Showing ${items.length} of ${allItems.length} titles</span></div>`
        : `<div class="discover-load-more-wrap"><span class="discover-count-note">Showing all ${allItems.length} titles</span></div>`;

    body.innerHTML = inner + footer;
    if (remaining > 0) observeInfiniteSentinel('see-all-sentinel', loadMoreSeeAll, body);
}

/* =========================================
   SEARCH + RECENT SEARCHES + RANDOMIZER + FILTER
========================================= */
function getRecentSearches() {
    try {
        return JSON.parse(localStorage.getItem(RECENT_SEARCH_KEY) || "[]");
    } catch (e) {
        return [];
    }
}

export function commitRecentSearch(val) {
    const q = (val || "").trim();
    if (q.length < 2) return;
    let list = getRecentSearches().filter(x => x.toLowerCase() !== q.toLowerCase());
    list.unshift(q);
    list = list.slice(0, 10);
    try { localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(list)); } catch (e) {}
    renderRecentSearches();
}

export function clearRecentSearches() {
    try { localStorage.removeItem(RECENT_SEARCH_KEY); } catch (e) {}
    renderRecentSearches();
}

export function useRecentSearch(q) {
    const input = document.getElementById('discoverSearch');
    if (input) input.value = q;
    handleDiscoverSearch(q);
}

export function clearSearchInput() {
    const input = document.getElementById('discoverSearch');
    if (input) input.value = "";
    handleDiscoverSearch("");
}

function renderRecentSearches() {
    const section = document.getElementById('recent-searches-section');
    const chips = document.getElementById('recent-searches-chips');
    if (!section || !chips) return;
    const list = getRecentSearches();
    if (list.length === 0) {
        section.style.display = 'none';
        return;
    }
    section.style.display = 'block';
    chips.innerHTML = list.map(q =>
        `<button class="recent-chip" onclick="useRecentSearch('${escapeAttr(q)}')">🔍 ${escapeHtml(q)}</button>`
    ).join('');
}

function renderTopSearches() {
    const listEl = document.getElementById('top-searches-list');
    if (!listEl) return;
    const picks = catalogData.slice(0, 12);
    listEl.innerHTML = picks.map(m => {
        const safeTitle = escapeAttr(m.title);
        return `
            <div class="top-search-row" data-title="${safeTitle}" onclick="showSimilarTo(this.dataset.title)">
                <div class="top-search-thumb">
                    <img src="${escapeAttr(m.poster || '')}" alt="${safeTitle}" loading="lazy" decoding="async">
                </div>
                <div class="top-search-info">
                    <div class="top-search-title">${escapeHtml(m.title)}</div>
                    <div class="top-search-sub">${escapeHtml(String(m.year || ''))} • ${(m.is_movie && !Object.is(m.anime_type, 'TV')) ? 'Movie' : (m.is_movie ? 'Series' : 'Anime')}</div>
                </div>
                <span class="top-search-go">▶</span>
            </div>
        `;
    }).join('');
}

function hasActiveFilters() {
    return filterFormat !== "all" || filterSort !== "default" || filterGenres.size > 0;
}

function getFilteredSearchItems() {
    let items = [...catalogData];

    if (filterFormat === "movies") items = items.filter(m => m.is_movie === true);
    else if (filterFormat === "anime") items = items.filter(m => m.is_movie === false);

    if (filterGenres.size > 0) {
        items = items.filter(m => {
            const cats = m.categories || [];
            return Array.from(filterGenres).some(g => cats.includes(g));
        });
        if (filterGenres.size > 1) { const _fg = Array.from(filterGenres); items.sort((a,b) => _fg.filter(g => (b.categories||[]).includes(g)).length - _fg.filter(g => (a.categories||[]).includes(g)).length); }
    }

    if (searchQuery.trim()) {
        const _rq=searchQuery.trim().toLowerCase(); const _al={comedey:'comedy',comady:'comedy',funny:'comedy',horor:'horror',scary:'horror',spooky:'horror',romantic:'romance',romanc:'romance',romcom:'romance',scifi:'sci-fi','sci fi':'sci-fi',fantacy:'fantasy',fanatsy:'fantasy',triller:'thriller',thiller:'thriller',psycho:'psychological',psych:'psychological',film:'movie',cinema:'movie',anim:'anime'}; const _stop=new Set(['and','with','the','for','best','top','good','show','shows','series']); const _norm=w=>{ let t=_al[w]||w; if(t.length>4&&t.endsWith('ies')) t=t.slice(0,-3)+'y'; else if(t.length>4&&t.endsWith('es')&&!t.endsWith('imes')&&!t.endsWith('vies')) t=t.slice(0,-2); else if(t.length>3&&t.endsWith('s')&&!t.endsWith('ss')) t=t.slice(0,-1); return _al[t]||t; }; const _rawToks=_rq.split(/[\s,+&]+/).filter(t=>t&&!_stop.has(t)).map(_norm); const _wantAnime=_rawToks.includes('anime'); const _wantMovie=_rawToks.includes('movie'); const _toks=_rawToks.filter(t=>!Object.is(t,'anime')&&!Object.is(t,'movie')); const q=_norm(_rq); if(_wantAnime&&!_wantMovie) items=items.filter(m=>Object.is(m.is_movie,false)); else if(_wantMovie&&!_wantAnime) items=items.filter(m=>Object.is(m.is_movie,true)); const exactMatch=catalogData.find(m=>m.title.toLowerCase().includes(q)); const _hayOf=m=>(m.title+' '+(m.is_movie?'movie film':'anime')+' '+(m.desc||'')+' '+(m.tags||[]).join(' ')+' '+(m.categories||[]).join(' ')).toLowerCase(); const directMatches=_toks.length===0 ? items : items.filter(m=>{ const hay=_hayOf(m); return _toks.length>1 ? _toks.some(t=>hay.includes(t)) : hay.includes(_toks[0]); }); if(_toks.length>1){ const _sc=m=>{ const h=_hayOf(m); return _toks.filter(t=>h.includes(t)).length; }; directMatches.sort((a,b)=>_sc(b)-_sc(a)); }
        if (exactMatch && directMatches.length <= 3 && !hasActiveFilters()) {
            const related = items
                .map(item => ({ item, score: scoreSimilarity(exactMatch, item) }))
                .filter(x => x.score >= 3 && !directMatches.some(d => d.title === x.item.title))
                .sort((a, b) => b.score - a.score)
                .slice(0, 6)
                .map(x => x.item);
            items = [...directMatches, ...related];
        } else {
            items = directMatches;
        }
    }

    if (filterSort === "newest") {
        items.sort((a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0));
    } else if (filterSort === "oldest") {
        items.sort((a, b) => (parseInt(a.year) || 9999) - (parseInt(b.year) || 9999));
    } else if (filterSort === "az") {
        items.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    }

    return items;
}

export function renderDiscoverGrid() {
    const defaultWrap = document.getElementById('search-default-content');
    const resultsWrap = document.getElementById('search-results-wrap');
    const grid = document.getElementById('discover-grid');
    const loadMoreWrap = document.getElementById('discover-load-more-wrap');
    const filterDot = document.getElementById('filterActiveDot');
    const clearBtn = document.getElementById('searchClearBtn');
    const summaryEl = document.getElementById('active-filter-summary');

    if (clearBtn) clearBtn.style.display = searchQuery.trim() ? 'block' : 'none';
    if (filterDot) filterDot.style.display = hasActiveFilters() ? 'block' : 'none';

    const showResults = Boolean(searchQuery.trim()) || hasActiveFilters();
    if (!showResults) {
        if (defaultWrap) defaultWrap.style.display = 'block';
        if (resultsWrap) resultsWrap.style.display = 'none';
        renderRecentSearches();
        renderTopSearches(); var _sc = document.getElementById('search-scroll'); if (_sc) _sc.scrollTop = 0;
        return;
    }

    if (defaultWrap) defaultWrap.style.display = 'none';
    if (resultsWrap) resultsWrap.style.display = 'block';
    if (!grid) return;

    if (summaryEl) { const pills=[]; if(!Object.is(filterFormat,'all')) pills.push({label:Object.is(filterFormat,'movies')?'Movies':'Anime',type:'format',val:''}); if(!Object.is(filterSort,'default')) pills.push({label:'Sort: '+filterSort,type:'sort',val:''}); filterGenres.forEach(g=>pills.push({label:g,type:'genre',val:g})); summaryEl.innerHTML=pills.map(p=>'<span class="active-filter-tag" data-ftype="'+p.type+'" data-fval="'+escapeAttr(p.val)+'" onclick="removeActiveFilter(this.dataset.ftype,this.dataset.fval)" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;">'+escapeHtml(p.label)+' <span style="font-weight:700;opacity:0.85;">&times;</span></span>').join(''); }

    const allItems = getFilteredSearchItems();
    const state = getVaultState();
    const watchedSet = new Set((state.checkedMovies || []).map(t => t.toLowerCase()));

    if (allItems.length === 0) {
        const safeQ = escapeAttr(searchQuery.trim() || Array.from(filterGenres).join(', '));
        grid.innerHTML = `
            <div class="discover-empty">
                <p>No local matches for <b>"${escapeHtml(searchQuery.trim() || 'your filters')}"</b>.</p>
                <button class="action-btn" onclick="askAIFromDiscover('Recommend hidden gems like ${safeQ}')">
                    ✨ Ask ChilliPick AI Instead
                </button>
            </div>
        `;
        if (loadMoreWrap) loadMoreWrap.innerHTML = '';
        return;
    }

    _lastBrowseList = allItems; const items = allItems.slice(0, visibleLimit);
    grid.innerHTML = items.map(m => renderPosterCard(m, watchedSet, "grid-poster-card")).join('');

    if (loadMoreWrap) {
        if (items.length < allItems.length) {
            loadMoreWrap.innerHTML = `
                <div id="discover-sentinel" class="infinite-sentinel">
                    <div class="infinite-spinner"></div>
                    <span class="discover-count-note">Showing ${items.length} of ${allItems.length} titles</span>
                </div>
            `;
            observeInfiniteSentinel('discover-sentinel', loadMoreDiscover, null);
        } else {
            loadMoreWrap.innerHTML = `<span class="discover-count-note">Showing all ${allItems.length} titles</span>`;
        }
    }
}

const infiniteObservers = {};
function observeInfiniteSentinel(id, callback, rootEl) {
    if (infiniteObservers[id]) {
        infiniteObservers[id].disconnect();
        delete infiniteObservers[id];
    }
    const target = document.getElementById(id);
    if (!target || typeof IntersectionObserver === 'undefined') return;
    let triggered = false;
    const obs = new IntersectionObserver((entries) => {
        if (triggered) return;
        if (entries.some(e => e.isIntersecting)) {
            triggered = true;
            obs.disconnect();
            setTimeout(() => callback(), 180);
        }
    }, { root: rootEl || null, rootMargin: '220px' });
    obs.observe(target);
    infiniteObservers[id] = obs;
}

export function loadMoreDiscover() {
    visibleLimit += PAGE_SIZE;
    renderDiscoverGrid();
}

export function handleDiscoverSearch(val) {
    searchQuery = val || ""; try { renderSearchSuggest(searchQuery); } catch (e) {}
    visibleLimit = PAGE_SIZE;
    renderDiscoverGrid();
}

export function pickRandomTitle() {
    if (catalogData.length === 0) return;
    const pool = getFilteredSearchItems();
    const list = pool.length > 0 ? pool : catalogData;
    const randomItem = list[Math.floor(Math.random() * list.length)];
    if (randomItem) showSimilarTo(randomItem.title);
}

/* =========================================
   SORT & FILTER MODAL
========================================= */
export function openFilterModal() {
    draftFormat = filterFormat;
    draftSort = filterSort;
    draftGenres = new Set(filterGenres);
    const modal = document.getElementById('filter-modal');
    if (modal) modal.style.display = 'flex';
    renderFilterModalBody();
}

export function closeFilterModal() {
    const modal = document.getElementById('filter-modal');
    if (modal) modal.style.display = 'none';
}

function renderFilterModalBody() {
    const body = document.getElementById('filter-modal-body');
    if (!body) return;

    const formats = [
        { id: "all", label: "All" },
        { id: "movies", label: "Movies" },
        { id: "anime", label: "Anime" }
    ];
    const sorts = [
        { id: "default", label: "Default" },
        { id: "newest", label: "Newest" },
        { id: "oldest", label: "Oldest" },
        { id: "az", label: "A–Z" }
    ];

    body.innerHTML = `
        <div>
            <div class="filter-group-title">Type</div>
            <div class="filter-pill-grid">
                ${formats.map(f => `<button class="filter-pill ${draftFormat === f.id ? 'active' : ''}" onclick="toggleFilterFormat('${f.id}')">${f.label}</button>`).join('')}
            </div>
        </div>
        <div>
            <div class="filter-group-title">Sort</div>
            <div class="filter-pill-grid">
                ${sorts.map(s => `<button class="filter-pill ${draftSort === s.id ? 'active' : ''}" onclick="toggleFilterSort('${s.id}')">${s.label}</button>`).join('')}
            </div>
        </div>
        <div>
            <div class="filter-group-title">Genres &amp; Vibes</div>
            <div class="filter-pill-grid">
                ${ALL_GENRES.map(g => `<button class="filter-pill ${draftGenres.has(g) ? 'active' : ''}" onclick="toggleFilterGenre('${escapeAttr(g)}')">${escapeHtml(g)}</button>`).join('')}
            </div>
        </div>
    `;
}

export function toggleFilterFormat(fmt) {
    draftFormat = fmt;
    renderFilterModalBody();
}

export function toggleFilterSort(sort) {
    draftSort = sort;
    renderFilterModalBody();
}

export function toggleFilterGenre(genre) {
    if (draftGenres.has(genre)) draftGenres.delete(genre);
    else draftGenres.add(genre);
    renderFilterModalBody();
}

export function resetFilters() {
    draftFormat = "all";
    draftSort = "default";
    draftGenres.clear();
    renderFilterModalBody();
}

export function applyFilters() {
    filterFormat = draftFormat;
    filterSort = draftSort;
    filterGenres = new Set(draftGenres);
    visibleLimit = PAGE_SIZE;
    _saveFilters();
    closeFilterModal();
    renderDiscoverGrid();
}

/* =========================================
   HERO DETAIL SPOTLIGHT OVERLAY
========================================= */
export function showSimilarTo(title, itemOverride) {
    const _clicked = itemOverride || catalogData.find(m => m && m.title && m.title.toLowerCase() === String(title || '').toLowerCase());
    if (_clicked) { recordPsychInteraction(_clicked, 1.5); applyPsychTheme(computePsychProfile(catalogData)); applyPosterTheme(_clicked); heroItems = []; renderHeroCarousel(); renderHomeShelves(); }
    const seed = itemOverride || catalogData.find(m => m.title.toLowerCase() === (title || "").toLowerCase());
    if (!seed) return;
    activeDetailSeed = seed;
    renderDetailOverlay(seed);
}

export function clearDiscoverSimilar() {
    const detailEl = document.getElementById('discover-detail');
    if (detailEl) {
        detailEl.style.display = 'none';
        detailEl.innerHTML = '';
    }
    activeDetailSeed = null;
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); window.focus(); } catch (_) {}
}

function renderDetailOverlay(seed) {
    const detailEl = document.getElementById('discover-detail');
    if (!detailEl) return;

    const state = getVaultState();
    const watchedSet = new Set((state.checkedMovies || []).map(t => t.toLowerCase()));
    const savedSet = new Set((state.watchlist || []).map(m => (m.title || "").toLowerCase()));
    const existingNote = (state.movieNotes && state.movieNotes[seed.title]) || "";

    const isWatched = watchedSet.has(seed.title.toLowerCase());
    const isSaved = savedSet.has(seed.title.toLowerCase());
    const typeLabel = (seed.is_movie && !Object.is(seed.anime_type, "TV")) ? "Movie" : (seed.is_movie ? "Series" : "Anime");
    const safeTitle = escapeAttr(seed.title);
    const trailerUrl = getTrailerUrl(seed);
    const tagsHtml = (seed.categories || []).map(c => `<span class="detail-tag">${escapeHtml(c)}</span>`).join('');
    const similarList = getSimilarItems(seed);

    detailEl.innerHTML = `
        <div class="detail-float-bar">
            <button class="icon-btn" onclick="clearDiscoverSimilar()" aria-label="Back">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
            </button>
            <button class="icon-btn" onclick="clearDiscoverSimilar()" aria-label="Close">✕</button>
        </div>

        <div class="detail-hero-banner">
            <div class="detail-hero-blur" style="background-image:url('${escapeAttr(seed.poster || '')}')"></div>
            <div class="detail-hero-fade"></div>
            <div class="detail-hero-inner movie-card-label" style="background:transparent;border:none;flex-direction:column;padding:0;margin:0;"
                 data-title="${safeTitle}"
                 data-year="${escapeAttr(String(seed.year || ''))}"
                 data-desc="${escapeAttr(seed.desc || '')}"
                 data-poster="${escapeAttr(seed.poster || '')}"
                 data-ismovie="${seed.is_movie ? 'true' : 'false'}">
                <div class="detail-poster-card">
                    <img src="${escapeAttr(seed.poster || '')}" alt="${safeTitle}">
                </div>
                <h2 class="detail-hero-title">${escapeHtml(seed.title)}</h2>
                <div class="detail-tags">
                    <span class="detail-tag">${typeLabel} • ${escapeHtml(String(seed.year || ''))}</span>
                    ${tagsHtml}
                </div>
                <div class="ratings-compare-bar">
                    <div class="rating-pill imdb-pill">
                        <span class="rating-badge-label">IMDb</span>
                        <span class="rating-badge-val">★ ${seed.rating ? escapeHtml((Number(seed.rating) > 10 ? (Number(seed.rating) / 10) : Number(seed.rating)).toFixed(1)) : '—'}</span>
                    </div>
                    <div class="rating-pill fan-pill">
                        <span class="rating-badge-label">Fans</span>
                        <span class="rating-badge-val" id="global-fan-score">…</span>
                        <span class="rating-badge-sub" id="global-fan-count"></span>
                    </div>
                </div>
                <div class="detail-action-row">
                    <button type="button" id="detailTrailerBtn" class="hero-btn-primary">▶ Trailer</button>
                    <button type="button" class="hero-btn-secondary btn-save ${isSaved ? 'saved active' : ''}" onclick="toggleSaveCard(this)">${isSaved ? '✓ My List' : '+ My List'}</button>
                    <button type="button" class="hero-btn-secondary btn-watched ${isWatched ? 'saved active' : ''}" onclick="toggleWatchedCard(this)">${isWatched ? '✓ Watched' : '✓ Seen'}</button>
                </div>
            </div>
        </div>

        <div class="detail-body-wrap">
            <div class="guide-card">
                <div class="guide-head">
                    <span class="guide-title">🧭 Watch Order & Start Guide</span>
                    <span class="guide-badge" id="watchOrderBadge">Checking...</span>
                </div>
                <div id="watchOrderBody" class="guide-body">
                    <span class="guide-loading">Mapping where to start & watch order...</span>
                </div>
            </div>

            <div class="story-card">
                <div class="story-card-head">
                    <span class="story-card-title">📖 Story</span>
                    <button type="button" class="story-ai-link" onclick="window._askTitleAI('${safeTitle}', 'Give me a gripping 3-sentence spoiler-free story summary of ${safeTitle}.')">✨ Full Story</button>
                </div>
                <p class="story-card-text">${escapeHtml(seed.desc && seed.desc.trim() ? seed.desc : 'No synopsis cached yet — tap Full Story above for an instant AI breakdown.')}</p>
            </div>

            <div class="wtw-card">
                <div class="wtw-head">
                    <span class="wtw-title">📺 Where to Watch</span>
                    <span class="wtw-region" id="whereToWatchRegion">Checking...</span>
                </div>
                <div id="whereToWatchBody" class="wtw-body">
                    <span class="wtw-loading">Finding legal streaming platforms...</span>
                </div>
            </div>

            <div class="fan-rate-card">
                <div class="fan-rate-head">
                    <span class="fan-rate-title">🔥 Rate for Everyone</span>
                    <span class="fan-rate-status" id="fan-rate-status">${getUserVoteForTitle(seed.title) ? 'Your vote is live globally' : 'Tap to vote globally'}</span>
                </div>
                <div class="fan-pills-row">
                    ${FAN_REACTIONS.map(r => `
                        <button type="button" class="fan-pill-btn ${getUserVoteForTitle(seed.title) === r.score ? 'active' : ''}" data-score="${r.score}" onclick="window._submitFanRating('${safeTitle}', ${r.score})">
                            <span class="fan-pill-emoji">${r.emoji}</span>
                            <span class="fan-pill-label">${r.label}</span>
                            <span class="fan-pill-cnt" id="fan-cnt-${r.key}" style="display:none;"></span>
                        </button>
                    `).join('')}
                </div>
            </div>

            <div class="title-ai-box">
                <div class="title-ai-head">
                    <span class="title-ai-title">✨ Ask AI about <b>${escapeHtml(seed.title)}</b></span>
                    <span class="experience-badge">Interactive • Trains Taste</span>
                </div>
                <div class="title-ai-chips">
                    <button type="button" class="title-ai-chip" onclick="window._askTitleAI('${safeTitle}', 'Is ${safeTitle} worth watching? Give me an honest spoiler-free take.')">Worth watching?</button>
                    <button type="button" class="title-ai-chip" onclick="window._askTitleAI('${safeTitle}', 'What is the vibe and emotional tone of ${safeTitle}?')">Vibe & Mood</button>
                    <button type="button" class="title-ai-chip" onclick="window._askTitleAI('${safeTitle}', 'Explain the story and ending of ${safeTitle}.')">Ending explained</button>
                </div>
                <div id="titleAiFeed" class="title-ai-feed" style="display:none;"></div>
                <div class="title-ai-input-row">
                    <input id="titleAiInput" class="title-ai-input" type="text" placeholder="Ask anything or share how it made you feel..." onkeydown="if(event.key==='Enter'){window._askTitleAI('${safeTitle}');}">
                    <button id="titleAiSendBtn" type="button" class="action-btn" onclick="window._askTitleAI('${safeTitle}')">Ask</button>
                </div>
            </div>

            <div class="similar-section-header">
                <span>More Like This</span>
                <button class="ask-more-ai-btn" onclick="clearDiscoverSimilar(); askAIFromDiscover('More hidden gems like ${safeTitle}')">✨ Ask AI</button>
            </div>

            <div class="similar-shelf">
                ${similarList.map(m => renderPosterCard(m, watchedSet, "shelf-card")).join('')}
            </div>
        </div>
    `;

    detailEl.style.display = 'block';
    detailEl.style.touchAction = 'pan-y';
    detailEl.style.overscrollBehaviorX = 'none';
    detailEl.scrollTop = 0;
    try { if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur(); detailEl.tabIndex = -1; detailEl.style.outline = 'none'; detailEl.focus({ preventScroll: true }); window.focus(); } catch (_) {}
    loadGlobalFanRating(seed.title);
    loadTitleMedia(seed);
    loadWatchOrderGuide(seed, catalogData, showSimilarTo);
    if (!_franchiseNav.some(function(x){ return x === seed; })) _franchiseNav = [];
    getFranchiseItems(seed, catalogData).then(function(list){ if (activeDetailSeed === seed && list && list.length > 1) _franchiseNav = list; }).catch(function(){});
}

export async function initDiscover() {
    await loadCatalog();
    renderHeroCarousel();
    renderHomeShelves();
    renderDiscoverGrid();

    const homeScroll = document.getElementById('home-scroll');
    const homeTopbar = document.getElementById('home-topbar');
    if (homeScroll && homeTopbar) {
        homeScroll.addEventListener('scroll', () => {
            homeTopbar.classList.toggle('scrolled', homeScroll.scrollTop > 40);
        }, { passive: true });
    }
}

// Global handlers for Title Social branch (Fan Ratings + Inline Ask AI)
window._submitFanRating = (title, score) => {
    const item = catalogData.find(m => m && m.title && m.title.toLowerCase() === String(title || '').toLowerCase());
    submitFanRating(title, score, item, catalogData);
};
window._askTitleAI = (title, presetPrompt) => {
    const item = catalogData.find(m => m && m.title && m.title.toLowerCase() === String(title || '').toLowerCase());
    askInlineTitleAI(title, item ? item.year : '', item ? item.is_movie : false, presetPrompt, item, catalogData);
};

export function removeActiveFilter(type,val){ if(Object.is(type,'format')) filterFormat='all'; else if(Object.is(type,'sort')) filterSort='default'; else if(Object.is(type,'genre')) filterGenres.delete(val); _saveFilters(); visibleLimit=PAGE_SIZE; renderDiscoverGrid(); }
if(!Object.is(typeof window,'undefined')){ window.removeActiveFilter=removeActiveFilter; }
(function _initDetailSwipe() {
    if (typeof document === 'undefined') return;
    let sx = 0, sy = 0, tmx = 0, tmy = 0, ignore = true;
    const sameItem = (a, b) => a === b || !!(a && b && a.title === b.title && String(a.year) === String(b.year));
    const idxIn = (list, it) => {
        if (!list || !it) return -1;
        const i = list.indexOf(it);
        return i >= 0 ? i : list.findIndex(m => sameItem(m, it));
    };
    const getNavList = () => {
        const cur = activeDetailSeed;
        if (!cur) return [];
        if (_lastBrowseList && _lastBrowseList.length > 1 && idxIn(_lastBrowseList, cur) >= 0) return _lastBrowseList;
       
        return Array.isArray(catalogData) ? catalogData : [];
    };
    const navDetail = (dir) => {
        const d = document.getElementById('discover-detail');
        if (!d || d.style.display === 'none' || !activeDetailSeed) return false;
        const list = getNavList();
        if (!list || list.length < 2) return false;
        const i = idxIn(list, activeDetailSeed);
        if (i < 0) return false;
        const next = list[(i + dir + list.length) % list.length];
        if (next && next.title && next !== activeDetailSeed) {
            showSimilarTo(next.title, next);
            return true;
        }
        return false;
    };
    const navHomeHero = (dir) => {
        const hv = document.getElementById('home-view');
        if (!hv || !hv.classList.contains('active')) return false;
        const overlays = document.querySelectorAll('.full-overlay');
        for (let i = 0; i < overlays.length; i++) {
            if (getComputedStyle(overlays[i]).display !== 'none') return false;
        }
        if (!Array.isArray(heroItems) || heroItems.length < 2) { try { renderHeroCarousel(); } catch (_) {} }
        if (!Array.isArray(heroItems) || heroItems.length < 2) return false;
        const nxt = (heroIndex + dir + heroItems.length) % heroItems.length;
        goToHeroSlide(nxt);
        startHeroAutoRotate();
        return true;
    };
    const isHorizScroll = (el, root) => {
        if (el && el.closest && el.closest('.similar-shelf,.shelf-track,.fc-stage,.detail-poster-card.has-deck,.tg-stage,.tg-carousel,[data-no-page-swipe]')) return true;
        let cur = el;
        while (cur && cur !== root && cur !== document.body) {
            if (cur.scrollWidth > cur.clientWidth + 4) {
                const ox = getComputedStyle(cur).overflowX;
                if (ox === 'auto' || ox === 'scroll') return true;
            }
            cur = cur.parentElement;
        }
        return false;
    };
    const isTypingInVisibleField = (el) => {
        if (!el) return false;
        const field = el.closest ? el.closest('input,textarea,select,[contenteditable="true"]') : null;
        if (!field) return false;
        if (field.offsetParent === null || getComputedStyle(field).visibility === 'hidden') return false;
        return true;
    };

    // Phone touch swipe (kept intact)
    document.addEventListener('touchstart', e => {
        const d = document.getElementById('discover-detail');
        if (!d || d.style.display === 'none' || !d.contains(e.target) || e.touches.length !== 1 || isHorizScroll(e.target, d)) {
            ignore = true;
            return;
        }
        ignore = false;
        sx = tmx = e.touches[0].clientX;
        sy = tmy = e.touches[0].clientY;
    }, { passive: true });
    document.addEventListener('touchmove', e => {
        if (ignore || !e.touches.length) return;
        tmx = e.touches[0].clientX;
        tmy = e.touches[0].clientY;
    }, { passive: true });
    const finishSwipe = (x, y) => {
        if (ignore) return;
        ignore = true;
        const dx = x - sx, dy = y - sy;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        navDetail(dx < 0 ? 1 : -1);
    };
    document.addEventListener('touchend', e => {
        const t = e.changedTouches && e.changedTouches[0];
        finishSwipe(t ? t.clientX : tmx, t ? t.clientY : tmy);
    }, { passive: true });
    document.addEventListener('touchcancel', () => finishSwipe(tmx, tmy), { passive: true });

    // Always-on PC keyboard arrows (capture phase). Never lets the browser scroll shelves natively.
    window.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (isTypingInVisibleField(document.activeElement) || isTypingInVisibleField(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const d = document.getElementById('discover-detail');
        const detailOpen = !!(d && d.style.display !== 'none' && activeDetailSeed);

        if (detailOpen) { navDetail(dir); return; }
        navHomeHero(dir);
    }, true);

    // Scrollable shelves must never hold keyboard focus (Chrome makes scrollers focusable)
    document.addEventListener('focusin', e => {
        const t = e.target;
        if (t && t.closest && t.closest('.shelf-track,.similar-shelf,.hero-carousel,#home-scroll') && !isTypingInVisibleField(t)) {
            try { t.blur(); window.focus(); } catch (_) {}
        }
    }, true);

    // Keyboard ready immediately on load: clear any stray focus, no click needed
    const ensureReadyFocus = () => {
        try {
            const ae = document.activeElement;

            if (ae && ae !== document.body && !isTypingInVisibleField(ae) && ae.blur) ae.blur();
            window.focus();
        } catch (_) {}
    };
    if (document.readyState === 'complete') ensureReadyFocus();
    else window.addEventListener('load', ensureReadyFocus, { once: true });
    setTimeout(ensureReadyFocus, 350);
    setTimeout(ensureReadyFocus, 1500);

    // Remove any leftover big detail buttons if present
    ['dt-prev-btn', 'dt-next-btn'].forEach(id => {
        const old = document.getElementById(id);
        if (old && old.parentNode) old.parentNode.removeChild(old);
    });

    // Keep PC mouse < > buttons on small horizontal shelves only (blur on click so keyboard stays free)
    const ensureShelfBtns = () => {
        if (window.innerWidth <= 768) return;
        document.querySelectorAll('.similar-shelf,.shelf-track').forEach(sh => {
            if (sh.dataset.pcArrows) return;
            sh.dataset.pcArrows = '1';
            const wrap = document.createElement('div');
            wrap.style.cssText = 'position:relative;';
            sh.parentNode.insertBefore(wrap, sh);
            wrap.appendChild(sh);
            const mk = (txt, side, dir) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.tabIndex = -1;
                b.textContent = txt;
                b.style.cssText = 'position:absolute;top:50%;transform:translateY(-50%);z-index:25;width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,0.25);background:rgba(15,23,42,0.88);color:#fff;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;' + side + ':6px;';
                b.addEventListener('click', ev => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    b.blur();
                    sh.scrollBy({ left: dir * 420, behavior: 'smooth' });
                });
                wrap.appendChild(b);
            };
            mk('<', 'left', -1);
            mk('>', 'right', 1);
        });
    };
    setInterval(() => {
        if (window.innerWidth > 768) ensureShelfBtns();
    }, 350);
})();

(function(){document.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;if(t.closest('#discover-detail'))return;if(t.closest('#discover-grid'))return;var cont=t.closest('.shelf-track, #top-searches-list, #see-all-body, #hero-carousel, .watchlist-drawer-list');if(!cont)return;if(cont.closest('.similar-shelf'))return;if(cont.id==='hero-carousel'){if(Array.isArray(heroItems)&&heroItems.length>1)_lastBrowseList=heroItems;return;}var els=cont.querySelectorAll('[data-title]');var out=[];for(var i=0;i<els.length;i++){var tt=(els[i].dataset.title||'').toLowerCase();for(var j=0;j<catalogData.length;j++){if(catalogData[j].title&&catalogData[j].title.toLowerCase()===tt){out.push(catalogData[j]);break;}}}if(out.length>1)_lastBrowseList=out;},true);})();

/* ===== Search suggestions + autocorrect ===== */
var _sugActive = -1;
var _sugItems = [];
var _sugAll = [];
var _sugDym = '';
var _sugIndex = null;
var _sugIndexKey = '';
function _normSug(s) { var t = String(s || '').normalize('NFD'), out = '', prevSp = true; for (var i = 0; i < t.length; i++) { var ch = t.charAt(i), c = t.charCodeAt(i), ok = false; if (c >= 768 && c <= 879) continue; if (ch >= 'a' && ch <= 'z') ok = true; if (ch >= 'A' && ch <= 'Z') { ch = ch.toLowerCase(); ok = true; } if (ch >= '0' && ch <= '9') ok = true; if (ok) { out += ch; prevSp = false; } else if (!prevSp) { out += ' '; prevSp = true; } } return out.trim(); }
function _lev(a, b) { var m = a.length, n = b.length; if (!m) return n; if (!n) return m; var prev = [], cur = [], i, j; for (j = 0; j <= n; j++) prev[j] = j; for (i = 1; i <= m; i++) { cur[0] = i; for (j = 1; j <= n; j++) { var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1; var v1 = prev[j] + 1, v2 = cur[j - 1] + 1, v3 = prev[j - 1] + cost; cur[j] = v1 < v2 ? (v1 < v3 ? v1 : v3) : (v2 < v3 ? v2 : v3); } var tmp = prev; prev = cur; cur = tmp; } return prev[n]; }
function _sugFilterKey() { return filterFormat + '|' + filterSort + '|' + Array.from(filterGenres).join(','); }
function _ensureSugIndex() { var fk = _sugFilterKey(); if (_sugIndex && _sugIndexKey === fk) return _sugIndex; _sugIndex = []; _sugIndexKey = fk; var items = catalogData; if (filterFormat === 'movies') items = items.filter(function(m) { return m.is_movie === true; }); else if (filterFormat === 'anime') items = items.filter(function(m) { return m.is_movie === false; }); if (filterGenres.size > 0) { var fg = Array.from(filterGenres); items = items.filter(function(m) { var cats = m.categories || []; return fg.some(function(g) { return cats.includes(g); }); }); } for (var i = 0; i < items.length; i++) { var m = items[i]; if (!m || !m.title) continue; _sugIndex.push({ m: m, n: _normSug(m.title) }); } return _sugIndex; }
function _findSug(qRaw) {
var q = _normSug(qRaw);
var res = { dym: '', items: [] };
if (!q) return res;
var idx = _ensureSugIndex();
var starts = [], words = [], fuzzy = [];
for (var i = 0; i < idx.length; i++) {
var e = idx[i], n = e.n;
if (n.indexOf(q) === 0) { starts.push(e); continue; }
if (n.indexOf(q) >= 0) { words.push(e); continue; }
var toks = n.split(' ');
var hit = false;
for (var t = 0; t < toks.length; t++) { if (toks[t].indexOf(q) === 0) { hit = true; break; } }
if (hit) { words.push(e); continue; }
if (q.length >= 3 && q.indexOf(' ') < 0 && fuzzy.length < 80) {
for (var t2 = 0; t2 < toks.length; t2++) {
var tok = toks[t2];
if (Math.abs(tok.length - q.length) <= 2 && tok.charAt(0) === q.charAt(0)) {
var d = _lev(q, tok);
if (d <= 2) { fuzzy.push({ e: e, d: d }); break; }
}
}
}
}
var out = [];
starts.sort(function(a, b) { return a.n.length - b.n.length; });
for (var s1 = 0; s1 < starts.length && out.length < 8; s1++) out.push(starts[s1]);
for (var w1 = 0; w1 < words.length && out.length < 8; w1++) out.push(words[w1]);
fuzzy.sort(function(a, b) { return a.d - b.d; });
for (var f = 0; f < fuzzy.length && out.length < 8; f++) {
var fe = fuzzy[f].e;
var dup = false;
for (var k = 0; k < out.length; k++) if (out[k] === fe) { dup = true; break; }
if (!dup) out.push(fe);
}
res.items = out;
if (!starts.length && !words.length && fuzzy.length) res.dym = fuzzy[0].e.m.title;
return res;
}
function renderSearchSuggest(qRaw) {
var panel = document.getElementById('searchSuggest');
if (!panel) return;
_sugActive = -1;
_sugItems = [];
_sugAll = [];
_sugDym = '';
var q = String(qRaw || '').trim();
panel.textContent = '';
if (!q) { panel.style.display = 'none'; return; }
var res = _findSug(q);
_sugItems = res.items;
_sugDym = res.dym || '';
if (_sugDym) _sugAll.push({ dym: _sugDym });
for (var i = 0; i < _sugItems.length; i++) _sugAll.push(_sugItems[i]);
if (!_sugAll.length) { panel.style.display = 'none'; return; }
if (_sugDym) {
var dEl = document.createElement('div');
dEl.className = 'suggest-dym';
var lbl = document.createElement('span');
lbl.textContent = 'Did you mean ';
var b = document.createElement('b');
b.textContent = _sugDym;
var qm = document.createElement('span');
qm.textContent = '?';
dEl.appendChild(lbl); dEl.appendChild(b); dEl.appendChild(qm);
dEl.onclick = function() { window._pickSearchSuggestion(_sugDym); };
panel.appendChild(dEl);
}
_sugItems.forEach(function(it) {
var row = document.createElement('div');
row.className = 'suggest-row';
var th = document.createElement('div');
th.className = 'suggest-thumb';
var im = document.createElement('img');
im.src = it.m.poster || '';
im.loading = 'lazy';
im.alt = '';
th.appendChild(im);
var inf = document.createElement('div');
inf.className = 'suggest-info';
var tt = document.createElement('div');
tt.className = 'suggest-title';
tt.textContent = it.m.title;
var ss = document.createElement('div');
ss.className = 'suggest-sub';
ss.textContent = String(it.m.year || '') + ' - ' + (it.m.is_movie ? 'MOVIE' : 'ANIME');
inf.appendChild(tt); inf.appendChild(ss);
row.appendChild(th); row.appendChild(inf);
row.onmousedown = function(ev) { ev.preventDefault(); }; row.onclick = function() { window._pickSearchSuggestion(it.m.title); };
panel.appendChild(row);
});
panel.style.display = 'block';
}
window._pickSearchSuggestion = function(title) {
var inp = document.getElementById('discoverSearch');
if (inp) inp.value = title;
var panel = document.getElementById('searchSuggest');
if (panel) panel.style.display = 'none';
try { commitRecentSearch(title); } catch (e) {} try { handleDiscoverSearch(title); } catch (e) {} try { var _ps = document.getElementById('searchSuggest'); if (_ps) _ps.style.display = 'none'; } catch (e) {}
try { showSimilarTo(title); } catch (e) {}
};
function _paintSugActive() {
var panel = document.getElementById('searchSuggest');
if (!panel) return;
var rows = panel.children;
for (var i = 0; i < rows.length; i++) rows[i].classList.remove('active');
if (_sugActive >= 0 && rows[_sugActive]) rows[_sugActive].classList.add('active');
}
window._searchSuggestKey = function(e) {
var panel = document.getElementById('searchSuggest');
var open = !!(panel && panel.style.display !== 'none');
if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
if (!open || !_sugAll.length) return;
e.preventDefault();
if (e.key === 'ArrowDown') _sugActive = (_sugActive + 1) % _sugAll.length;
else _sugActive = (_sugActive - 1 + _sugAll.length) % _sugAll.length;
_paintSugActive();
return;
}
if (e.key === 'Escape') { if (panel) panel.style.display = 'none'; return; }
if (e.key === 'Enter') {
if (open && _sugActive >= 0 && _sugAll[_sugActive]) {
e.preventDefault();
var it = _sugAll[_sugActive];
window._pickSearchSuggestion(it.dym ? it.dym : it.m.title);
return;
}
if (open && _sugDym && !_sugItems.length) {
e.preventDefault();
window._pickSearchSuggestion(_sugDym);
return;
}
var inp = document.getElementById('discoverSearch');
if (inp) { try { commitRecentSearch(inp.value); } catch (er) {} }
if (panel) panel.style.display = 'none';
}
};
(function() {
var inp = document.getElementById('discoverSearch');
if (!inp) return;
inp.addEventListener('blur', function() { setTimeout(function() { var p2 = document.getElementById('searchSuggest'); if (p2) p2.style.display = 'none'; }, 220); });
inp.addEventListener('focus', function() { if (inp.value.trim()) { try { renderSearchSuggest(inp.value); } catch (e) {} } });
})();
