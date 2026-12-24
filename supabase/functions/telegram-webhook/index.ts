// Telegram inbound webhook foundation.
// This first-stage handler validates the webhook and acknowledges updates only.
// It deliberately does not send Telegram messages, create orders, or write to the database.

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const webhookSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET");

  if (!botToken || !webhookSecret) {
    return json({ ok: false, error: "telegram_secrets_not_configured" }, 503);
  }

  const suppliedSecret = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!constantTimeEqual(suppliedSecret, webhookSecret)) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }

  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > 1_000_000) {
    return json({ ok: false, error: "payload_too_large" }, 413);
  }

  let update: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 1_000_000) {
      return json({ ok: false, error: "payload_too_large" }, 413);
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ ok: false, error: "invalid_update" }, 400);
    }
    update = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const updateId = update.update_id;
  if (!Number.isSafeInteger(updateId)) {
    return json({ ok: false, error: "missing_update_id" }, 400);
  }

  // Dry-run foundation: acknowledge only. Message processing and persistence
  // will be added after the order-intake workflow and permissions are approved.
  return json({
    ok: true,
    mode: "dry_run",
    accepted: true,
    update_id: updateId,
  });
});
