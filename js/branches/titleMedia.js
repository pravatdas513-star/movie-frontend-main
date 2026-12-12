// Branch: Universal Direct Trailer + Static Legal Where-to-Watch (Cached in Firebase)
import { CONFIG } from '../config.js';

const MEDIA_API_BASE = CONFIG.BACKEND_URL.replace(/\/api\/chat\/?$/, '/api/media');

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

    if (regionEl && country) {
        regionEl.textContent = country === 'IN' ? 'India' : country;
    }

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
        bodyEl.innerHTML = `<span class="wtw-empty">Not currently listed on major streaming platforms in this region.</span>`;
        return;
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

function applyDirectTrailerUI(trailerId) {
    const btn = document.getElementById('detailTrailerBtn');
    if (!btn || !trailerId) return;
    btn.href = `https://www.youtube.com/watch?v=${encodeURIComponent(trailerId)}`;
    btn.dataset.resolved = '1';
}

export async function loadTitleMedia(seed) {
    if (!seed || !seed.title) return;
    const slug = slugifyTitle(seed.title + '_' + (seed.year || ''));
    const db = getFirestoreDb();

    // Promise that resolves to the direct trailer_id so early clicks never open a search page
    let resolveTrailerPromise;
    const trailerReady = new Promise(r => { resolveTrailerPromise = r; });

    const btn = document.getElementById('detailTrailerBtn');
    if (btn) {
        if (seed.trailer_id) {
            applyDirectTrailerUI(seed.trailer_id);
        } else {
            btn.dataset.resolved = '0';
            btn.onclick = async (e) => {
                if (btn.dataset.resolved === '1') return;
                e.preventDefault();
                const origText = btn.textContent;
                btn.textContent = '⏳ Loading...';
                const vid = await trailerReady;
                btn.textContent = origText;
                if (vid) {
                    const directUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`;
                    btn.href = directUrl;
                    btn.dataset.resolved = '1';
                    window.open(directUrl, '_blank', 'noopener');
                } else {
                    window.open(btn.href, '_blank', 'noopener');
                }
            };
        }
    }

    // 1. Check Firebase cache first (instant load for all users)
    if (db) {
        try {
            const snap = await db.collection('title_media').doc(slug).get();
            if (snap.exists) {
                const cached = snap.data() || {};
                const ageMs = Date.now() - Number(cached.updatedAt || 0);
                if (ageMs < 1000 * 60 * 60 * 24 * 7) {
                    if (cached.trailer_id) {
                        seed.trailer_id = cached.trailer_id;
                        applyDirectTrailerUI(cached.trailer_id);
                        resolveTrailerPromise(cached.trailer_id);
                    }
                    if (cached.providers) {
                        renderProvidersUI(cached.providers, cached.country || 'IN');
                        if (seed.trailer_id) return;
                    }
                }
            }
        } catch (e) {
            console.log('title_media cache read skip:', e);
        }
    }

    // 2. Fetch live from backend /api/media
    try {
        const needTrailer = seed.trailer_id ? '0' : '1';
        const url = `${MEDIA_API_BASE}?title=${encodeURIComponent(seed.title)}&year=${encodeURIComponent(seed.year || '')}&country=IN&need_trailer=${needTrailer}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('media api status ' + res.status);
        const data = await res.json();

        const finalTrailerId = seed.trailer_id || data.trailer_id || '';
        if (finalTrailerId) {
            seed.trailer_id = finalTrailerId;
            applyDirectTrailerUI(finalTrailerId);
        }
        resolveTrailerPromise(finalTrailerId);
        renderProvidersUI(data.providers || {}, data.country || 'IN');

        // 3. Save globally to Firebase
        if (db && (finalTrailerId || (data.providers && Object.values(data.providers).some(a => a.length > 0)))) {
            db.collection('title_media').doc(slug).set({
                title: seed.title,
                trailer_id: finalTrailerId,
                providers: data.providers || {},
                country: data.country || 'IN',
                updatedAt: Date.now()
            }, { merge: true }).catch(() => {});
        }
    } catch (e) {
        resolveTrailerPromise(seed.trailer_id || '');
        const bodyEl = document.getElementById('whereToWatchBody');
        if (bodyEl) {
            bodyEl.innerHTML = `<span class="wtw-empty">Streaming platforms waking up on server — reopen in a moment.</span>`;
        }
    }
}
