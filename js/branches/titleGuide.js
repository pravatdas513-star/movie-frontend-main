// Branch: Universal Watch Order & Start Guide (Cached globally in Firebase)
import { CONFIG } from '../config.js';

const GUIDE_API_BASE = CONFIG.BACKEND_URL.replace(/\/api\/chat\/?$/, '/api/watch-order');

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

function tagClass(tag) {
    const t = String(tag || '').toLowerCase();
    if (t.includes('start')) return 'guide-tag-start';
    if (t.includes('spin') || t.includes('optional')) return 'guide-tag-opt';
    if (t.includes('movie')) return 'guide-tag-movie';
    return 'guide-tag-main';
}

function renderWatchOrderUI(guide) {
    const bodyEl = document.getElementById('watchOrderBody');
    const badgeEl = document.getElementById('watchOrderBadge');
    if (!bodyEl) return;

    if (!guide || typeof guide !== 'object') {
        bodyEl.innerHTML = `<span class="guide-empty">Watch guide unavailable right now.</span>`;
        return;
    }

    const steps = Array.isArray(guide.steps) ? guide.steps : [];
    const summary = guide.summary || '';

    if (guide.is_standalone || steps.length <= 1) {
        if (badgeEl) badgeEl.textContent = 'Standalone';
        bodyEl.innerHTML = `
            <div class="guide-standalone">
                <span class="guide-standalone-icon">✅</span>
                <span>${escapeHtml(summary || 'Standalone title — jump right in, no prior watch needed!')}</span>
            </div>
        `;
        return;
    }

    if (badgeEl) badgeEl.textContent = `${steps.length} Parts`;

    let html = summary ? `<p class="guide-summary">${escapeHtml(summary)}</p>` : '';
    html += `<div class="guide-timeline">`;
    steps.forEach((st, idx) => {
        const num = st.order || (idx + 1);
        const yr = st.year ? `<span class="guide-year">(${escapeHtml(String(st.year))})</span>` : '';
        const tag = st.tag ? `<span class="guide-tag ${tagClass(st.tag)}">${escapeHtml(st.tag)}</span>` : '';
        const note = st.note ? `<div class="guide-note">${escapeHtml(st.note)}</div>` : '';
        html += `
            <div class="guide-step">
                <div class="guide-num">${num}</div>
                <div class="guide-step-info">
                    <div class="guide-step-top">
                        <span class="guide-step-title">${escapeHtml(st.title || '')} ${yr}</span>
                        ${tag}
                    </div>
                    ${note}
                </div>
            </div>
        `;
    });
    html += `</div>`;
    bodyEl.innerHTML = html;
}

export async function loadWatchOrderGuide(seed) {
    if (!seed || !seed.title) return;
    const slug = slugifyTitle(seed.title + '_' + (seed.year || ''));
    const db = getFirestoreDb();

    // 1. Check global Firebase cache first (30-day cache)
    if (db) {
        try {
            const snap = await db.collection('title_watch_order').doc(slug).get();
            if (snap.exists) {
                const cached = snap.data() || {};
                const ageMs = Date.now() - Number(cached.updatedAt || 0);
                if (ageMs < 1000 * 60 * 60 * 24 * 30 && cached.guide) {
                    renderWatchOrderUI(cached.guide);
                    return;
                }
            }
        } catch (e) {
            console.log('watch_order cache read skip:', e);
        }
    }

    // 2. Fetch live from backend /api/watch-order
    try {
        const url = `${GUIDE_API_BASE}?title=${encodeURIComponent(seed.title)}&year=${encodeURIComponent(seed.year || '')}&is_movie=${seed.is_movie ? '1' : '0'}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('guide api status ' + res.status);
        const guide = await res.json();
        if (guide.error) throw new Error(guide.error);

        renderWatchOrderUI(guide);

        // 3. Save globally to Firebase so every future user loads it instantly
        if (db) {
            db.collection('title_watch_order').doc(slug).set({
                title: seed.title,
                guide: guide,
                updatedAt: Date.now()
            }, { merge: true }).catch(() => {});
        }
    } catch (e) {
        const bodyEl = document.getElementById('watchOrderBody');
        const badgeEl = document.getElementById('watchOrderBadge');
        if (badgeEl) badgeEl.textContent = 'Retry';
        if (bodyEl) {
            bodyEl.innerHTML = `<span class="guide-empty">Watch guide waking up on server — reopen in a moment.</span>`;
        }
    }
}
