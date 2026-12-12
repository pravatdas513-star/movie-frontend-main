// Branch: Universal Direct Trailer + Strict Static Legal Where-to-Watch (Cached in Firebase)
import { CONFIG } from '../config.js';

const MEDIA_API_BASE = CONFIG.BACKEND_URL.replace(/\/api\/chat\/?$/, '/api/media');
const CACHE_VERSION = 2;

function slugifyTitle(title) {
    return String(title || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 90) || 'untitled';
}

function getFirestoreDb() {
    try {
        if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && firebase.firestore) {
            return firebase.firestore();
        }
    } catch {}
    return null;
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function renderProvidersUI(providers, country) {
    const bodyEl = document.getElementById('whereToWatchBody');
    const regionEl = document.getElementById('whereToWatchRegion');
    if (!bodyEl) return;

    const freeItems = (providers && providers.free) || [];
    const paidRaw = [
        ...((providers && providers.stream) || []),
        ...((providers && providers.rent) || []),
        ...((providers && providers.buy) || [])
    ];

    const seen = new Set();
    const list = [];

    freeItems.forEach(p => {
        const name = String(p.name || '').trim();
        if (!name || seen.has(name.toLowerCase())) return;
        seen.add(name.toLowerCase());
        list.push({ name, isFree: true });
    });

    paidRaw.forEach(p => {
        const name = String(p.name || '').trim();
        if (!name || seen.has(name.toLowerCase())) return;
        seen.add(name.toLowerCase());
        list.push({ name, isFree: false });
    });

    if (!list.length) {
        if (regionEl) regionEl.textContent = 'Not sure';
        bodyEl.innerHTML = `<span class="wtw-empty">Not sure where this is streaming legally right now — we'd rather be honest than send you to the wrong place!</span>`;
        return;
    }

    if (regionEl && country) {
        regionEl.textContent = country === 'IN' ? 'India' : country;
    }

    bodyEl.innerHTML = `
        <div class="wtw-static-list">
            ${list.map(item => `
                <div class="wtw-static-pill">
                    <span class="wtw-platform-name">${escapeHtml(item.name)}</span>
                    <span class="wtw-price-mark ${item.isFree ? 'wtw-mark-free' : 'wtw-mark-paid'}">${item.isFree ? 'FREE' : 'PAID'}</span>
                </div>
            `).join('')}
        </div>
    `;
}

export async function loadTitleMedia(seed) {
    if (!seed || !seed.title) return;
    const slug = slugifyTitle(seed.title + '_' + (seed.year || ''));
    const db = getFirestoreDb();

    let resolvedId = seed.trailer_id || '';
    let resolveTrailerPromise;
    const trailerReady = new Promise(r => { resolveTrailerPromise = r; });

    const setResolved = (vid) => {
        if (vid) {
            resolvedId = vid;
            seed.trailer_id = vid;
        }
        resolveTrailerPromise(resolvedId);
    };

    const btn = document.getElementById('detailTrailerBtn');
    if (btn) {
        btn.onclick = async (e) => {
            e.preventDefault();
            e.stopPropagation();

            // If we already have the exact YouTube video ID, open it directly!
            if (resolvedId) {
                window.open(`https://www.youtube.com/watch?v=${encodeURIComponent(resolvedId)}`, '_blank', 'noopener');
                return;
            }

            // Open blank tab synchronously so mobile browsers never block the popup
            const popup = window.open('about:blank', '_blank');
            const origText = btn.textContent;
            btn.textContent = '⏳ Loading...';

            const vid = await trailerReady;
            btn.textContent = origText;

            if (vid) {
                const directUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`;
                if (popup && !popup.closed) {
                    popup.location.href = directUrl;
                } else {
                    window.location.href = directUrl;
                }
            } else {
                if (popup && !popup.closed) popup.close();
                btn.textContent = 'Trailer Unavailable';
                setTimeout(() => { btn.textContent = origText; }, 2000);
            }
        };
    }

    // 1. Check Firebase v2 cache first
    if (db) {
        try {
            const snap = await db.collection('title_media').doc(slug).get();
            if (snap.exists) {
                const cached = snap.data() || {};
                const ageMs = Date.now() - Number(cached.updatedAt || 0);
                if (cached.v === CACHE_VERSION && ageMs < 1000 * 60 * 60 * 24 * 7) {
                    if (cached.trailer_id) setResolved(cached.trailer_id);
                    if (cached.providers) {
                        renderProvidersUI(cached.providers, cached.country || 'IN');
                        if (resolvedId) return;
                    }
                }
            }
        } catch (e) {
            console.log('title_media cache skip:', e);
        }
    }

    // 2. Fetch live from backend /api/media
    try {
        const needTrailer = resolvedId ? '0' : '1';
        const url = `${MEDIA_API_BASE}?title=${encodeURIComponent(seed.title)}&year=${encodeURIComponent(seed.year || '')}&country=IN&need_trailer=${needTrailer}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('media api status ' + res.status);
        const data = await res.json();

        setResolved(resolvedId || data.trailer_id || '');
        renderProvidersUI(data.providers || {}, data.country || 'IN');

        // 3. Save to Firebase v2 cache
        if (db) {
            db.collection('title_media').doc(slug).set({
                v: CACHE_VERSION,
                title: seed.title,
                trailer_id: resolvedId,
                providers: data.providers || {},
                country: data.country || 'IN',
                updatedAt: Date.now()
            }, { merge: true }).catch(() => {});
        }
    } catch (e) {
        setResolved(resolvedId);
        const bodyEl = document.getElementById('whereToWatchBody');
        const regionEl = document.getElementById('whereToWatchRegion');
        if (regionEl) regionEl.textContent = 'Not sure';
        if (bodyEl) {
            bodyEl.innerHTML = `<span class="wtw-empty">Not sure where this is streaming legally right now — reopen in a moment.</span>`;
        }
    }
}

// Global direct-play handler for Home Hero & Card Trailer buttons
window.playDirectTrailer = async function(btn) {
    if (!btn) return;
    const title = (btn.dataset.title || '').trim();
    const year = (btn.dataset.year || '').trim();
    const existingId = (btn.dataset.trailerid || '').trim();
    if (!title) return;

    if (existingId) {
        window.open(`https://www.youtube.com/watch?v=${encodeURIComponent(existingId)}`, '_blank', 'noopener');
        return;
    }

    const popup = window.open('about:blank', '_blank');
    const origText = btn.textContent;
    btn.textContent = '⏳ Loading...';

    try {
        const url = `${MEDIA_API_BASE}?title=${encodeURIComponent(title)}&year=${encodeURIComponent(year)}&country=IN&need_trailer=1`;
        const res = await fetch(url);
        const data = res.ok ? await res.json() : {};
        const vid = data.trailer_id || '';
        btn.textContent = origText;
        if (vid) {
            btn.dataset.trailerid = vid;
            const directUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`;
            if (popup && !popup.closed) popup.location.href = directUrl;
            else window.location.href = directUrl;
        } else {
            if (popup && !popup.closed) popup.close();
            btn.textContent = 'Trailer Unavailable';
            setTimeout(() => { btn.textContent = origText; }, 2000);
        }
    } catch {
        btn.textContent = origText;
        if (popup && !popup.closed) popup.close();
    }
};
