// Branch: Universal Watch Order Guide v2 (Clean Lineup + Permanent Cache)
import { CONFIG } from '../config.js';

const GUIDE_API_BASE = CONFIG.BACKEND_URL.replace(/\/api\/chat\/?$/, '/api/watch-order');
const GUIDE_VERSION = 2;
const LS_PREFIX = 'ww_guide_v2_';

function slugifyTitle(title) {
    return String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+ert{}_+$/g, '').slice(0, 90) || 'untitled';
}

function normText(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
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
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function isCurrentStep(st, seed) {
    const sNorm = normText(seed.title);
    const tNorm = normText(st.title);
    if (!sNorm || !tNorm) return false;
    if (sNorm === tNorm) return true;
    const sYear = String(seed.year || '').trim();
    const tYear = String(st.year || '').trim();
    if (sYear && tYear && sYear === tYear && (tNorm.includes(sNorm) || sNorm.includes(tNorm))) return true;
    return false;
}

function renderWatchOrderUI(guide, seed) {
    const bodyEl = document.getElementById('watchOrderBody');
    const badgeEl = document.getElementById('watchOrderBadge');
    if (!bodyEl) return;
    if (!guide || typeof guide !== 'object') {
        bodyEl.innerHTML = '<span class="guide-empty">Watch guide unavailable right now.</span>';
        return;
    }
    const steps = Array.isArray(guide.steps) ? guide.steps : [];
    const yrStr = seed && seed.year ? String(seed.year) : '';
    const kindLabel = seed && seed.is_movie ? 'Movie' : 'Series';
    if (guide.is_standalone || steps.length <= 1) {
        if (badgeEl) badgeEl.textContent = 'Standalone';
        const label = yrStr ? (kindLabel + ' - ' + yrStr) : kindLabel;
        bodyEl.innerHTML = '<div class="guide-standalone"><span> ' + escapeHtml(label) + '</span></div>';
        return;
    }
    if (badgeEl) badgeEl.textContent = steps.length + ' Parts';
    let html = '<div class="guide-timeline">';
    steps.forEach((st, idx) => {
        const num = st.order || (idx + 1);
        const yr = st.year ? ('<span class="guide-year">(' + escapeHtml(String(st.year)) + ')</span>') : '';
        const cur = seed ? isCurrentStep(st, seed) : false;
        const curStyle = cur ? ' style="background:rgba(6,193,73,0.14);border:1px solid rgba(6,193,73,0.65);border-radius:10px;padding:8px 10px;"' : ' style="padding:6px 10px;border-radius:10px;"';
        const curBadge = cur ? '<span style="margin-left:auto;font-size:10px;font-weight:700;color:#06c149;background:rgba(6,193,73,0.16);padding:2px 7px;border-radius:999px;white-space:nowrap;">CURRENT</span>' : '';
        html += '<div class="guide-step"' + curStyle + '><div class="guide-num">' + num + '</div><div class="guide-step-info" style="flex:1;min-width:0;"><div class="guide-step-top" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><span class="guide-step-title">' + escapeHtml(st.title || '') + ' ' + yr + '</span>' + curBadge + '</div></div></div>';
    });
    html += '</div>';
    bodyEl.innerHTML = html;
}

export async function loadWatchOrderGuide(seed) {
    if (!seed || !seed.title) return;
    const slug = slugifyTitle(seed.title + '_' + (seed.year || ''));
    try {
        const localRaw = localStorage.getItem(LS_PREFIX + slug);
        if (localRaw) {
            const parsed = JSON.parse(localRaw);
            if (parsed && typeof parsed === 'object') {
                renderWatchOrderUI(parsed, seed);
                return;
            }
        }
    } catch {}
    const db = getFirestoreDb();
    if (db) {
        try {
            const snap = await db.collection('title_watch_order').doc(slug).get();
            if (snap.exists) {
                const cached = snap.data() || {};
                if (cached.v === GUIDE_VERSION && cached.guide) {
                    try { localStorage.setItem(LS_PREFIX + slug, JSON.stringify(cached.guide)); } catch {}
                    renderWatchOrderUI(cached.guide, seed);
                    return;
                }
            }
        } catch (e) {}
    }
    try {
        const url = GUIDE_API_BASE + '?title=' + encodeURIComponent(seed.title) + '&year=' + encodeURIComponent(seed.year || '') + '&is_movie=' + (seed.is_movie ? '1' : '0');
        const res = await fetch(url);
        if (!res.ok) throw new Error('guide api status ' + res.status);
        const guide = await res.json();
        if (guide.error) throw new Error(guide.error);
        renderWatchOrderUI(guide, seed);
        try { localStorage.setItem(LS_PREFIX + slug, JSON.stringify(guide)); } catch {}
        if (db) {
            db.collection('title_watch_order').doc(slug).set({
                v: GUIDE_VERSION,
                title: seed.title,
                guide: guide,
                updatedAt: Date.now()
            }, { merge: true }).catch(() => {});
        }
    } catch (e) {
        const bodyEl = document.getElementById('watchOrderBody');
        const badgeEl = document.getElementById('watchOrderBadge');
        if (badgeEl) badgeEl.textContent = 'Retry';
        if (bodyEl) bodyEl.innerHTML = '<span class="guide-empty">Watch guide waking up on server - reopen in a moment.</span>';
    }
}