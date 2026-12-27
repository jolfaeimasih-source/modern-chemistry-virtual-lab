import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const STORE_BASE = "https://modernshimiespadan.ir";
const SOURCE_KEY = "modern_shimi_spadana";
const PAGE_SIZE = 1000;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

function rowsFrom(payload: any): any[] {
  const candidates = [payload?.data?.data, payload?.data?.results, payload?.data?.items, payload?.data, payload?.results, payload?.items];
  return candidates.find(Array.isArray) ?? [];
}
function paginationFrom(payload: any): any {
  return payload?.data?.pagination ?? payload?.pagination ?? payload?.meta?.pagination ?? payload?.meta ?? null;
}
function textValue(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const result = String(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return result || null;
}
function productId(p: any): string | null {
  const id = p?.id ?? p?.product_id ?? p?.uuid ?? p?.sku;
  return id === null || id === undefined || String(id).trim() === "" ? null : String(id);
}
function productUrl(p: any): string | null {
  const candidate = p?.url ?? p?.product_url ?? p?.permalink;
  if (typeof candidate === "string") {
    try {
      const u = new URL(candidate, STORE_BASE);
      if (u.protocol === "https:" && u.hostname === new URL(STORE_BASE).hostname) return u.toString();
    } catch { /* ignore invalid vendor URL */ }
  }
  const slug = textValue(p?.slug);
  return slug ? new URL("/" + slug.replace(/^\/+/, ""), STORE_BASE).toString() : null;
}
function normalize(p: any, variants: any[]) {
  const id = productId(p);
  if (!id) return null;
  const sku = textValue(p?.sku ?? p?.code);
  const title = textValue(p?.name ?? p?.title ?? p?.product_name);
  if (!title) return null;
  const rawPrice = p?.price ?? p?.regular_price ?? p?.sale_price ?? null;
  const numericPrice = rawPrice === null || rawPrice === undefined || rawPrice === "" ? null : Number(String(rawPrice).replace(/,/g, ""));
  const image = p?.image_url ?? p?.image ?? p?.thumbnail ?? p?.featured_image;
  const imageUrl = typeof image === "string" ? image : image?.url ?? image?.src ?? null;
  const category = Array.isArray(p?.categories) ? p.categories.map((x: any) => textValue(x?.name ?? x)).filter(Boolean).join("، ") : textValue(p?.category?.name ?? p?.category);
  const productVariants = variants.filter((v) => {
    const relation = v?.product_id ?? v?.product?.id ?? v?.product ?? v?.parent_id;
    return relation !== undefined && relation !== null && String(relation) === String(p?.id ?? p?.product_id);
  });
  return {
    source_key: SOURCE_KEY, external_id: id, title, slug: textValue(p?.slug),
    description: textValue(p?.description ?? p?.short_description), sku,
    brand: textValue(typeof p?.brand === "object" ? p.brand?.name : p?.brand),
    category, price_amount: Number.isFinite(numericPrice) ? numericPrice : null,
    price_currency: textValue(p?.currency ?? p?.price_currency),
    price_unit: textValue(p?.unit ?? p?.price_unit),
    availability: textValue(p?.availability ?? p?.stock_status),
    image_url: textValue(imageUrl), product_url: productUrl(p),
    has_variants: p?.has_variants === true || productVariants.length > 0,
    variants: productVariants, raw_payload: p,
  };
}
async function readApi(path: string, apiKey: string, page: number) {
  const url = new URL(path, STORE_BASE);
  url.searchParams.set("page", String(page));
  url.searchParams.set("page_size", String(PAGE_SIZE));
  const response = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Api-Key ${apiKey}`, Accept: "application/json" },
    signal: AbortSignal.timeout(30000),
  });
  const raw = await response.text();
  let payload: any;
  try { payload = JSON.parse(raw); } catch { throw new Error(`store_api_invalid_json_${response.status}`); }
  if (!response.ok) throw new Error(`store_api_http_${response.status}`);
  return { payload, rows: rowsFrom(payload), pagination: paginationFrom(payload) };
}
function pageCount(meta: any, current: number, rows: any[]): number {
  const total = Number(meta?.total_pages ?? meta?.last_page ?? meta?.pages ?? 0);
  if (Number.isFinite(total) && total > 0) return Math.max(current, Math.min(20, total));
  const next = meta?.next ?? meta?.next_page ?? meta?.has_next;
  if (next === false || next === null) return current;
  return rows.length >= PAGE_SIZE ? Math.min(20, current + 1) : current;
}
async function db(path: string, key: string, init: RequestInit = {}) {
  const headers: Record<string,string> = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers as Record<string,string> ?? {}) };
  const response = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/" + path, { ...init, headers });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
  if (!response.ok) throw new Error(`database_http_${response.status}`);
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  const auth = req.headers.get("Authorization") ?? "";
  const jwt = auth.replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ ok: false, error: "user_session_required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY") ?? "";
  const apiKey = Deno.env.get("MIKSIN_API_KEY") ?? "";
  if (!supabaseUrl || !anonKey || !serviceKey || !apiKey) return json({ ok: false, error: "server_secret_missing", required: ["MIKSIN_API_KEY"] }, 503);

  const authResponse = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` } });
  if (!authResponse.ok) return json({ ok: false, error: "invalid_user_session" }, 401);
  const user = await authResponse.json();
  const role = String(user?.app_metadata?.role ?? "").toLowerCase();
  if (!["admin", "super_admin", "general_manager", "مدیر کل"].includes(role)) return json({ ok: false, error: "admin_role_required" }, 403);

  let body: any;
  try { body = await req.json(); } catch { return json({ ok: false, error: "invalid_json" }, 400); }
  const maxPages = Math.max(1, Math.min(20, Number.isInteger(body?.max_pages) ? body.max_pages : 5));
  const runRows = await db("store_catalog_sync_runs", serviceKey, { method: "POST", body: JSON.stringify([{ requested_by: user.id, status: "running" }]) });
  const runId = runRows?.[0]?.id;
  if (!runId) return json({ ok: false, error: "sync_run_not_created" }, 500);

  try {
    let products: any[] = [];
    let pagesFetched = 0;
    for (let page = 1; page <= maxPages; page++) {
      const result = await readApi("/api/v4/products/", apiKey, page);
      products.push(...result.rows);
      pagesFetched = page;
      if (page >= pageCount(result.pagination, page, result.rows) || result.rows.length === 0) break;
    }

    let variants: any[] = [];
    try {
      const variantResult = await readApi("/api/v4/product-variants/", apiKey, 1);
      variants = variantResult.rows;
    } catch (error) {
      // Product sync remains useful if the optional variants endpoint is unavailable.
      console.warn("Store variants were not imported", String(error));
    }

    const normalized = products.map((p) => normalize(p, variants)).filter(Boolean);
    let upserted = 0;
    for (let offset = 0; offset < normalized.length; offset += 100) {
      const batch = normalized.slice(offset, offset + 100);
      const response = await db("store_catalog_items?on_conflict=source_key,external_id", serviceKey, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify(batch),
      });
      upserted += Array.isArray(response) ? response.length : 0;
    }
    const warnings = products.length !== normalized.length ? [`skipped_products_without_stable_id_or_title:${products.length - normalized.length}`] : [];
    await db("store_catalog_sync_runs?id=eq." + encodeURIComponent(runId), serviceKey, {
      method: "PATCH",
      body: JSON.stringify({ status: warnings.length ? "completed_with_warnings" : "completed", pages_fetched: pagesFetched, products_received: products.length, products_upserted: upserted, variants_received: variants.length, error_summary: warnings, completed_at: new Date().toISOString() }),
    });
    return json({ ok: true, run_id: runId, status: warnings.length ? "completed_with_warnings" : "completed", pages_fetched: pagesFetched, products_received: products.length, products_upserted: upserted, variants_received: variants.length, store_writes: 0, read_only: true });
  } catch (error) {
    const message = String(error).slice(0, 240);
    await db("store_catalog_sync_runs?id=eq." + encodeURIComponent(runId), serviceKey, {
      method: "PATCH", body: JSON.stringify({ status: "failed", error_summary: [message], completed_at: new Date().toISOString() }),
    }).catch(() => null);
    console.error("Store catalog sync failed", message);
    return json({ ok: false, error: "store_catalog_sync_failed", run_id: runId, detail: message, store_writes: 0 }, 502);
  }
});
