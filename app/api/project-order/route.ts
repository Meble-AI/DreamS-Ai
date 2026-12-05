import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServerConfig } from "@/lib/checkout-server";

export const runtime = "nodejs";

const error = (message: string, status: number) => Response.json({ error: message }, { status });

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return error("Zaloguj się, aby wysłać zapytanie.", 401);

  const body = await request.json().catch(() => null);
  const projectId = body?.projectId;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const city = typeof body?.city === "string" ? body.city.trim() : "";
  const notes = typeof body?.notes === "string" ? body.notes.trim() : "";
  if (typeof projectId !== "string" || !/^[a-z0-9-]{1,80}$/i.test(projectId) ||
      !name || name.length > 120 || phone.length > 40 || city.length > 100 || notes.length > 3000) {
    return error("Podaj imię i sprawdź długość wpisanych danych.", 400);
  }

  let config: ReturnType<typeof getSupabaseServerConfig>;
  try {
    config = getSupabaseServerConfig();
  } catch {
    return error("Wysyłka jest chwilowo niedostępna.", 503);
  }

  try {
    const supabase = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError && ![400, 401, 403].includes(authError.status ?? 0)) {
      console.error("PROJECT_ORDER_AUTH service status:", authError.status);
      return error("Nie udało się sprawdzić sesji. Spróbuj ponownie za chwilę.", 503);
    }
    if (authError || !user?.email) return error("Zaloguj się ponownie, aby wysłać zapytanie.", 401);

    const { data: project, error: projectError } = await supabase.from("projects")
      .select("id,image_url").eq("id", projectId).eq("user_email", user.email).maybeSingle();
    if (projectError) throw projectError;
    if (!project?.image_url) return error("Najpierw zapisz projekt z wizualizacją.", 404);

    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.ORDER_EMAIL_FROM?.trim();
    if (!apiKey || !from) return error("Wysyłka jest chwilowo niedostępna. Skontaktuj się z nami pod adresem biuro@dreams-meble.pl.", 503);

    const payload = JSON.stringify({
      from,
      to: ["biuro@dreams-meble.pl"],
      reply_to: user.email,
      subject: `DreamS AI — zapytanie o realizację projektu ${projectId}`,
      text: [
        "Nowe zapytanie o realizację kuchni z DreamS AI.",
        "",
        `Identyfikator projektu: ${projectId}`,
        `Klient: ${name}`,
        `E-mail: ${user.email}`,
        `Telefon: ${phone || "nie podano"}`,
        `Miejscowość: ${city || "nie podano"}`,
        "",
        "Uwagi klienta",
        notes || "Brak.",
      ].join("\n"),
    });
    const fingerprint = createHash("sha256").update(payload).digest("hex");
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `dreams-project-order/${fingerprint}`,
      },
      body: payload,
      signal: AbortSignal.timeout(12_000),
    });
    const sent = await result.json().catch(() => null);
    if (!result.ok || typeof sent?.id !== "string") {
      console.error("PROJECT_ORDER_EMAIL provider status:", result.status);
      return error("Nie udało się wysłać zapytania. Spróbuj ponownie lub napisz na biuro@dreams-meble.pl.", 502);
    }
    return Response.json({ ok: true });
  } catch {
    return error("Nie udało się wysłać zapytania. Spróbuj ponownie lub napisz na biuro@dreams-meble.pl.", 502);
  }
}
