/**
 * Sync minimal mobile prefs (units, rest, equipment, bar weights).
 * Auth: Bearer required.
 */
import { NextRequest, NextResponse } from 'next/server';
import { withApiLogging } from '@/lib/api/withApiLogging';
import { rateLimitAsync } from '@/lib/rateLimit';
import { clientIp } from '@/lib/clientIp';
import { bearerAccessToken, hasMobileAppAccess } from '@/lib/mobileAccess';
import { mobileSyncPrefsPushBodySchema, parseJsonBody } from '@/lib/apiSchemas';
import { rejectOversizedBody } from '@/lib/requestBodyLimit';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

type RequireUserResult =
  | { error: NextResponse }
  | { supabase: SupabaseClient; user: User };

async function requireUser(request: NextRequest): Promise<RequireUserResult> {
  const token = bearerAccessToken(request);
  if (!token || !(await hasMobileAppAccess(request))) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return { error: NextResponse.json({ error: 'Unconfigured' }, { status: 503 }) };
  }
  const supabase = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser(token);
  if (!user) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  return { supabase, user };
}

export const POST = withApiLogging('mobile/sync/prefs', async (request: NextRequest) => {
  const oversized = rejectOversizedBody(request);
  if (oversized) return oversized;

  const ip = clientIp(request);
  const limited = await rateLimitAsync(`mobile-sync-prefs-push:${ip}`, 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfterSec ?? 60) } },
    );
  }

  const auth = await requireUser(request);
  if ('error' in auth) return auth.error;
  const { supabase, user } = auth;

  const raw = await request.json().catch(() => null);
  const parsed = parseJsonBody(mobileSyncPrefsPushBodySchema, raw);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const p = parsed.data.prefs;
  const now = new Date().toISOString();
  const row = {
    user_id: user.id,
    weight_unit: p.weightUnit,
    default_rest_seconds: p.defaultRestSeconds,
    equipment: p.equipment,
    bar_weight_kg: p.barWeightKg,
    bar_weight_lb: p.barWeightLb,
    revision: p.revision,
    updated_at: p.updatedAt ?? now,
  };
  const prefs = supabase.from('mobile_user_prefs');
  const inserted = await prefs.upsert(row, { onConflict: 'user_id', ignoreDuplicates: true })
    .select('revision').maybeSingle();
  const updated = !inserted.error && !inserted.data
    ? await prefs.update(row).eq('user_id', user.id).lt('revision', p.revision).select('revision').maybeSingle()
    : inserted;
  const existing = !updated.error && !updated.data
    ? await prefs.select('revision').eq('user_id', user.id).maybeSingle()
    : updated;
  if (existing.error || !existing.data) {
    /*
     * `.211` — an opaque code, not the database's own words.
     *
     * These returned `error.message` from a Supabase failure straight to the
     * client, which leaks table names, column names and constraint identifiers
     * — a free schema map for anyone probing the mobile sync surface. The
     * detail still reaches the server log, where the person debugging it is.
     */
    console.error('[mobile/sync] %s', existing.error?.message ?? 'prefs row missing');
    return NextResponse.json({ error: 'sync_failed' }, { status: 500 });
  }
  return NextResponse.json({
    ok: true,
    ...(!updated.data ? { skipped: true } : {}),
    revision: existing.data.revision,
  });
});

export const GET = withApiLogging('mobile/sync/prefs', async (request: NextRequest) => {
  const ip = clientIp(request);
  const limited = await rateLimitAsync(`mobile-sync-prefs-pull:${ip}`, 60, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfterSec ?? 60) } },
    );
  }

  const auth = await requireUser(request);
  if ('error' in auth) return auth.error;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from('mobile_user_prefs')
    .select(
      'weight_unit, default_rest_seconds, equipment, bar_weight_kg, bar_weight_lb, revision, updated_at',
    )
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    /*
     * `.211` — an opaque code, not the database's own words.
     *
     * These returned `error.message` from a Supabase failure straight to the
     * client, which leaks table names, column names and constraint identifiers
     * — a free schema map for anyone probing the mobile sync surface. The
     * detail still reaches the server log, where the person debugging it is.
     */
    console.error('[mobile/sync] %s', error.message);
    return NextResponse.json({ error: 'sync_failed' }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ prefs: null });
  }
  return NextResponse.json({
    prefs: {
      weightUnit: data.weight_unit,
      defaultRestSeconds: data.default_rest_seconds,
      equipment: data.equipment,
      barWeightKg: data.bar_weight_kg,
      barWeightLb: data.bar_weight_lb,
      revision: data.revision,
      updatedAt: data.updated_at,
    },
  });
});
