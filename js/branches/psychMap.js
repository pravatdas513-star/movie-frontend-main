// Branch: Individual Frontend Optimization (Psychological Map & Adaptive Theme Engine)
import { getVaultState } from './storage.js';
const PSYCH_STORAGE_KEY = 'chillipick_psych_map_v1';
const ARCHETYPES = {
  occult_crimson: { id: 'occult_crimson', label: 'Dark, Occult & Supernatural', shelfTitle: 'Tuned for Your Dark & Supernatural Side', keywords: ['horror','ghost','paranormal','occult','vampire','demon','gore','slasher','haunted','curse','exorcist','zombie','macabre','dark fantasy','seinen'], theme: { '--bg': '#100709', '--bg-elevated': '#1c0c10', '--bg-surface': '#291217', '--green': '#dc2626', '--green-hover': '#ef4444', '--green-soft': 'rgba(220, 38, 38, 0.18)' } },
  healing_emerald: { id: 'healing_emerald', label: 'Emotional, Healing & Human', shelfTitle: 'Tuned for Your Emotional & Reflective Mood', keywords: ['slice of life','coming-of-age','coming of age','iyashikei','healing','redemption','bullying','deaf','friendship','tearjerker','realistic','life','youth','school','nature'], theme: { '--bg': '#07110e', '--bg-elevated': '#0d1e19', '--bg-surface': '#142d26', '--green': '#10b981', '--green-hover': '#34d399', '--green-soft': 'rgba(16, 185, 129, 0.16)' } },
  cyber_cyan: { id: 'cyber_cyan', label: 'Cyberpunk & Sci-Fi', shelfTitle: 'Tuned for Your Sci-Fi Mind', keywords: ['sci-fi','science fiction','cyberpunk','mecha','dystopian','space','futuristic','android','cyborg','hacker','ai','tech','alien','post-apocalyptic'], theme: { '--bg': '#060d14', '--bg-elevated': '#0d1926', '--bg-surface': '#152638', '--green': '#00c8ff', '--green-hover': '#38d6ff', '--green-soft': 'rgba(0, 200, 255, 0.16)' } },
  golden_nostalgia: { id: 'golden_nostalgia', label: 'Nostalgic & Warm', shelfTitle: 'Tuned for Your Nostalgic Mood', keywords: ['nostalgic','nostalgia','retro','classic','music','violin','jazz','vintage','summer','childhood','memory','memoir','ghibli','hayao miyazaki','90s','80s','warm'], theme: { '--bg': '#110d0a', '--bg-elevated': '#1d1611', '--bg-surface': '#2a2018', '--green': '#f59e0b', '--green-hover': '#fbbf24', '--green-soft': 'rgba(245, 158, 11, 0.16)' } },
  velvet_romance: { id: 'velvet_romance', label: 'Romantic & Passionate', shelfTitle: 'Tuned for Your Romantic Mood', keywords: ['romance','romantic','love','shoujo','josei','dating','heartbreak','crush','couple','wedding','melodrama'], theme: { '--bg': '#12090e', '--bg-elevated': '#201018', '--bg-surface': '#2e1723', '--green': '#ec4899', '--green-hover': '#f472b6', '--green-soft': 'rgba(236, 72, 153, 0.16)' } },
  mystic_violet: { id: 'mystic_violet', label: 'Surreal, Mystic & Psychological', shelfTitle: 'Tuned for Your Surreal & Curious Mind', keywords: ['psychological','mind-bending','surreal','dream','dreams','supernatural','mystery','magic','fantasy','isekai','time travel','avant-garde','ethereal','labyrinth','spirit','myth'], theme: { '--bg': '#0c0814', '--bg-elevated': '#160f24', '--bg-surface': '#221736', '--green': '#a855f7', '--green-hover': '#c084fc', '--green-soft': 'rgba(168, 85, 247, 0.16)' } },
  noir_steel: { id: 'noir_steel', label: 'Noir, Crime & Thriller', shelfTitle: 'Tuned for Your Noir & Thriller Side', keywords: ['noir','crime','detective','thriller','mafia','heist','espionage','spy','investigation','gangster','war','military','conspiracy','police'], theme: { '--bg': '#090b10', '--bg-elevated': '#121722', '--bg-surface': '#1b2233', '--green': '#60a5fa', '--green-hover': '#93c5fd', '--green-soft': 'rgba(96, 165, 250, 0.16)' } },
  adrenaline_blaze: { id: 'adrenaline_blaze', label: 'High-Adrenaline Action', shelfTitle: 'Tuned for Your Adrenaline Rush', keywords: ['action','martial arts','shonen','battle','superhero','samurai','sports','racing','survival','epic','fighting','revenge'], theme: { '--bg': '#110b09', '--bg-elevated': '#1f1410', '--bg-surface': '#2d1d17', '--green': '#ff5722', '--green-hover': '#ff784e', '--green-soft': 'rgba(255, 87, 34, 0.16)' } },
  sunlit_lime: { id: 'sunlit_lime', label: 'Comedy & Playful', shelfTitle: 'Tuned for Your Playful Mood', keywords: ['comedy','parody','slapstick','gag','sitcom','satire','absurd','hilarious','lighthearted','fun'], theme: { '--bg': '#0b1008', '--bg-elevated': '#141e0f', '--bg-surface': '#1e2c16', '--green': '#84cc16', '--green-hover': '#a3e635', '--green-soft': 'rgba(132, 204, 22, 0.16)' } },
  cozy_wonder: { id: 'cozy_wonder', label: 'Cozy & Imaginative', shelfTitle: 'Tuned for Your Vibe', keywords: ['family','adventure','animation','whimsical','cozy','fairy tale','kids'], theme: { '--bg': '#0b0e14', '--bg-elevated': '#141923', '--bg-surface': '#1b2230', '--green': '#06c149', '--green-hover': '#0ad854', '--green-soft': 'rgba(6, 193, 73, 0.14)' } }
};
function loadInteractionLog(){ try{ const raw=JSON.parse(localStorage.getItem(PSYCH_STORAGE_KEY)||'{}'); return { clicks: Array.isArray(raw.clicks)?raw.clicks:[] }; }catch{ return { clicks: [] }; } }
export function recordPsychInteraction(item, weight=1){ if(!item||!item.title) return; try{ const log=loadInteractionLog(); log.clicks.unshift({ title: item.title, cats: Array.isArray(item.categories)?item.categories:[], is_movie: !!item.is_movie, year: item.year||null, w: weight, t: Date.now() }); log.clicks=log.clicks.slice(0,60); localStorage.setItem(PSYCH_STORAGE_KEY, JSON.stringify(log)); }catch{} }
function getTextBlob(item){ const cats=Array.isArray(item.categories)?item.categories.join(' '):''; const tags=Array.isArray(item.tags)?item.tags.join(' '):''; return [cats,tags,item.desc||'',item.title||''].join(' ').toLowerCase(); }
export function getArchetypeForItem(item){ if(!item) return null; const cats=(Array.isArray(item.categories)?item.categories:[]).map(c=>String(c).toLowerCase()); const tags=(Array.isArray(item.tags)?item.tags:[]).map(t=>String(t).toLowerCase()); const titleBlob=String(item.title||'').toLowerCase(); const descBlob=String(item.desc||'').toLowerCase(); const broad=new Set(['cozy anime','emotional drama','comedy & feel-good','action & adventure','hidden gems']); let bestId=null, bestScore=0; Object.values(ARCHETYPES).forEach(arch=>{ let sc=0; arch.keywords.forEach(kw=>{ if(tags.some(t=>Object.is(t,kw)||t.includes(kw))) sc+=5; if(cats.some(c=>c.includes(kw))) sc+=cats.some(c=>c.includes(kw)&&!broad.has(c))?4:1.5; if(titleBlob.includes(kw)) sc+=3; if(descBlob.includes(kw)) sc+=0.5; }); if(Object.is(arch.id,'occult_crimson')&&['horror','ghost','paranormal','occult','vampire','demon','slasher','haunted','exorcist','zombie'].some(k=>tags.includes(k)||cats.some(c=>c.includes(k))||titleBlob.includes(k))) sc+=7; if(Object.is(arch.id,'velvet_romance')&&['romance','romantic','shoujo','josei'].some(k=>tags.includes(k))) sc+=4; if(sc>bestScore){ bestScore=sc; bestId=arch.id; } }); return bestId?ARCHETYPES[bestId]:null; }
export function computePsychProfile(catalogData){ const scores={}; Object.keys(ARCHETYPES).forEach(k=>{ scores[k]=0; }); const catWeights={}; let movieWeight=0, animeWeight=0, signalCount=0; const byTitle=new Map(); if(Array.isArray(catalogData)){ catalogData.forEach(m=>{ if(m&&m.title) byTitle.set(m.title.toLowerCase(), m); }); } const addSignal=(item, weight)=>{ if(!item) return; signalCount+=weight; if(item.is_movie) movieWeight+=weight; else animeWeight+=weight; const cats=Array.isArray(item.categories)?item.categories:[]; cats.forEach(c=>{ const k=String(c).toLowerCase().trim(); if(k) catWeights[k]=(catWeights[k]||0)+weight; }); const blob=getTextBlob(item); Object.values(ARCHETYPES).forEach(arch=>{ arch.keywords.forEach(kw=>{ if(blob.includes(kw)) scores[arch.id]+=weight; }); }); }; const state=getVaultState(); (state.checkedMovies||[]).forEach(title=>{ const m=byTitle.get(String(title).toLowerCase()); if(m) addSignal(m,2.5); }); (state.watchlist||[]).forEach(w=>{ const t=typeof w==='string'?w:w&&w.title; if(!t) return; const m=byTitle.get(String(t).toLowerCase()); if(m) addSignal(m,2.0); }); const log=loadInteractionLog(); log.clicks.forEach((c,idx)=>{ const decay=Math.max(0.4,1-idx*0.015); const full=byTitle.get(String(c.title||'').toLowerCase())||{ title:c.title, categories:c.cats, is_movie:c.is_movie, year:c.year }; addSignal(full,(c.w||1)*decay); }); let dominant=ARCHETYPES.cozy_wonder; if(signalCount>=1){ let bestId='cozy_wonder', bestScore=-1; Object.entries(scores).forEach(([id,val])=>{ if(val>bestScore){ bestScore=val; bestId=id; } }); if(bestScore>0) dominant=ARCHETYPES[bestId]; } let activeThemeArchetype=dominant; if(log.clicks.length>0){ const latest=log.clicks[0]; const fullLatest=byTitle.get(String(latest.title||'').toLowerCase())||{ title:latest.title, categories:latest.cats, is_movie:latest.is_movie, year:latest.year }; const latestArch=getArchetypeForItem(fullLatest); if(latestArch) activeThemeArchetype=latestArch; } return { hasSignals: signalCount>=1, signalCount, dominant, activeThemeArchetype, scores, catWeights, preferAnime: animeWeight>=movieWeight }; }
export function applyPsychTheme(profile){ const target=(profile&&(profile.activeThemeArchetype||profile.dominant))||null; if(!target||!target.theme) return; const root=document.documentElement; Object.entries(target.theme).forEach(([k,v])=>root.style.setProperty(k,v)); root.dataset.psychArchetype=target.id; }
export function scoreItemForProfile(item, profile){ if(!item||!profile||!profile.hasSignals) return 0; let s=0; const cats=Array.isArray(item.categories)?item.categories:[]; cats.forEach(c=>{ const k=String(c).toLowerCase().trim(); if(profile.catWeights[k]) s+=profile.catWeights[k]*2; }); const blob=getTextBlob(item); profile.dominant.keywords.forEach(kw=>{ if(blob.includes(kw)) s+=3; }); if((profile.preferAnime&&!item.is_movie)||(!profile.preferAnime&&item.is_movie)) s+=1.5; return s; }
export function rankShelvesForProfile(shelves, profile){ if(!profile||!profile.hasSignals) return shelves; const domKeywords=profile.dominant.keywords; return [...shelves].sort((a,b)=>{ const aText=(a.id+' '+a.title).toLowerCase(); const bText=(b.id+' '+b.title).toLowerCase(); const aScore=domKeywords.reduce((acc,kw)=>acc+(aText.includes(kw)?2:0),0); const bScore=domKeywords.reduce((acc,kw)=>acc+(bText.includes(kw)?2:0),0); return bScore-aScore; }); }

export function getItemAccentColor(item){ const a=getArchetypeForItem(item); return (a&&a.theme&&a.theme['--green'])||'#06c149'; }

const _posterCache = new Map();
function _rgbToHsl(r,g,b){ r/=255; g/=255; b/=255; const max=Math.max(r,g,b), min=Math.min(r,g,b); let h=0, s=0, l=(max+min)/2; if(max!min){ const d=max-min; s=l>0.5?d/(2-max-min):d/(max+min); if(max=r) h=(g-b)/d+(g<b?6:0); else if(max=g) h=(b-r)/d+2; else h=(r-g)/d+4; h*=60; } return [h,s,l]; }
function _hslToHex(h,s,l){ const c=(1-Math.abs(2l-1))s, x=c(1-Math.abs((h/60)%2-1)), m=l-c/2; let r=0,g=0,b=0; if(h<60){r=c;g=x;} else if(h<120){r=x;g=c;} else if(h<180){g=c;b=x;} else if(h<240){g=x;b=c;} else if(h<300){r=x;b=c;} else {r=c;b=x;} const toH=v=>Math.round((v+m)255).toString(16).padStart(2,'0'); return '#'+toH(r)+toH(g)+toH(b); }
function _isHorror(item){ if(!item) return false; const blob=[].concat(item.categories||[],item.tags||[],[item.title||'']).join(' ').toLowerCase(); return ['horror','ghost','paranormal','occult','vampire','demon','slasher','haunted','exorcist','zombie'].some(k=>blob.includes(k)); }
function _buildTheme(h,s,l){ const cs=Math.max(0.40,Math.min(0.86,s)), cl=Math.max(0.45,Math.min(0.60,l)), bs=Math.min(cs0.42,0.32); const acc=_hslToHex(h,cs,cl), hov=_hslToHex(h,cs,Math.min(cl+0.08,0.72)); return { '--bg':_hslToHex(h,bs,0.06), '--bg-elevated':_hslToHex(h,bs,0.10), '--bg-surface':_hslToHex(h,bs,0.15), '--green':acc, '--green-hover':hov, '--green-soft':'hsla('+Math.round(h)+','+Math.round(cs100)+'%,'+Math.round(cl100)+'%,0.18)' }; }
export function extractPosterTheme(url, item){
  if(!url) return Promise.resolve(null);
  if(_posterCache.has(url)) return Promise.resolve(_posterCache.get(url));
  return new Promise(res=>{
    const img=new Image(); img.crossOrigin='anonymous';
    img.onload=()=>{
      try{
        const cv=document.createElement('canvas'); cv.width=24; cv.height=24;
        const ctx=cv.getContext('2d'); ctx.drawImage(img,0,0,24,24);
        const data=ctx.getImageData(0,0,24,24).data;
        const buckets=Array.from({length:24},()=>({w:0,r:0,g:0,b:0}));
        let totalW=0;
        for(let i=0;i<data.length;i+=4){
          if(data[i+3]<128) continue;
          const [h,s,l]=_rgbToHsl(data[i],data[i+1],data[i+2]);
          if(l<0.14||l>0.88||s<0.18) continue;
          const w=s(1-Math.abs(l-0.5)*1.4);
          if(w<=0.05) continue;
          const bi=Math.floor(h/15)%24;
          buckets[bi].w+=w; buckets[bi].r+=data[i]*w; buckets[bi].g+=data[i+1]*w; buckets[bi].b+=data[i+2]*w; totalW+=w;
        }
        if(totalW<8){
          const t=_isHorror(item)?ARCHETYPES.occult_crimson.theme:null;
          _posterCache.set(url,t); return res(t);
        }
        let best=buckets[0]; for(const bk of buckets){ if(bk.w>best.w) best=bk; }
        const [bh,bs,bl]=_rgbToHsl(best.r/best.w,best.g/best.w,best.b/best.w);
        const theme=_buildTheme(bh,bs,bl);
        _posterCache.set(url,theme); res(theme);
      }catch{ _posterCache.set(url,null); res(null); }
    };
    img.onerror=()=>{ _posterCache.set(url,null); res(null); };
    img.src=url;
  });
}
export function applyPosterTheme(item){
  if(!item||!item.poster) return;
  extractPosterTheme(item.poster,item).then(theme=>{
    if(!theme) return;
    const root=document.documentElement;
    Object.entries(theme).forEach(([k,v])=>root.style.setProperty(k,v));
  });
}
function _hydrateBadge(el){
  const url=el.getAttribute('data-poster');
  if(!url||el.dataset.posterHydrated) return;
  el.dataset.posterHydrated='1';
  extractPosterTheme(url,null).then(t=>{ if(t&&t['--green']) el.style.background=t['--green']; });
}
if(typeof document!'undefined'){
  const scan=root=>root.querySelectorAll&&root.querySelectorAll('.poster-badge-tl[data-poster]').forEach(_hydrateBadge);
  new MutationObserver(muts=>muts.forEach(m=>m.addedNodes.forEach(n=>{ if(n.nodeType===1){ if(n.matches&&n.matches('.poster-badge-tl[data-poster]')) _hydrateBadge(n); scan(n); } }))).observe(document.documentElement,{childList:true,subtree:true});
}
