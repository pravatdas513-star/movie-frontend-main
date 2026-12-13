let staticGuidesPromise = null;
function loadStaticGuides() {
  if (!staticGuidesPromise) {
    staticGuidesPromise = fetch("./data/guides.json").then(function(r){ return r.ok ? r.json() : {}; }).catch(function(){ return {}; });
  }
  return staticGuidesPromise;
}
function slugifyTitle(t) {
  return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 90) || "untitled";
}
function normText(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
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
function renderWatchOrderUI(guide, seed) {
  const bodyEl = document.getElementById("watchOrderBody");
  const badgeEl = document.getElementById("watchOrderBadge");
  if (!bodyEl) return;
  bodyEl.textContent = "";
  const steps = (guide && Array.isArray(guide.steps)) ? guide.steps : [];
  const yrStr = seed && seed.year ? String(seed.year) : "";
  const kindLabel = seed && seed.is_movie ? "Movie" : "Series";
  if (!guide || guide.is_standalone || steps.length <= 1) {
    if (badgeEl) badgeEl.textContent = "Standalone";
    const wrap = document.createElement("div");
    wrap.className = "guide-standalone";
    const sp = document.createElement("span");
    sp.textContent = yrStr ? (kindLabel + " - " + yrStr) : kindLabel;
    wrap.appendChild(sp);
    bodyEl.appendChild(wrap);
    return;
  }
  if (badgeEl) badgeEl.textContent = steps.length + " Parts";
  const INITIAL_LIMIT = 5, STEP_INC = 10;
  let visibleCount = INITIAL_LIMIT;
  const tl = document.createElement("div");
  tl.className = "guide-timeline";
  const btnWrap = document.createElement("div");
  btnWrap.style.cssText = "display:flex;gap:8px;margin-top:10px;justify-content:center;";
  function paint() {
    tl.textContent = "";
    btnWrap.textContent = "";
    steps.slice(0, visibleCount).forEach(function(st, idx) {
      const cur = seed ? isCurrentStep(st, seed) : false;
      const row = document.createElement("div");
      row.className = "guide-step" + (cur ? " is-current" : "");
      row.style.borderRadius = "10px";
      if (cur) {
        row.style.background = "rgba(6,193,73,0.14)";
        row.style.border = "1px solid rgba(6,193,73,0.65)";
        row.style.padding = "8px 10px";
      } else {
        row.style.padding = "6px 10px";
      }
      const num = document.createElement("div");
      num.className = "guide-num";
      num.textContent = String(st.order || (idx + 1));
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
      const metaTxt = formatMetaBadge(st);
      if (metaTxt) {
        const epEl = document.createElement("span");
        epEl.className = "guide-ep-badge";
        epEl.textContent = metaTxt;
        epEl.style.cssText = "font-size:10px;font-weight:600;color:#cbd5e1;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);padding:1px 7px;border-radius:999px;white-space:nowrap;";
        top.appendChild(epEl);
      }
      if (cur) {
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
      moreBtn.onclick = function() { visibleCount = Math.min(steps.length, visibleCount + STEP_INC); paint(); };
      btnWrap.appendChild(moreBtn);
    }
    if (visibleCount > INITIAL_LIMIT) {
      const lessBtn = document.createElement("button");
      lessBtn.type = "button";
      lessBtn.className = "guide-show-less";
      lessBtn.textContent = "Show Less";
      lessBtn.style.cssText = "cursor:pointer;font-size:12px;font-weight:600;color:#94a3b8;background:transparent;border:1px solid rgba(255,255,255,0.12);padding:6px 12px;border-radius:999px;";
      lessBtn.onclick = function() { visibleCount = INITIAL_LIMIT; paint(); };
      btnWrap.appendChild(lessBtn);
    }
  }
  bodyEl.appendChild(tl);
  bodyEl.appendChild(btnWrap);
  paint();
}
export async function loadWatchOrderGuide(seed) {
  if (!seed || !seed.title) return;
  const slug = slugifyTitle(seed.title + "_" + (seed.year || ""));
  const guides = await loadStaticGuides();
  const hit = guides && guides[slug];
  renderWatchOrderUI(hit || { is_standalone: true, steps: [] }, seed);
}
