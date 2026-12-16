let staticGuidesPromise = null;
function loadStaticGuides() {
  if (!staticGuidesPromise) {
    staticGuidesPromise = __loadBothGuides();
  }
  return staticGuidesPromise;
}
function slugifyTitle(t) {
  return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 90) || "untitled";
}
function normText(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
function isCurrentStep(st, seed) {
  const sNorm = normText(seed.title), tNorm = normText(st.title);
  if (!sNorm || !tNorm) return false;
  if (sNorm === tNorm) return true;
  const sYear = String(seed.year || "").trim(), tYear = String(st.year || "").trim();
  if (sYear && tYear && sYear === tYear && (tNorm.includes(sNorm) || sNorm.includes(tNorm))) return true;
  return false;
}
function formatMetaBadge(st) {
  const eps = Number(st.episodes || 0);
  const typ = String(st.type || "").toUpperCase();
  if (typ === "MOVIE" && eps <= 1) return "Movie";
  if (eps > 0) {
    const epTxt = eps === 1 ? "1 ep" : (eps + " eps");
    return (typ && typ !== "TV") ? (typ + " - " + epTxt) : epTxt;
  }
  return typ || "";
}
function injectCarouselStyles() {
  if (document.getElementById("ww-3d-carousel-css")) return;
  const st = document.createElement("style");
  st.id = "ww-3d-carousel-css";
  st.textContent = " .fc-wrap{position:relative;margin:4px 0 16px;padding:8px 0 6px;user-select:none;overflow:hidden;} .fc-stage{position:relative;height:210px;perspective:900px;display:flex;align-items:center;justify-content:center;touch-action:pan-y;} .fc-card{position:absolute;width:124px;height:184px;border-radius:12px;overflow:hidden;cursor:pointer;background:#111827;border:1.5px solid rgba(255,255,255,0.14);box-shadow:0 12px 26px rgba(0,0,0,0.55);transition:transform 0.34s cubic-bezier(.22,.8,.36,1),opacity 0.34s ease,border-color 0.25s ease,box-shadow 0.25s ease;will-change:transform,opacity;} .fc-card.is-center{border-color:#06c149;box-shadow:0 14px 32px rgba(6,193,73,0.28),0 0 0 1px rgba(6,193,73,0.45);} .fc-card img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;} .fc-fallback{width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:10px;text-align:center;font-size:12px;font-weight:700;color:#e2e8f0;background:linear-gradient(145deg,#1e293b,#0f172a);} .fc-num{position:absolute;top:6px;left:6px;font-size:10px;font-weight:800;color:#fff;background:rgba(0,0,0,0.72);border:1px solid rgba(255,255,255,0.18);padding:2px 6px;border-radius:999px;backdrop-filter:blur(4px);} .fc-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:20;width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,0.18);background:rgba(15,23,42,0.78);color:#fff;font-size:18px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;backdrop-filter:blur(6px);} .fc-nav:hover{background:rgba(6,193,73,0.28);border-color:#06c149;} .fc-prev{left:4px;} .fc-next{right:4px;} .fc-meta{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:6px;padding:0 8px;flex-wrap:wrap;text-align:center;} .fc-title{font-size:13px;font-weight:700;color:#f8fafc;max-width:240px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} .fc-open-btn{cursor:pointer;font-size:11px;font-weight:700;color:#06c149;background:rgba(6,193,73,0.14);border:1px solid rgba(6,193,73,0.5);padding:3px 10px;border-radius:999px;} .guide-step{cursor:pointer;transition:background 0.2s ease,border-color 0.2s ease;} .guide-step:hover{background:rgba(255,255,255,0.05);} .detail-poster-card.has-deck{position:relative;overflow:visible !important;perspective:900px;touch-action:pan-y;background:transparent !important;box-shadow:none !important;border:none !important;} .hero-deck-card{position:absolute;inset:0;border-radius:14px;overflow:hidden;cursor:pointer;background:#111827;border:1.5px solid rgba(255,255,255,0.16);box-shadow:0 14px 30px rgba(0,0,0,0.6);transition:transform 0.34s cubic-bezier(.22,.8,.36,1),opacity 0.34s ease,border-color 0.25s ease;will-change:transform,opacity;} .hero-deck-card.is-front{border-color:rgba(6,193,73,0.75);box-shadow:0 16px 36px rgba(0,0,0,0.72),0 0 0 1px rgba(6,193,73,0.4);} .hero-deck-card img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;} .hero-fc-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:25;width:28px;height:28px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(15,23,42,0.78);color:#fff;font-size:16px;display:flex;align-items:center;justify-content:center;cursor:pointer;backdrop-filter:blur(6px);} .hero-fc-prev{left:-12px;} .hero-fc-next{right:-12px;} .hero-fc-pill{position:absolute;bottom:8px;right:8px;z-index:25;font-size:10px;font-weight:800;color:#fff;background:rgba(0,0,0,0.76);border:1px solid rgba(6,193,73,0.65);padding:2px 7px;border-radius:999px;backdrop-filter:blur(4px);} ";
  document.head.appendChild(st);
}
function buildCatalogLookup(catalog) {
  const bySlug = new Map(), byNorm = new Map();
  if (!Array.isArray(catalog)) return { bySlug, byNorm };
  for (let i = 0; i < catalog.length; i++) {
    const m = catalog[i];
    if (!m || !m.title) continue;
    const sl = slugifyTitle(m.title + "_" + (m.year || ""));
    if (!bySlug.has(sl)) bySlug.set(sl, m);
    const nt = normText(m.title);
    if (nt && !byNorm.has(nt)) byNorm.set(nt, m);
  }
  return { bySlug, byNorm };
}
function findCatalogItem(st, lookup) {
  if (!lookup) return null;
  if (st.slug && lookup.bySlug.has(st.slug)) return lookup.bySlug.get(st.slug);
  const sl = slugifyTitle((st.title || "") + "_" + (st.year || ""));
  if (lookup.bySlug.has(sl)) return lookup.bySlug.get(sl);
  const nt = normText(st.title);
  return (nt && lookup.byNorm.has(nt)) ? lookup.byNorm.get(nt) : null;
}
function renderWatchOrderUI(guide, seed, catalog, onSelectTitle) {
  const bodyEl = document.getElementById("watchOrderBody");
  const badgeEl = document.getElementById("watchOrderBadge");
  if (!bodyEl) return;
  bodyEl.textContent = "";
  let steps = (guide && Array.isArray(guide.steps)) ? guide.steps : []; var _orderMode = "release"; try { _orderMode = localStorage.getItem("ww_wo_mode") || "release"; } catch (e) {} var _hasStory = steps.some(function(s){ return typeof s.story === "number"; }); if (_orderMode === "story" && _hasStory) { steps = steps.slice().sort(function(a,b){ return (typeof a.story === "number" ? a.story : 9999) - (typeof b.story === "number" ? b.story : 9999); }); }
  const yrStr = seed && seed.year ? String(seed.year) : "";
  const aType = String((seed && seed.anime_type) || (steps[0] && steps[0].type) || "").toUpperCase();
  const epNum = Number((seed && seed.episodes) || (steps[0] && steps[0].episodes) || 0);
  const kindLabel = aType === "MOVIE" ? "Movie" : (aType === "TV" ? "Series" : (aType === "OVA" ? "OVA" : (aType === "ONA" ? "ONA" : (aType === "SPECIAL" ? "Special" : ((seed && seed.is_movie) ? "Movie" : "Series")))));
  if ((!guide || guide.is_standalone || steps.length <= 1) && seed && Array.isArray(seed.seasons) && seed.seasons.length >= 2) {
    if (badgeEl) badgeEl.textContent = seed.seasons.length + " Seasons";
    const list = document.createElement("div");
    list.style.display = "flex"; list.style.flexDirection = "column"; list.style.gap = "8px";
    seed.seasons.forEach(function(pair) {
      const sNum = pair[0], sEps = pair[1];
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);";
      const left = document.createElement("div");
      left.style.cssText = "display:flex;align-items:center;gap:10px;";
      const num = document.createElement("span");
      num.style.cssText = "width:24px;height:24px;border-radius:999px;background:rgba(234,179,8,0.22);color:rgb(253,224,71);font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;";
      num.textContent = String(sNum);
      const lbl = document.createElement("span");
      lbl.style.cssText = "font-size:14px;font-weight:600;color:rgb(248,250,252);";
      lbl.textContent = "Season " + sNum;
      left.appendChild(num); left.appendChild(lbl);
      const ep = document.createElement("span");
      ep.style.cssText = "font-size:11px;font-weight:700;padding:3px 10px;border-radius:999px;background:rgba(255,255,255,0.09);color:rgb(226,232,240);white-space:nowrap;";
      ep.textContent = Object.is(sEps, 1) ? "1 ep" : (sEps + " eps");
      row.appendChild(left); row.appendChild(ep);
      list.appendChild(row);
    });
    bodyEl.appendChild(list);
    return;
  }
  if (!guide || guide.is_standalone || steps.length <= 1) {
    if (badgeEl) badgeEl.textContent = "Standalone";
    const wrap = document.createElement("div");
    wrap.className = "guide-standalone";
    wrap.style.display = "flex";
    wrap.style.alignItems = "center";
    wrap.style.justifyContent = "space-between";
    wrap.style.gap = "8px";
    const sp = document.createElement("span");
    sp.textContent = yrStr ? (kindLabel + " - " + yrStr) : kindLabel;
    wrap.appendChild(sp);
    if (epNum > 0 && kindLabel !== "Movie") {
      const ep = document.createElement("span");
      ep.style.fontSize = "11px";
      ep.style.fontWeight = "700";
      ep.style.padding = "2px 9px";
      ep.style.borderRadius = "999px";
      ep.style.background = "rgba(255,255,255,0.09)";
      ep.style.color = "#e2e8f0";
      ep.textContent = epNum === 1 ? "1 ep" : (epNum + " eps");
      wrap.appendChild(ep);
    }
    bodyEl.appendChild(wrap);
    return;
  }
  injectCarouselStyles();
  if (badgeEl) badgeEl.textContent = steps.length + " Parts";
  const lookup = buildCatalogLookup(catalog);
  let curPageIdx = steps.findIndex(function(st){ return seed ? isCurrentStep(st, seed) : false; });
  if (curPageIdx < 0) curPageIdx = 0;
  let activeIdx = curPageIdx;
  const INITIAL_LIMIT = 5, STEP_INC = 10;
  let visibleCount = Math.max(INITIAL_LIMIT, activeIdx + 1);

  const fcWrap = document.createElement("div");
  fcWrap.className = "fc-wrap";
  const stage = document.createElement("div");
  stage.className = "fc-stage";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button"; prevBtn.className = "fc-nav fc-prev"; prevBtn.textContent = "<";
  const nextBtn = document.createElement("button");
  nextBtn.type = "button"; nextBtn.className = "fc-nav fc-next"; nextBtn.textContent = ">";
  const metaBar = document.createElement("div");
  metaBar.className = "fc-meta";
  const activeTitleEl = document.createElement("span");
  activeTitleEl.className = "fc-title";
  const openBtn = document.createElement("button");
  openBtn.type = "button"; openBtn.className = "fc-open-btn"; openBtn.textContent = "Open Part";
  metaBar.appendChild(activeTitleEl);
  metaBar.appendChild(openBtn);
  fcWrap.appendChild(prevBtn);
  fcWrap.appendChild(stage);
  fcWrap.appendChild(nextBtn);
  fcWrap.appendChild(metaBar);

  const cards = steps.map(function(st, idx) {
    const card = document.createElement("div");
    card.className = "fc-card";
    const match = findCatalogItem(st, lookup);
    const poster = match && match.poster ? match.poster : "";
    if (poster) {
      const img = document.createElement("img");
      img.src = poster; img.alt = st.title || ""; img.loading = "lazy";
      card.appendChild(img);
    } else {
      const fb = document.createElement("div");
      fb.className = "fc-fallback";
      fb.textContent = st.title || "";
      card.appendChild(fb);
    }
    const num = document.createElement("span");
    num.className = "fc-num";
    num.textContent = "#" + String(st.order || (idx + 1));
    card.appendChild(num);
    card.onclick = function() {
      if (idx === activeIdx) {
        if (onSelectTitle && idx !== curPageIdx && match) onSelectTitle(match.title);
      } else {
        setActive(idx, true);
      }
    };
    stage.appendChild(card);
    return { card: card, match: match };
  });

  let touchX = 0;
  stage.addEventListener("touchstart", function(e){ touchX = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", function(e){
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 35) setActive(activeIdx + (dx < 0 ? 1 : -1), true);
  }, { passive: true });
  prevBtn.onclick = function(){ setActive(activeIdx - 1, true); };
  nextBtn.onclick = function(){ setActive(activeIdx + 1, true); };
  openBtn.onclick = function(){
    const m = cards[activeIdx] && cards[activeIdx].match;
    if (onSelectTitle && m) onSelectTitle(m.title);
  };

  const tl = document.createElement("div");
  tl.className = "guide-timeline";
  const btnWrap = document.createElement("div");
  btnWrap.style.cssText = "display:flex;gap:8px;margin-top:10px;justify-content:center;";

  function paintCarousel() {
    cards.forEach(function(item, idx) {
      const off = idx - activeIdx;
      const abs = Math.abs(off);
      const c = item.card;
      if (abs > 2) {
        c.style.opacity = "0";
        c.style.pointerEvents = "none";
        c.style.transform = "translateX(" + (off < 0 ? -240 : 240) + "px) translateZ(-220px) scale(0.65)";
        c.classList.remove("is-center");
        return;
      }
      const tx = off * 88;
      const tz = -abs * 75;
      const ry = off * -26;
      const sc = abs === 0 ? 1 : (abs === 1 ? 0.84 : 0.7);
      c.style.opacity = abs === 0 ? "1" : (abs === 1 ? "0.78" : "0.42");
      c.style.pointerEvents = "auto";
      c.style.zIndex = String(10 - abs);
      c.style.transform = "translateX(" + tx + "px) translateZ(" + tz + "px) rotateY(" + ry + "deg) scale(" + sc + ")";
      c.classList.toggle("is-center", abs === 0);
    });
    const curSt = steps[activeIdx];
    activeTitleEl.textContent = ((_orderMode === "story" && _hasStory) ? (activeIdx + 1) : (curSt.order || (activeIdx + 1))) + ". " + (curSt.title || "");
    const canOpen = Boolean(onSelectTitle && cards[activeIdx] && cards[activeIdx].match && activeIdx !== curPageIdx);
    openBtn.style.display = canOpen ? "inline-block" : "none";
    prevBtn.style.opacity = activeIdx > 0 ? "1" : "0.3";
    nextBtn.style.opacity = activeIdx < steps.length - 1 ? "1" : "0.3";
  }

  function paintList() {
    tl.textContent = "";
    btnWrap.textContent = "";
    steps.slice(0, visibleCount).forEach(function(st, idx) {
      const isActive = idx === activeIdx;
      const isCurPage = idx === curPageIdx;
      const row = document.createElement("div");
      row.className = "guide-step" + (isActive ? " is-current" : "");
      row.style.borderRadius = "10px";
      if (isActive) {
        row.style.background = "rgba(6,193,73,0.14)";
        row.style.border = "1px solid rgba(6,193,73,0.65)";
        row.style.padding = "8px 10px";
      } else {
        row.style.border = "1px solid transparent";
        row.style.padding = "6px 10px";
      }
      row.onclick = function() {
        if (idx === activeIdx) {
          const m = cards[idx] && cards[idx].match;
          if (onSelectTitle && m && idx !== curPageIdx) onSelectTitle(m.title);
        } else {
          setActive(idx, false);
        }
      };
      const num = document.createElement("div");
      num.className = "guide-num";
      num.textContent = String((_orderMode === "story" && _hasStory) ? (idx + 1) : (st.order || (idx + 1)));
      const info = document.createElement("div");
      info.className = "guide-step-info";
      info.style.flex = "1";
      info.style.minWidth = "0";
      const top = document.createElement("div");
      top.className = "guide-step-top";
      top.style.display = "flex";
      top.style.alignItems = "center";
      top.style.gap = "6px";
      top.style.flexWrap = "wrap";
      const titleEl = document.createElement("span");
      titleEl.className = "guide-step-title";
      titleEl.textContent = String(st.title || "");
      top.appendChild(titleEl);
      if (st.year) {
        const yrEl = document.createElement("span");
        yrEl.className = "guide-year";
        yrEl.textContent = "(" + String(st.year) + ")";
        top.appendChild(yrEl);
      }
      const mItem = cards[idx] && cards[idx].match; const metaTxt = formatMetaBadge({ episodes: st.episodes || (mItem && mItem.episodes) || 0, type: st.type || (mItem && (mItem.anime_type || (mItem.is_movie ? "MOVIE" : ""))) || "" });
      if (metaTxt) {
        const epEl = document.createElement("span");
        epEl.className = "guide-ep-badge";
        epEl.textContent = metaTxt;
        epEl.style.cssText = "font-size:10px;font-weight:600;color:#cbd5e1;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);padding:1px 7px;border-radius:999px;white-space:nowrap;";
        top.appendChild(epEl);
      }
      if (isActive) {
        const cb = document.createElement("span");
        cb.textContent = "CURRENT";
        cb.style.cssText = "margin-left:auto;font-size:10px;font-weight:700;color:#06c149;background:rgba(6,193,73,0.16);padding:2px 7px;border-radius:999px;white-space:nowrap;";
        top.appendChild(cb);
      }
      info.appendChild(top);
      row.appendChild(num);
      row.appendChild(info);
      tl.appendChild(row);
    });
    const remaining = steps.length - visibleCount;
    if (remaining > 0) {
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "guide-load-more";
      moreBtn.textContent = "Load More (" + remaining + " left)";
      moreBtn.style.cssText = "cursor:pointer;font-size:12px;font-weight:600;color:#e2e8f0;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.16);padding:6px 14px;border-radius:999px;";
      moreBtn.onclick = function() { visibleCount = Math.min(steps.length, visibleCount + STEP_INC); paintList(); };
      btnWrap.appendChild(moreBtn);
    }
    if (visibleCount > INITIAL_LIMIT) {
      const lessBtn = document.createElement("button");
      lessBtn.type = "button";
      lessBtn.className = "guide-show-less";
      lessBtn.textContent = "Show Less";
      lessBtn.style.cssText = "cursor:pointer;font-size:12px;font-weight:600;color:#94a3b8;background:transparent;border:1px solid rgba(255,255,255,0.12);padding:6px 12px;border-radius:999px;";
      lessBtn.onclick = function() { visibleCount = INITIAL_LIMIT; paintList(); };
      btnWrap.appendChild(lessBtn);
    }
  }

  let heroDeckCards = [];
  function paintHeroDeck() {
    heroDeckCards.forEach(function(hc, idx) {
      const off = idx - activeIdx;
      const abs = Math.abs(off);
      if (abs > 2) {
        hc.style.opacity = "0";
        hc.style.pointerEvents = "none";
        hc.style.zIndex = "1";
        hc.style.transform = "translateX(" + (off < 0 ? -70 : 70) + "px) translateZ(-160px) scale(0.76)";
        hc.classList.remove("is-front");
        return;
      }
      const tx = off === 0 ? 0 : (off > 0 ? (abs === 1 ? 30 : 54) : (abs === 1 ? -22 : -40));
      const tz = -abs * 55;
      const ry = off * -12;
      const sc = abs === 0 ? 1 : (abs === 1 ? 0.91 : 0.82);
      hc.style.opacity = abs === 0 ? "1" : (abs === 1 ? "0.78" : "0.45");
      hc.style.pointerEvents = "auto";
      hc.style.zIndex = String(20 - abs);
      hc.style.transform = "translateX(" + tx + "px) translateZ(" + tz + "px) rotateY(" + ry + "deg) scale(" + sc + ")";
      hc.classList.toggle("is-front", abs === 0);
    });
  }
  function syncHeroUI() {
    const detailEl = document.getElementById("discover-detail");
    if (!detailEl) return;
    const st = steps[activeIdx];
    const m = (cards[activeIdx] && cards[activeIdx].match) || null;
    const posterUrl = (m && m.poster) || (seed && seed.poster) || "";
    const titleTxt = (m && m.title) || (st && st.title) || (seed && seed.title) || "";
    const yrTxt = String((m && m.year) || (st && st.year) || (seed && seed.year) || "");
    const blurEl = detailEl.querySelector(".detail-hero-blur");
    if (blurEl && posterUrl) blurEl.style.backgroundImage = "url(" + JSON.stringify(posterUrl) + ")";
    const h2 = detailEl.querySelector(".detail-hero-title");
    if (h2) h2.textContent = titleTxt;
    const firstTag = detailEl.querySelector(".detail-tags .detail-tag");
    if (firstTag) { const kind = (m ? (m.is_movie ? "Movie" : "Anime") : (seed && seed.is_movie ? "Movie" : "Anime")); firstTag.textContent = yrTxt ? (kind + " - " + yrTxt) : kind; }
    const imdbEl = detailEl.querySelector(".imdb-pill .rating-badge-val");
    if (imdbEl && m && m.rating) { const r = Number(m.rating); imdbEl.textContent = "* " + (r > 10 ? (r / 10) : r).toFixed(1); }
    const storyEl = detailEl.querySelector(".story-card-text");
    if (storyEl && m && m.desc && m.desc.trim()) storyEl.textContent = m.desc;
    const pill = detailEl.querySelector(".hero-fc-pill");
    if (pill) pill.textContent = "#" + String((st && st.order) || (activeIdx + 1)) + " / " + steps.length;
    paintHeroDeck();
  }
  function bindHeroSlider() {
    const pCard = document.querySelector("#discover-detail .detail-poster-card");
    if (!pCard) return;
    pCard.classList.add("has-deck");
    pCard.textContent = "";
    heroDeckCards = steps.map(function(st, idx) {
      const hc = document.createElement("div");
      hc.className = "hero-deck-card";
      const m = (cards[idx] && cards[idx].match) || null;
      const pUrl = (m && m.poster) || (seed && seed.poster) || "";
      if (pUrl) { const im = document.createElement("img"); im.src = pUrl; im.alt = st.title || ""; im.loading = "lazy"; hc.appendChild(im); }
      else { const fb = document.createElement("div"); fb.className = "fc-fallback"; fb.textContent = st.title || ""; hc.appendChild(fb); }
      hc.onclick = function(e){ e.stopPropagation(); if (idx !== activeIdx) setActive(idx, true); };
      pCard.appendChild(hc);
      return hc;
    });
    const hp = document.createElement("button"); hp.type="button"; hp.className="hero-fc-nav hero-fc-prev"; hp.textContent="<";
    const hn = document.createElement("button"); hn.type="button"; hn.className="hero-fc-nav hero-fc-next"; hn.textContent=">";
    const pill = document.createElement("span"); pill.className="hero-fc-pill";
    hp.onclick = function(e){ e.stopPropagation(); setActive(activeIdx - 1, true); };
    hn.onclick = function(e){ e.stopPropagation(); setActive(activeIdx + 1, true); };
    pCard.appendChild(hp); pCard.appendChild(hn); pCard.appendChild(pill);
    let hx = 0;
    pCard.ontouchstart = function(e){ hx = e.touches[0].clientX; };
    pCard.ontouchend = function(e){ const dx = e.changedTouches[0].clientX - hx; if (Math.abs(dx) > 35) setActive(activeIdx + (dx < 0 ? 1 : -1), true); };
  }
  function setActive(newIdx, expandIfHidden) {
    const clamped = Math.max(0, Math.min(steps.length - 1, newIdx));
    activeIdx = clamped;
    if (expandIfHidden && activeIdx >= visibleCount) visibleCount = activeIdx + 1;
    paintCarousel();
    paintList();
    syncHeroUI();
  }

  if (_hasStory) { var tgl = document.createElement("button"); tgl.type = "button"; tgl.className = "wo-toggle"; tgl.style.cssText = "margin:0 0 10px 0;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid rgba(6,193,73,0.5);background:rgba(6,193,73,0.12);color:#06c149;"; tgl.textContent = (_orderMode === "story") ? "Story Order (tap for Release)" : "Release Order (tap for Story)"; tgl.onclick = function(ev){ ev.stopPropagation(); try { localStorage.setItem("ww_wo_mode", _orderMode === "story" ? "release" : "story"); } catch (e) {} renderWatchOrderUI(guide, seed, catalog, onSelectTitle); }; bodyEl.insertBefore(tgl, bodyEl.firstChild); } bodyEl.appendChild(fcWrap);
  bodyEl.appendChild(tl);
  bodyEl.appendChild(btnWrap);
  bindHeroSlider();
  paintCarousel();
  paintList();
  syncHeroUI();
}
var _syncCache = { g: null, n: -1, map: null };
function guideFamilyPrefix(t) { return normText(String(t || "").split(/\s*[:\-\u2013\u2014]\s+/)[0]); }
function buildSyncMap(guides, catalog) {

  if (!guides || !Array.isArray(catalog)) return new Map();
  if (_syncCache.map && _syncCache.g === guides && _syncCache.n === catalog.length) return _syncCache.map;
  const uniq = [], seenSig = new Set(), inGuide = new Set();
  Object.keys(guides).forEach(function(k) {
    const g = guides[k];
    if (!g || g.is_standalone || !Array.isArray(g.steps) || g.steps.length < 2) return;
    g.steps.forEach(function(s) { inGuide.add(s.slug); });
    const sig = g.steps.map(function(s) { return s.slug; }).join("|");
    if (seenSig.has(sig)) return;
    seenSig.add(sig);
    uniq.push(g);
  });
  const owner = new Map();
  uniq.forEach(function(g, gi) {
    const cnt = new Map();
    g.steps.forEach(function(s) { const p = guideFamilyPrefix(s.title); if (p.length >= 8) cnt.set(p, (cnt.get(p) || 0) + 1); });

    cnt.forEach(function(c, p) {
      if (c < 2) return;
      const o = owner.get(p);
      if (o === undefined) owner.set(p, gi); else if (o !== gi) owner.set(p, -1);
    });
  });
  const pending = new Map(), seenItem = new Set();
  catalog.forEach(function(m) {
    if (!m || !m.title) return;
    const sl = slugifyTitle(m.title + "_" + (m.year || ""));
    if (seenItem.has(sl) || inGuide.has(sl) || guides[sl]) return;
    seenItem.add(sl);
    const p = guideFamilyPrefix(m.title);
    if (p.length < 8) return;
    const gi = owner.get(p);
    if (gi === undefined || gi < 0) return;

    if (!pending.has(gi)) pending.set(gi, []);
    pending.get(gi).push({ m: m, slug: sl });
  });
  const map = new Map();
  pending.forEach(function(items, gi) {
    const steps = uniq[gi].steps.map(function(s) { return Object.assign({}, s); });
    items.sort(function(a, b) { return (parseInt(a.m.year, 10) || 9999) - (parseInt(b.m.year, 10) || 9999); });
    items.forEach(function(it) {
      const y = parseInt(it.m.year, 10) || 9999;
      let pos = 0;
      for (let i = steps.length - 1; i >= 0; i--) {
        if ((parseInt(steps[i].year, 10) || 9999) <= y) { pos = i + 1; break; }
      }
      const st = { title: it.m.title, year: String(it.m.year || ""), slug: it.slug, type: it.m.anime_type || (it.m.is_movie ? "MOVIE" : "TV") };
      if (it.m.episodes) st.episodes = it.m.episodes;
      steps.splice(pos, 0, st);

    });
    steps.forEach(function(s, i) { s.order = i + 1; });
    const ng = { is_standalone: false, steps: steps };
    steps.forEach(function(s) { map.set(s.slug, ng); });
  });
  _syncCache = { g: guides, n: catalog.length, map: map };
  return map;
}
function lookupGuide(guides, catalog, slug) {
  const m = buildSyncMap(guides, catalog);
  return m.get(slug) || (guides && guides[slug]) || null;
}
export async function loadWatchOrderGuide(seed, catalog, onSelectTitle) {
  if (!seed || !seed.title) return;
  const slug = slugifyTitle(seed.title + "_" + (seed.year || ""));
  const guides = await loadStaticGuides();
  const hit = lookupGuide(guides, catalog, slug);
  renderWatchOrderUI(hit || { is_standalone: true, steps: [] }, seed, catalog, onSelectTitle);
}
export async function getFranchiseItems(seed, catalog) {
  if (!seed || !seed.title) return [];

  const guides = await loadStaticGuides();
  const hit = lookupGuide(guides, catalog, slugifyTitle(seed.title + "_" + (seed.year || "")));
  const steps = (hit && Array.isArray(hit.steps)) ? hit.steps : [];
  if (!hit || hit.is_standalone || steps.length < 2) return [];
  const lookup = buildCatalogLookup(catalog);
  const out = [], seen = new Set();
  steps.forEach(function(st) {
    const m = findCatalogItem(st, lookup);
    if (!m || !m.title) return;
    const k = m.title.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push(m);
  });
  return out;
}


function __loadBothGuides(){ return Promise.all([fetch('./data/guides.json?v=6').then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; }), fetch('./data/guides_extra.json?v=2').then(function(r){ return r.ok ? r.json() : []; }).catch(function(){ return []; })]).then(function(res){ var base = res[0] || {}; var extra = res[1] || []; if (Array.isArray(extra)) { extra.forEach(function(g){ if (!g || !Array.isArray(g.steps)) return; g.steps.forEach(function(st){ if (st && st.slug) base[st.slug] = g; }); }); } return base; }); }