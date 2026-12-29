import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { allowedHttpsUrl, buildDiscoveryQueries, normalizeSearxngResults, scoreSearchEvidence, sourceHost } from "../_shared/market-discovery.mjs";

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

function readVerifiedClaims(req: Request): Record<string, unknown> | null {
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\\s+(.+)$/i)?.[1] ?? "";
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

async function database(path: string, serviceKey: string, init: RequestInit = {}) {
  const base = Deno.env.get("SUPABASE_URL") ?? "";
  const response = await fetch(new URL("/rest/v1/" + path, base), {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "content-type": "application/json",
      Accept: "application/json",
      ...(init.headers as Record<string, string> ?? {}),
    },
    signal: AbortSignal.timeout(25000),
  });
  const raw = await response.text();
  let payload: any = null;
  try { payload = raw ? JSON.parse(raw) : null; } catch { /* handled below */ }
  if (!response.ok) throw new Error(`database_http_${response.status}`);
  return payload;
}

async function searchMarketWorker(query: string, host: string, endpoint: string, count: number, countryCode: string, segment: string, region: string) {
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.hostname !== "modern-chemistry-market-search.jolfaeimasih.workers.dev" || url.username || url.password || url.search || url.hash) {
    throw new Error("market_search_worker_url_invalid");
  }
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ host, query, count, country_code: countryCode, segment, region }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`search_provider_http_${response.status}`);
  const payload = await response.json();
  if (payload?.ok !== true) throw new Error("search_provider_response_invalid");
  return normalizeSearxngResults(payload).slice(0, count);
}

async function finish(serviceKey: string, taskId: string, runId: string, succeeded: boolean, output: Record<string, unknown>, failureCode: string | null = null) {
  await database("rpc/finish_market_discovery_task", serviceKey, {
    method: "POST",
    body: JSON.stringify({
      target_task_id: taskId,
      target_run_id: runId,
      succeeded,
      output,
      failure_code: failureCode,
      failure_message: failureCode ? "Market discovery worker could not complete this task. Review worker configuration and logs." : null,
    }),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  // Supabase validates the JWT at the Edge gateway (verify_jwt=true).
  // This additional check restricts execution to users with the admin app role.
  const claims = readVerifiedClaims(req);
  if (!claims) return json({ ok: false, error: "unauthorized" }, 401);
  const appMetadata = claims.app_metadata as Record<string, unknown> | undefined;
  if (appMetadata?.role !== "admin") return json({ ok: false, error: "forbidden" }, 403);

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY") ?? "";
  const marketSearchWorkerUrl = Deno.env.get("MARKET_SEARCH_WORKER_URL")
    ?? "https://modern-chemistry-market-search.jolfaeimasih.workers.dev";
  if (!Deno.env.get("SUPABASE_URL") || !serviceKey) {
    return json({ ok: false, error: "worker_configuration_incomplete", required: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] }, 503);
  }
  try {
    const endpoint = new URL(marketSearchWorkerUrl);
    if (endpoint.protocol !== "https:" || endpoint.hostname !== "modern-chemistry-market-search.jolfaeimasih.workers.dev" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new Error("invalid");
  } catch {
    return json({ ok: false, error: "market_search_worker_url_invalid" }, 503);
  }

  let task: any;
  try {
    const activeSources = await database("ai_market_sources?select=source_key&enabled=eq.true", serviceKey);
    if (!Array.isArray(activeSources) || activeSources.length === 0) {
      return json({ ok: false, error: "market_source_registry_empty" }, 409);
    }
    task = await database("rpc/claim_market_discovery_task", serviceKey, { method: "POST", body: "{}" });
  } catch {
    return json({ ok: false, error: "task_claim_failed" }, 500);
  }
  if (!task?.id || !task?.run_id) return json({ ok: true, idle: true, processed: 0 });

  const taskId = String(task.id);
  const runId = String(task.run_id);
  try {
    const input = task.input_payload ?? {};
    const countryCode = String(input.country_code ?? "IR").trim().toUpperCase();
    const region = String(input.region ?? "").trim().slice(0, 120);
    const segment = String(input.target_segment ?? "all");
    const allowedSegments = ["laboratories", "universities", "industrial_qc", "schools", "medical_labs", "all"];
    if (!/^[A-Z]{2}$/.test(countryCode) || !allowedSegments.includes(segment)) throw new Error("invalid_task_input");

    const sources = await database(
      `ai_market_sources?select=source_key,display_name,base_url,country_code,target_segments,trust_weight&enabled=eq.true&country_code=eq.${countryCode}`,
      serviceKey,
    );
    const eligibleSources = (Array.isArray(sources) ? sources : []).filter((source: any) =>
      Array.isArray(source.target_segments) &&
      (source.target_segments.length === 0 || source.target_segments.includes("all") || source.target_segments.includes(segment)) &&
      sourceHost(source.base_url),
    ).slice(0, 10);
    if (!eligibleSources.length) throw new Error("market_source_registry_empty");

    const keywords = Array.isArray(input.keywords) ? input.keywords.map((x: unknown) => String(x).trim()).filter(Boolean).slice(0, 20) : [];
    const productCategories = Array.isArray(input.product_categories) ? input.product_categories.map((x: unknown) => String(x).trim()).filter(Boolean).slice(0, 20) : [];
    const queries = buildDiscoveryQueries({ keywords, productCategories, region, segment });
    if (!queries.length) throw new Error("market_discovery_query_empty");
    const maxResults = Math.max(5, Math.min(100, Number.isInteger(input.max_results) ? input.max_results : 25));
    const seen = new Set<string>();
    const saved: Array<Record<string, unknown>> = [];

    for (const source of eligibleSources) {
      if (saved.length >= maxResults) break;
      const host = sourceHost(source.base_url);
      if (!host) continue;
      for (const query of queries) {
        if (saved.length >= maxResults) break;
        const results = await searchMarketWorker(query, host, marketSearchWorkerUrl, Math.min(20, maxResults - saved.length), countryCode, segment, region);
        for (const result of results) {
          if (saved.length >= maxResults) break;
          const safeUrl = allowedHttpsUrl(result?.url, [host]);
          const title = typeof result?.title === "string" ? result.title.trim().slice(0, 500) : "";
          const snippet = typeof result?.description === "string" ? result.description.trim().slice(0, 4000) : "";
          if (!safeUrl || !title || !snippet || seen.has(safeUrl)) continue;
          seen.add(safeUrl);

          const score = scoreSearchEvidence({
            title, snippet, keywords, productCategories, segment,
            trustWeight: Number(source.trust_weight ?? 0.5),
          });
          const researchRows = await database("ai_market_research", serviceKey, {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify([{
              task_id: taskId,
              country_code: countryCode,
              region: region || null,
              target_segment: segment,
              entity_name: title,
              source_url: safeUrl,
              source_name: source.display_name,
              findings: snippet,
              demand_signals: {
                matched_keywords: score.matchedKeywords,
                matched_product_categories: score.matchedCategories,
                matched_segment_terms: score.matchedSegmentTerms,
                scoring_reasons: score.reasons,
                fit_level: score.fitLevel,
                potential_needs: score.potentialNeeds,
                recommended_next_step: score.recommendedNextStep,
                outbound_contact_allowed: false,
                crm_auto_create: false,
              },
              product_categories: productCategories,
              confidence: score.confidence,
              verification_status: "unverified",
              created_by_agent: "market_intelligence",
            }]),
          });
          const researchId = researchRows?.[0]?.id;
          if (!researchId) throw new Error("market_research_insert_failed");

          await database("ai_market_evidence", serviceKey, {
            method: "POST",
            body: JSON.stringify([{
              research_id: researchId,
              task_id: taskId,
              source_key: source.source_key,
              source_url: safeUrl,
              source_domain: new URL(safeUrl).hostname,
              title,
              snippet,
              relevance_score: score.confidence,
              evidence_metadata: {
                search_provider: "cloudflare_open_data",
                matched_keywords: score.matchedKeywords,
                matched_product_categories: score.matchedCategories,
                source_trust_weight: Number(source.trust_weight ?? 0.5),
              },
            }]),
          });
          saved.push({ research_id: researchId, title, source_url: safeUrl, confidence: score.confidence, verification_status: "unverified" });
        }
      }
    }

    const output = {
      provider: "cloudflare_open_data",
      processed_at: new Date().toISOString(),
      result_count: saved.length,
      source_count: eligibleSources.length,
      query_count: queries.length,
      research_ids: saved.map((item) => item.research_id),
      review_required: true,
      outbound_contact_allowed: false,
      crm_auto_create: false,
      results: saved,
    };
    await finish(serviceKey, taskId, runId, true, output);
    return json({ ok: true, task_id: taskId, processed: saved.length, review_required: true });
  } catch (error) {
    const code = error instanceof Error ? error.message : "market_discovery_failed";
    try { await finish(serviceKey, taskId, runId, false, { partial_results_retained: true }, code); } catch { /* preserve original failure */ }
    const status = code === "market_source_registry_empty" ? 409 : 500;
    return json({ ok: false, task_id: taskId, error: code }, status);
  }
});
