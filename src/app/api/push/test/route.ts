import { NextResponse } from "next/server";
import { pushConfigured, sendPush } from "@/lib/push/server";
import { supabaseServer } from "@/lib/supabase/server";

/** Notificación de prueba a los dispositivos del usuario con sesión. */
export async function POST() {
  if (!pushConfigured()) return NextResponse.json({ error: "Push sin configurar" }, { status: 503 });
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  const { data, error } = await sb.from("push_subscriptions").select("endpoint, p256dh, auth");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const { sent, gone } = await sendPush(data ?? [], {
    title: "[SISTEMA] Canal abierto",
    body: "Las notificaciones funcionan. Te avisaré por la noche si tu racha está en peligro.",
    url: "/",
    tag: "test",
  });
  if (gone.length > 0) await sb.from("push_subscriptions").delete().in("endpoint", gone);
  return NextResponse.json({ sent });
}
