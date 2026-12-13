// Branch: Individual Frontend Optimization (Psychological Map & Adaptive Theme Engine)
import { getVaultState } from './storage.js';

const PSYCH_STORAGE_KEY = 'chillipick_psych_map_v1';

const ARCHETYPES = {
    cyber_mind: {
        id: 'cyber_mind',
        label: 'Mind-Bending & Sci-Fi',
        shelfTitle: 'Tuned for Your Sci-Fi Mind',
        keywords: ['sci-fi', 'science fiction', 'cyberpunk', 'psychological', 'mind-bending', 'mystery', 'thriller', 'dystopian', 'space', 'mecha', 'time'],
        theme: {
            '--bg': '#070d14',
            '--bg-elevated': '#0f1926',
            '--bg-surface': '#162436',
            '--green': '#00c8ff',
            '--green-hover': '#33d6ff',
            '--green-soft': 'rgba(0, 200, 255, 0.15)'
        }
    },
    nostalgic_soul: {
        id: 'nostalgic_soul',
        label: 'Nostalgic & Emotional',
        shelfTitle: 'Tuned for Your Nostalgic Mood',
        keywords: ['romance', 'drama', 'slice of life', 'coming-of-age', 'melancholic', 'nostalgic', 'music', 'retro', 'classic', 'iyashikei', 'school'],
        theme: {
            '--bg': '#110d0b',
            '--bg-elevated': '#1c1512',
            '--bg-surface': '#281e19',
            '--green': '#f59e0b',
            '--green-hover': '#fbbf24',
            '--green-soft': 'rgba(245, 158, 11, 0.16)'
        }
    },
    dark_grit: {
        id: 'dark_grit',
        label: 'Dark & Intense',
        shelfTitle: 'Tuned for Your Dark Side',
        keywords: ['horror', 'crime', 'noir', 'dark', 'gore', 'vampire', 'demon', 'supernatural', 'seinen', 'survival', 'war'],
        theme: {
            '--bg': '#0e090a',
            '--bg-elevated': '#1a1113',
            '--bg-surface': '#26181b',
            '--green': '#ef4444',
            '--green-hover': '#f87171',
            '--green-soft': 'rgba(239, 68, 68, 0.16)'
        }
    },
    adrenaline: {
        id: 'adrenaline',
        label: 'High-Adrenaline Action',
        shelfTitle: 'Tuned for Your Adrenaline Rush',
        keywords: ['action', 'adventure', 'shonen', 'martial arts', 'superhero', 'sports', 'samurai', 'battle', 'epic'],
        theme: {
            '--bg': '#0c0e13',
            '--bg-elevated': '#161922',
            '--bg-surface': '#202431',
            '--green': '#ff6b1a',
            '--green-hover': '#ff8542',
            '--green-soft': 'rgba(255, 107, 26, 0.16)'
        }
    },
    cozy_wonder: {
        id: 'cozy_wonder',
        label: 'Cozy & Imaginative',
        shelfTitle: 'Tuned for Your Vibe',
        keywords: ['fantasy', 'comedy', 'family', 'animation', 'magic', 'whimsical', 'cozy', 'ghibli'],
        theme: {
            '--bg': '#0b0e14',
            '--bg-elevated': '#141923',
            '--bg-surface': '#1b2230',
            '--green': '#06c149',
            '--green-hover': '#0ad854',
            '--green-soft': 'rgba(6, 193, 73, 0.14)'
        }
    }
};

function loadInteractionLog() {
    try {
        const raw = JSON.parse(localStorage.getItem(PSYCH_STORAGE_KEY) || '{}');
        return {
            clicks: Array.isArray(raw.clicks) ? raw.clicks : []
        };
    } catch {
        return { clicks: [] };
    }
}

export function recordPsychInteraction(item, weight = 1) {
    if (!item || !item.title) return;
    try {
        const log = loadInteractionLog();
        log.clicks.unshift({
            title: item.title,
            cats: Array.isArray(item.categories) ? item.categories : [],
            is_movie: !!item.is_movie,
            year: item.year || null,
            w: weight,
            t: Date.now()
        });
        log.clicks = log.clicks.slice(0, 60);
        localStorage.setItem(PSYCH_STORAGE_KEY, JSON.stringify(log));
    } catch {}
}

function getTextBlob(item) {
  const sp=String.fromCharCode(32);
  const cats=Array.isArray(item.categories)?item.categories.join(sp):String();
  const tags=Array.isArray(item.tags)?item.tags.join(sp):String();
  return [cats,tags,item.desc||String(),item.title||String()].join(sp).toLowerCase();
}
function getArchetypeForItem(item) {
  if(!item) return null;
  const blob=getTextBlob(item);
  let bestId=null,bestScore=0;
  Object.values(ARCHETYPES).forEach(arch=>{let sc=0;arch.keywords.forEach(kw=>{if(blob.includes(kw)) sc+=1;});if(sc>bestScore){bestScore=sc;bestId=arch.id;}});
  return bestId?ARCHETYPES[bestId]:null;
}

export function computePsychProfile(catalogData) {
    const scores = {
        cyber_mind: 0,
        nostalgic_soul: 0,
        dark_grit: 0,
        adrenaline: 0,
        cozy_wonder: 0
    };
    const catWeights = {};
    let movieWeight = 0;
    let animeWeight = 0;
    let signalCount = 0;

    const byTitle = new Map();
    if (Array.isArray(catalogData)) {
        catalogData.forEach(m => {
            if (m && m.title) byTitle.set(m.title.toLowerCase(), m);
        });
    }

    const addSignal = (item, weight) => {
        if (!item) return;
        signalCount += weight;
        if (item.is_movie) movieWeight += weight;
        else animeWeight += weight;

        const cats = Array.isArray(item.categories) ? item.categories : [];
        cats.forEach(c => {
            const k = String(c).toLowerCase().trim();
            if (k) catWeights[k] = (catWeights[k] || 0) + weight;
        });

        const blob = getTextBlob(item);
        Object.values(ARCHETYPES).forEach(arch => {
            arch.keywords.forEach(kw => {
                if (blob.includes(kw)) scores[arch.id] += weight;
            });
        });

        if (item.year && Number(item.year) <= 2004) {
            scores.nostalgic_soul += weight * 0.6;
        }
    };

    // 1. Vault signals (Watched + My List)
    const state = getVaultState();
    (state.checkedMovies || []).forEach(title => {
        const match = byTitle.get(String(title).toLowerCase());
        if (match) addSignal(match, 2.5);
    });
    (state.watchlist || []).forEach(w => {
        const title = typeof w === 'string' ? w : w && w.title;
        if (!title) return;
        const match = byTitle.get(String(title).toLowerCase());
        if (match) addSignal(match, 2.0);
    });

    // 2. Live interaction signals (recency-weighted)
    const log = loadInteractionLog();
    log.clicks.forEach((c, idx) => {
        const decay = Math.max(0.4, 1 - idx * 0.015);
        addSignal({ title: c.title, categories: c.cats, is_movie: c.is_movie, year: c.year }, (c.w || 1) * decay);
    });

    // Determine dominant archetype
    let dominant = ARCHETYPES.cozy_wonder;
    if (signalCount >= 1) {
        let bestId = 'cozy_wonder';
        let bestScore = -1;
        Object.entries(scores).forEach(([id, val]) => {
            if (val > bestScore) {
                bestScore = val;
                bestId = id;
            }
        });
        if (bestScore > 0) dominant = ARCHETYPES[bestId];
    }

  let activeThemeArchetype=dominant;
  if(log.clicks.length>0){
    const latest=log.clicks[0];
    const full=byTitle.get(String(latest.title||String()).toLowerCase())||{title:latest.title,categories:latest.cats,is_movie:latest.is_movie,year:latest.year};
    const la=getArchetypeForItem(full);
    if(la) activeThemeArchetype=la;
  }
  return {hasSignals:signalCount>=1,signalCount,dominant,activeThemeArchetype,scores,catWeights,preferAnime:animeWeight>=movieWeight};
}

export function applyPsychTheme(profile) {
  const target=(profile&&(profile.activeThemeArchetype||profile.dominant))||null;
  if(!target||!target.theme) return;
  const root=document.documentElement;
  Object.entries(target.theme).forEach(([k,v])=>root.style.setProperty(k,v));
  root.dataset.psychArchetype=target.id;
}

export function scoreItemForProfile(item, profile) {
    if (!item || !profile || !profile.hasSignals) return 0;
    let s = 0;
    const cats = Array.isArray(item.categories) ? item.categories : [];
    cats.forEach(c => {
        const k = String(c).toLowerCase().trim();
        if (profile.catWeights[k]) s += profile.catWeights[k] * 2;
    });
    const blob = getTextBlob(item);
    profile.dominant.keywords.forEach(kw => {
        if (blob.includes(kw)) s += 3;
    });
    if ((profile.preferAnime && !item.is_movie) || (!profile.preferAnime && item.is_movie)) {
        s += 1.5;
    }
    return s;
}

export function rankShelvesForProfile(shelves, profile) {
    if (!profile || !profile.hasSignals) return shelves;
    const domKeywords = profile.dominant.keywords;
    return [...shelves].sort((a, b) => {
        const aText = `${a.id} ${a.title}`.toLowerCase();
        const bText = `${b.id} ${b.title}`.toLowerCase();
        const aScore = domKeywords.reduce((acc, kw) => acc + (aText.includes(kw) ? 2 : 0), 0);
        const bScore = domKeywords.reduce((acc, kw) => acc + (bText.includes(kw) ? 2 : 0), 0);
        return bScore - aScore;
    });
}
