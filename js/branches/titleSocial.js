// Branch: Global Fan Ratings (Firebase), Story Synopsis & Inline "Ask AI" Title Chat
import { sendChatMessage } from './api.js';
import { getLicenseKey, getVaultState } from './storage.js';
import { recordPsychInteraction, computePsychProfile, applyPsychTheme } from './psychMap.js';

const LOCAL_VOTES_KEY = 'chillipick_user_votes_v1';

export const FAN_REACTIONS = [
    { score: 2,  emoji: '💀', label: 'Skip' },
    { score: 4,  emoji: '😐', label: 'Meh' },
    { score: 6,  emoji: '👍', label: 'Good' },
    { score: 8,  emoji: '🔥', label: 'Fire' },
    { score: 10, emoji: '👑', label: 'GOAT' }
];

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

function getLocalVotes() {
    try {
        return JSON.parse(localStorage.getItem(LOCAL_VOTES_KEY) || '{}');
    } catch {
        return {};
    }
}

function setLocalVote(slug, score) {
    try {
        const votes = getLocalVotes();
        votes[slug] = score;
        localStorage.setItem(LOCAL_VOTES_KEY, JSON.stringify(votes));
    } catch {}
}

export function getUserVoteForTitle(title) {
    const votes = getLocalVotes();
    return votes[slugifyTitle(title)] || 0;
}

export async function loadGlobalFanRating(title) {
    const slug = slugifyTitle(title);
    const scoreEl = document.getElementById('global-fan-score');
    const countEl = document.getElementById('global-fan-count');
    if (!scoreEl) return;

    const db = getFirestoreDb();
    if (!db) {
        const local = getUserVoteForTitle(title);
        scoreEl.textContent = local ? `${local.toFixed(1)}` : '—';
        if (countEl) countEl.textContent = local ? 'Your vote' : 'Be first to rate';
        return;
    }

    try {
        const doc = await db.collection('title_ratings').doc(slug).get();
        if (doc.exists) {
            const d = doc.data() || {};
            const count = Number(d.count || 0);
            const sum = Number(d.sum || 0);
            if (count > 0) {
                const avg = (sum / count).toFixed(1);
                scoreEl.textContent = avg;
                if (countEl) countEl.textContent = `${count} fan ${count === 1 ? 'vote' : 'votes'}`;
                return;
            }
        }
        scoreEl.textContent = '—';
        if (countEl) countEl.textContent = 'Be first to rate';
    } catch (e) {
        console.log('Fan rating read fallback:', e);
        const local = getUserVoteForTitle(title);
        scoreEl.textContent = local ? `${local.toFixed(1)}` : '—';
        if (countEl) countEl.textContent = local ? 'Saved locally' : 'Rate below';
    }
}

export async function submitFanRating(title, score, itemObj, catalogData) {
    const slug = slugifyTitle(title);
    const prevVote = getUserVoteForTitle(title);
    const numScore = Number(score);
    if (!numScore) return;

    // 1. Instant UI feedback on pills
    document.querySelectorAll('.fan-pill-btn').forEach(btn => {
        const s = Number(btn.dataset.score);
        btn.classList.toggle('active', s === numScore);
    });

    setLocalVote(slug, numScore);

    // 2. Train Psychological Map (high rating boosts this vibe)
    if (itemObj && numScore >= 8) {
        recordPsychInteraction(itemObj, numScore === 10 ? 3.5 : 2.5);
        if (Array.isArray(catalogData)) {
            applyPsychTheme(computePsychProfile(catalogData));
        }
    }

    const scoreEl = document.getElementById('global-fan-score');
    const countEl = document.getElementById('global-fan-count');
    const statusEl = document.getElementById('fan-rate-status');
    if (statusEl) statusEl.textContent = 'Saving global vote...';

    const db = getFirestoreDb();
    if (!db) {
        if (scoreEl) scoreEl.textContent = numScore.toFixed(1);
        if (countEl) countEl.textContent = 'Your vote';
        if (statusEl) statusEl.textContent = 'Saved locally!';
        return;
    }

    try {
        const ref = db.collection('title_ratings').doc(slug);
        const inc = firebase.firestore.FieldValue.increment;
        const deltaSum = prevVote ? (numScore - prevVote) : numScore;
        const deltaCount = prevVote ? 0 : 1;

        await ref.set({
            title: title,
            sum: inc(deltaSum),
            count: inc(deltaCount),
            updatedAt: Date.now()
        }, { merge: true });

        await loadGlobalFanRating(title);
        if (statusEl) statusEl.textContent = prevVote ? 'Updated your global vote!' : 'Counted in global Fan Score!';
    } catch (e) {
        console.log('Fan rating write fallback:', e);
        if (scoreEl && scoreEl.textContent === '—') scoreEl.textContent = numScore.toFixed(1);
        if (statusEl) statusEl.textContent = 'Saved on device!';
    }
}

export async function askInlineTitleAI(title, year, isMovie, promptText, itemObj, catalogData) {
    const inputEl = document.getElementById('titleAiInput');
    const feedEl = document.getElementById('titleAiFeed');
    const sendBtn = document.getElementById('titleAiSendBtn');
    const q = (promptText !== undefined && promptText !== null ? String(promptText) : (inputEl ? inputEl.value : '')).trim();
    if (!q || !feedEl) return;

    if (inputEl && promptText === undefined) inputEl.value = '';
    feedEl.style.display = 'flex';

    // Append user bubble
    const userBubble = document.createElement('div');
    userBubble.className = 'title-ai-msg user';
    userBubble.textContent = q;
    feedEl.appendChild(userBubble);

    // Append typing bubble
    const botBubble = document.createElement('div');
    botBubble.className = 'title-ai-msg bot typing';
    botBubble.textContent = 'Thinking...';
    feedEl.appendChild(botBubble);
    feedEl.scrollTop = feedEl.scrollHeight;

    if (sendBtn) sendBtn.disabled = true;

    // Train psychMap from engagement
    if (itemObj) {
        recordPsychInteraction(itemObj, 1.5);
        if (Array.isArray(catalogData)) {
            applyPsychTheme(computePsychProfile(catalogData));
        }
    }

    try {
        const state = getVaultState();
        const licenseKey = getLicenseKey ? getLicenseKey() : 'guest';
        const kind = isMovie ? 'movie' : 'anime/series';
        const contextPrompt = `[TITLE_CHAT about "${title}" (${year || ''}, ${kind})]: Keep your answer concise, engaging, and directly answer the user without spoilers unless they asked for spoilers. User says: ${q}`;

        const data = await sendChatMessage({
            text: contextPrompt,
            state,
            licenseKey,
            excludeList: []
        });

        const reply = (data && (data.reply || data.response || data.message || data.text)) || "Couldn't reach AI right now — try again in a second.";
        botBubble.classList.remove('typing');
        botBubble.textContent = String(reply).replace(/\*\*/g, '').trim();
    } catch (e) {
        botBubble.classList.remove('typing');
        botBubble.textContent = 'AI is waking up on the server — tap Send again in a few seconds.';
    } finally {
        if (sendBtn) sendBtn.disabled = false;
        feedEl.scrollTop = feedEl.scrollHeight;
    }
}
