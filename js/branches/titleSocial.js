// Branch: Global Facebook-Style Fan Reactions (Firebase), Story Synopsis & Inline "Ask AI" Title Chat
import { sendChatMessage } from './api.js';
import { getLicenseKey, getVaultState } from './storage.js';
import { recordPsychInteraction, computePsychProfile, applyPsychTheme } from './psychMap.js';

const LOCAL_VOTES_KEY = 'chillipick_user_votes_v1';

export const FAN_REACTIONS = [
    { key: 'skip', score: 2,  emoji: '💀', label: 'Skip' },
    { key: 'meh',  score: 4,  emoji: '😐', label: 'Meh' },
    { key: 'good', score: 6,  emoji: '👍', label: 'Good' },
    { key: 'fire', score: 8,  emoji: '🔥', label: 'Fire' },
    { key: 'goat', score: 10, emoji: '👑', label: 'GOAT' }
];

function keyForScore(score) {
    const found = FAN_REACTIONS.find(r => r.score === Number(score));
    return found ? found.key : null;
}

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
        if (!score) delete votes[slug];
        else votes[slug] = score;
        localStorage.setItem(LOCAL_VOTES_KEY, JSON.stringify(votes));
    } catch {}
}

export function getUserVoteForTitle(title) {
    const votes = getLocalVotes();
    return Number(votes[slugifyTitle(title)] || 0);
}

function renderReactionCountsUI(countsMap) {
    const scoreEl = document.getElementById('global-fan-score');
    const countEl = document.getElementById('global-fan-count');

    let total = 0;
    const ranked = [];

    FAN_REACTIONS.forEach(r => {
        const c = Math.max(0, Number((countsMap && countsMap[r.key]) || 0));
        total += c;
        if (c > 0) ranked.push({ emoji: r.emoji, count: c });

        const pillCountEl = document.getElementById(`fan-cnt-${r.key}`);
        if (pillCountEl) {
            pillCountEl.textContent = c > 0 ? String(c) : '';
            pillCountEl.style.display = c > 0 ? 'inline-block' : 'none';
        }
    });

    ranked.sort((a, b) => b.count - a.count);

    if (scoreEl) {
        if (total === 0) {
            scoreEl.textContent = '—';
        } else {
            // Facebook-style top reactions: e.g. "👑 3  🔥 2"
            scoreEl.textContent = ranked.slice(0, 3).map(x => `${x.emoji} ${x.count}`).join('  ');
        }
    }
    if (countEl) {
        countEl.textContent = total > 0 ? `(${total})` : 'Be first';
    }
}

export async function loadGlobalFanRating(title) {
    const slug = slugifyTitle(title);
    const db = getFirestoreDb();

    if (!db) {
        const localScore = getUserVoteForTitle(title);
        const k = keyForScore(localScore);
        renderReactionCountsUI(k ? { [k]: 1 } : {});
        return;
    }

    try {
        const doc = await db.collection('title_ratings').doc(slug).get();
        if (doc.exists) {
            const d = doc.data() || {};
            const counts = d.reactions || {};
            // Backward compatibility if an older vote only wrote count/sum without reactions map
            const hasReactions = Object.values(counts).some(v => Number(v) > 0);
            if (!hasReactions && Number(d.count || 0) > 0) {
                const avg = Number(d.sum || 0) / Number(d.count || 1);
                const approxKey = avg >= 9 ? 'goat' : avg >= 7 ? 'fire' : avg >= 5 ? 'good' : avg >= 3 ? 'meh' : 'skip';
                counts[approxKey] = Number(d.count);
            }
            renderReactionCountsUI(counts);
            return;
        }
        renderReactionCountsUI({});
    } catch (e) {
        console.log('Fan reaction read fallback:', e);
        const localScore = getUserVoteForTitle(title);
        const k = keyForScore(localScore);
        renderReactionCountsUI(k ? { [k]: 1 } : {});
    }
}

export async function submitFanRating(title, score, itemObj, catalogData) {
    const slug = slugifyTitle(title);
    const prevScore = getUserVoteForTitle(title);
    const clickedScore = Number(score);
    if (!clickedScore) return;

    // Facebook-style toggle: tapping the same reaction removes your vote
    const newScore = (prevScore === clickedScore) ? 0 : clickedScore;

    // 1. Instant UI highlight
    document.querySelectorAll('.fan-pill-btn').forEach(btn => {
        const s = Number(btn.dataset.score);
        btn.classList.toggle('active', s === newScore);
    });

    setLocalVote(slug, newScore);

    // 2. Train Psychological Map on positive reactions
    if (itemObj && newScore >= 8) {
        recordPsychInteraction(itemObj, newScore === 10 ? 3.5 : 2.5);
        if (Array.isArray(catalogData)) {
            applyPsychTheme(computePsychProfile(catalogData));
        }
    }

    const statusEl = document.getElementById('fan-rate-status');
    if (statusEl) statusEl.textContent = 'Updating globally...';

    const db = getFirestoreDb();
    if (!db) {
        const k = keyForScore(newScore);
        renderReactionCountsUI(k ? { [k]: 1 } : {});
        if (statusEl) statusEl.textContent = newScore ? 'Saved locally' : 'Reaction removed';
        return;
    }

    try {
        const ref = db.collection('title_ratings').doc(slug);
        const inc = firebase.firestore.FieldValue.increment;
        const prevKey = keyForScore(prevScore);
        const newKey = keyForScore(newScore);

        const updateData = {
            title: title,
            updatedAt: Date.now()
        };

        if (prevKey && prevKey !== newKey) {
            updateData[`reactions.${prevKey}`] = inc(-1);
            updateData.count = inc(-1);
            updateData.sum = inc(-prevScore);
        }
        if (newKey && newKey !== prevKey) {
            updateData[`reactions.${newKey}`] = inc(1);
            updateData.count = inc(1);
            updateData.sum = inc(newScore);
        }

        // Use set with merge for first-time doc creation, then update for nested dot-notation fields
        const snap = await ref.get();
        if (!snap.exists) {
            const initReactions = {};
            if (newKey) initReactions[newKey] = 1;
            await ref.set({
                title: title,
                reactions: initReactions,
                count: newKey ? 1 : 0,
                sum: newKey ? newScore : 0,
                updatedAt: Date.now()
            });
        } else {
            await ref.update(updateData);
        }

        await loadGlobalFanRating(title);
        if (statusEl) {
            statusEl.textContent = newScore ? 'Live for all users!' : 'Removed your reaction';
        }
    } catch (e) {
        console.log('Fan reaction write fallback:', e);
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

    const userBubble = document.createElement('div');
    userBubble.className = 'title-ai-msg user';
    userBubble.textContent = q;
    feedEl.appendChild(userBubble);

    const botBubble = document.createElement('div');
    botBubble.className = 'title-ai-msg bot typing';
    botBubble.textContent = 'Thinking...';
    feedEl.appendChild(botBubble);
    feedEl.scrollTop = feedEl.scrollHeight;

    if (sendBtn) sendBtn.disabled = true;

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

        const reply = (data && (data.reply || data.response || data.message || data.text || data.error)) || "Couldn't reach AI right now — try again in a second.";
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
