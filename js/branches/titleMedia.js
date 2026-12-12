// Branch: Universal Direct Trailer + Legal Where-to-Watch (Cached in Firebase)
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

    const groups = [
        { key: 'free',   label: 'Free',   cls: 'wtw-free' },
        { key: 'stream', label: 'Stream', cls: 'wtw-stream' },
        { key: 'rent',   label: 'Rent',   cls: 'wtw-rent' },
        { key: 'buy',    label: 'Buy',    cls: 'wtw-buy' }
    ];

    let html = '';
    groups.forEach(g => {
        const items = (providers && providers[g.key]) || [];
        if (!items.length) return;
        html += `
            <div class="wtw-group">
                <span class="wtw-group-badge ${g.cls}">${g.label}</span>
                <div class="wtw-pills">
                    ${items.map(p => `<a class="wtw-pill" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">${escapeHtml(p.name)} ↗</a>`).join('')}
                </div>
            </div>
        `;
    });

    if (!html) {
        bodyEl.innerHTML = `<span class="wtw-empty">Not currently listed on major streaming platforms in this region.</span>`;
    } else {
        bodyEl.innerHTML = html;
    }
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

    // 1. Check Firebase cache first (instant load for all users)
    if (db) {
        try {
            const snap = await db.collection('title_media').doc(slug).get();
            if (snap.exists) {
                const cached = snap.data() || {};
                const ageMs = Date.now() - Number(cached.updatedAt || 0);
                if (ageMs < 1000 * 60 * 60 * 24 * 7) { // 7-day cache
                    if (cached.trailer_id) {
                        seed.trailer_id = cached.trailer_id;
                        applyDirectTrailerUI(cached.trailer_id);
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
        renderProvidersUI(data.providers || {}, data.country || 'IN');

        // 3. Save globally to Firebase so nobody else has to wait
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
        const bodyEl = document.getElementById('whereToWatchBody');
        if (bodyEl) {
            bodyEl.innerHTML = `<span class="wtw-empty">Streaming platforms waking up on server — reopen in a moment.</span>`;
        }
    }
}
