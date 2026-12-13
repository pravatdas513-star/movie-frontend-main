const GQL_URL = "https://apis.justwatch.com/graphql";
const QUERY = "query GetSearchTitles($searchQuery: String!, $country: Country!, $language: Language!) { popularTitles(country: $country, filter: { searchQuery: $searchQuery }, first: 5) { edges { node { content(country: $country, language: $language) { title originalReleaseYear } offers(country: $country, platform: WEB) { monetizationType package { clearName } } } } } }";
function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
async function queryCountry(title, year, country) {
  const res = await fetch(GQL_URL, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36" }, body: JSON.stringify({ operationName: "GetSearchTitles", variables: { searchQuery: title, country, language: "en" }, query: QUERY }) });
  if (!res.ok) return null;
  const json = await res.json();
  const edges = (json && json.data && json.data.popularTitles && json.data.popularTitles.edges) || [];
  const target = norm(title);
  const yTarget = /^\d{4}$/.test(String(year || "")) ? Number(year) : null;
  let best = null;
  for (const edge of edges) {
    const node = (edge && edge.node) || {};
    const c = node.content || {};
    if (norm(c.title) !== target) continue;
    const y = Number(c.originalReleaseYear) || null;
    if (yTarget && y && Math.abs(y - yTarget) > 1) continue;
    best = node; break;
  }
  if (!best) return null;
  const freeSet = new Set(), paidSet = new Set();
  for (const o of (best.offers || [])) {
    const name = String((o && o.package && o.package.clearName) || "").trim();
    if (!name) continue;
    const m = String(o.monetizationType || "").toUpperCase();
    if (m === "FREE" || m === "ADS") freeSet.add(name); else paidSet.add(name);
  }
  return { country, providers: { free: [...freeSet].map(name => ({ name })), stream: [...paidSet].filter(n => !freeSet.has(n)).map(name => ({ name })) } };
}
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const title = (url.searchParams.get("title") || "").trim();
  const year = (url.searchParams.get("year") || "").trim();
  const country = (url.searchParams.get("country") || "IN").toUpperCase();
  if (!title) return new Response(JSON.stringify({ error: "Missing title" }), { status: 400, headers: { "Content-Type": "application/json" } });
  let data = await queryCountry(title, year, country);
  if (!data || (!data.providers.free.length && !data.providers.stream.length)) {
    const fb = country === "IN" ? await queryCountry(title, year, "US") : null;
    if (fb && (fb.providers.free.length || fb.providers.stream.length)) data = fb;
  }
  const out = data || { country, providers: { free: [], stream: [] } };
  return new Response(JSON.stringify(out), { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" } });
}