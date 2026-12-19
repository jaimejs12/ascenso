import { NextResponse, type NextRequest } from "next/server";
import { withDefaultHabits } from "@/lib/game/defaults";
import { computeGame, indexCompletions } from "@/lib/game/engine";
import { DEFAULT_PLAN, parsePlan, type Plan } from "@/lib/plan";
import { movesFrom, withMoves } from "@/lib/plan/moves";
import { buildBodyReminder, buildReminder } from "@/lib/push/reminder";
import { pushConfigured, sendPush, type StoredSubscription } from "@/lib/push/server";
import { completionFromRow, habitFromRow } from "@/lib/store/mappers";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { asDayKey, madridDay } from "@/lib/time/madrid";

/**
 * Recordatorio de la noche (Vercel Cron, una vez al día ~21:00 en invierno).
 * Solo avisa a quien tiene el día sin cumplir. Protegido con CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const sb = supabaseAdmin();
  if (!sb || !pushConfigured()) return NextResponse.json({ error: "Push sin configurar" }, { status: 503 });

  const { data: subs, error } = await sb.from("push_subscriptions").select("endpoint, p256dh, auth, user_id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const byUser = new Map<string, StoredSubscription[]>();
  for (const s of subs ?? []) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  const today = madridDay();
  const results: Array<{ user: string; sent: number; skipped?: string }> = [];
  for (const [userId, list] of byUser) {
    const [profile, habits, plan, comps] = await Promise.all([
      sb.from("profiles").select("start_day").eq("user_id", userId).maybeSingle(),
      sb.from("habits").select("*").eq("user_id", userId).order("sort"),
      sb.from("plans").select("data").eq("user_id", userId).maybeSingle(),
      sb.from("completions").select("day, key, done, value, updated_at").eq("user_id", userId),
    ]);
    const startRaw = (profile.data?.start_day as string | undefined) ?? today;
    let parsedPlan: Plan = DEFAULT_PLAN;
    try {
      if (plan.data?.data) parsedPlan = parsePlan(plan.data.data);
    } catch {
      /* plan por defecto */
    }
    const start = asDayKey(startRaw);
    const completions = (comps.data ?? []).map(completionFromRow);
    const game = computeGame({
      plan: withMoves(parsedPlan, movesFrom(completions)),
      habits: withDefaultHabits((habits.data ?? []).map(habitFromRow)),
      completions: indexCompletions(completions),
      start: start <= today ? start : today,
      today,
    });
    const msgs = [buildReminder(game), buildBodyReminder(today)].filter((m) => m !== null);
    if (msgs.length === 0) {
      results.push({ user: userId.slice(0, 8), sent: 0, skipped: "día cumplido" });
      continue;
    }
    let sent = 0;
    let active = list;
    for (const msg of msgs) {
      const r = await sendPush(active, msg);
      sent += r.sent;
      if (r.gone.length > 0) {
        await sb.from("push_subscriptions").delete().in("endpoint", r.gone);
        active = active.filter((s) => !r.gone.includes(s.endpoint));
      }
    }
    results.push({ user: userId.slice(0, 8), sent });
  }
  return NextResponse.json({ day: today, results });
}
