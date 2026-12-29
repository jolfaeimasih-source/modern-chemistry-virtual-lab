const ALLOWED_HOSTS = new Set(["ror.org", "openalex.org"]);
const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "cache-control": "no-store",
};

const SEGMENT_TERMS = {
  universities: { ror: "university", openalex: "university" },
  laboratories: { ror: "laboratory", openalex: "research" },
  industrial_qc: { ror: "company", openalex: "industry" },
  schools: { ror: "school", openalex: "school" },
  medical_labs: { ror: "healthcare", openalex: "medical" },
  all: { ror: "research", openalex: "research" },
};

function json(body, status = 200, extraHeaders = {}) {
  return Response.json(body, { status, headers: { ...CORS_HEADERS, ...extraHeaders } });
}

function cleanText(value, max = 1200) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function rorName(record) {
  const names = Array.isArray(record.names) ? record.names : [];
  return cleanText(
    names.find((name) => Array.isArray(name.types) && name.types.includes("ror_display"))?.value
      || names.find((name) => String(name.lang || "").toLowerCase().startsWith("fa"))?.value
      || names.find((name) => Array.isArray(name.types) && name.types.includes("label"))?.value
      || names[0]?.value,
    500,
  );
}

function rorSnippet(record) {
  const location = record.locations?.[0]?.geonames_details ?? {};
  const website = record.links?.find((link) => link.type === "website")?.value ?? "";
  const parts = [
    Array.isArray(record.types) && record.types.length ? "Types: " + record.types.join(", ") : "",
    [location.name, location.country_name].filter(Boolean).join(", "),
    website ? "Website: " + website : "",
    Array.isArray(record.domains) && record.domains.length ? "Domains: " + record.domains.join(", ") : "",
    record.established ? "Established: " + record.established : "",
  ].filter(Boolean);
  return cleanText(parts.join(" | "), 4000);
}

async function fetchJson(url, timeoutMs = 10000) {
  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      "user-agent": "ModernChemistryVirtualLab/1.0 (public research discovery)",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error("upstream_http_" + response.status);
  return response.json();
}

async function searchRor(countryCode, segment, count) {
  const term = SEGMENT_TERMS[segment]?.ror ?? SEGMENT_TERMS.all.ror;
  const url = new URL("https://api.ror.org/v2/organizations");
  url.searchParams.set("query", term);
  url.searchParams.set("filter", "country.country_code:" + countryCode);
  url.searchParams.set("page_size", String(Math.min(50, Math.max(5, count))));
  const payload = await fetchJson(url, 10000);
  const items = Array.isArray(payload.items) ? payload.items : [];
  const allowedTypes = {
    universities: new Set(["education", "facility", "government", "nonprofit"]),
    laboratories: new Set(["facility", "healthcare", "education", "government", "nonprofit", "company"]),
    industrial_qc: new Set(["company", "facility", "government"]),
    schools: new Set(["education", "government", "nonprofit"]),
    medical_labs: new Set(["healthcare", "facility", "education"]),
    all: null,
  }[segment] ?? null;

  return items
    .filter((item) => !allowedTypes || (Array.isArray(item.types) && item.types.some((type) => allowedTypes.has(type))))
    .map((item) => ({
      title: rorName(item),
      url: typeof item.id === "string" ? item.id : "",
      content: rorSnippet(item),
    }))
    .filter((item) => item.title && item.url && item.content)
    .slice(0, count);
}

async function searchOpenAlex(countryCode, segment, count) {
  const term = SEGMENT_TERMS[segment]?.openalex ?? SEGMENT_TERMS.all.openalex;
  const url = new URL("https://api.openalex.org/institutions");
  url.searchParams.set("filter", "country_code:" + countryCode);
  url.searchParams.set("search", term);
  url.searchParams.set("per-page", String(Math.min(50, Math.max(5, count))));
  url.searchParams.set("select", "id,display_name,homepage_url,ror,works_count,cited_by_count,type,country_code");
  const payload = await fetchJson(url, 10000);
  const items = Array.isArray(payload.results) ? payload.results : [];
  return items.map((item) => ({
    title: cleanText(item.display_name, 500),
    url: typeof item.id === "string" ? item.id : "",
    content: cleanText([
      item.type ? "Type: " + item.type : "",
      item.homepage_url ? "Website: " + item.homepage_url : "",
      item.works_count != null ? "Research outputs: " + item.works_count : "",
      item.cited_by_count != null ? "Citations: " + item.cited_by_count : "",
      item.ror ? "ROR: " + item.ror : "",
      "Country: " + countryCode,
    ].filter(Boolean).join(" | "), 4000),
  })).filter((item) => item.title && item.url && item.content).slice(0, count);
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
    if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "invalid_json" }, 400);
    }

    const host = cleanText(body.host, 100).toLowerCase();
    const countryCode = cleanText(body.country_code || "IR", 2).toUpperCase();
    const segment = cleanText(body.segment || "all", 40);
    const count = Math.max(1, Math.min(20, Number(body.count) || 10));
    const query = cleanText(body.query, 400);

    if (!ALLOWED_HOSTS.has(host) || !/^[A-Z]{2}$/.test(countryCode) || !SEGMENT_TERMS[segment] || !query) {
      return json({ ok: false, error: "invalid_search_scope" }, 400);
    }

    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const rateKey = new Request("https://rate-limit.internal/" + encodeURIComponent(ip));
    const cachedRate = await caches.default.match(rateKey);
    const currentRate = cachedRate ? Number(await cachedRate.text()) : 0;
    if (currentRate >= 30) return json({ ok: false, error: "rate_limited" }, 429);
    ctx.waitUntil(caches.default.put(rateKey, new Response(String(currentRate + 1), {
      headers: { "cache-control": "max-age=60" },
    })));

    const cacheKey = new Request("https://market-cache.internal/" + encodeURIComponent([host, countryCode, segment].join("|")));
    const cached = await caches.default.match(cacheKey);
    if (cached) {
      const payload = await cached.json();
      payload.query = query;
      return json(payload, 200, { "x-market-search-cache": "hit" });
    }

    try {
      const results = host === "ror.org"
        ? await searchRor(countryCode, segment, count)
        : await searchOpenAlex(countryCode, segment, count);
      const payload = {
        ok: true,
        provider: host === "ror.org" ? "ror_api" : "openalex_api",
        query,
        country_code: countryCode,
        segment,
        results,
      };
      const cacheSeconds = host === "ror.org" ? 86400 : 21600;
      ctx.waitUntil(caches.default.put(cacheKey, new Response(JSON.stringify(payload), {
        headers: { "content-type": "application/json", "cache-control": "max-age=" + cacheSeconds },
      })));
      return json(payload, 200, { "x-market-search-cache": "miss" });
    } catch (error) {
      const code = error instanceof Error ? error.message : "search_provider_failed";
      return json({ ok: false, error: code }, 502);
    }
  },
};
