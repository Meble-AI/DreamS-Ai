import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import type { KitchenDesign } from "@/lib/ai/designKitchen";
import { validCutSettings, sheetSettings } from "@/lib/board-cut-plan";
import { kitchenBundle, savedVisualization } from "@/lib/kitchen-bundle";
import { getServerClients } from "@/lib/checkout-server";
import { cabinetSchedule, kitchenWorkbook, workshopSupported } from "@/lib/kitchen-documents";
import { type Addon, projectAddons } from "@/lib/project-addons";

export const runtime = "nodejs";

const error = (message: string, status: number) => Response.json({ error: message }, { status });

function addonPaid(intent: Stripe.PaymentIntent, userId: string, projectId: string, addon: Addon) {
  const charge = intent.latest_charge;
  return intent.status === "succeeded" && intent.currency === "pln" &&
    intent.amount_received >= projectAddons[addon].amount &&
    intent.metadata.dreams_addon === addon && intent.metadata.dreams_user === userId &&
    intent.metadata.dreams_project === projectId && charge && typeof charge !== "string" &&
    charge.amount_refunded === 0;
}

function designFingerprint(design: KitchenDesign) {
  return createHash("sha256").update(JSON.stringify(design)).digest("hex");
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return error("Zaloguj się, aby otworzyć dodatki do projektu.", 401);

  const body = await request.json().catch(() => null);
  const projectId = body?.projectId;
  const addon: Addon | null = body?.addon === "estimate" || body?.addon === "workshop" ? body.addon : null;
  const action = body?.action;
  if (typeof projectId !== "string" || !/^[a-z0-9-]{1,80}$/i.test(projectId) ||
      (action === "bundle" && addon !== "workshop") ||
      (action !== "status" && (!addon || !["buy", "download", "bundle"].includes(action)))) {
    return error("Nieprawidłowe dane projektu.", 400);
  }

  const cutSettings = body?.cutSettings;
  if (["download", "bundle"].includes(action) && addon === "workshop" && cutSettings !== undefined && !validCutSettings(cutSettings)) {
    return error("Podaj poprawny rzaz i brzegowanie w milimetrach.", 400);
  }
  const settings = validCutSettings(cutSettings)
    ? { ...sheetSettings, trim: cutSettings.trim, kerf: cutSettings.kerf }
    : sheetSettings;

  try {
    const { stripe, supabaseUrl, supabaseAnonKey } = getServerClients();
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user?.email || !/^[a-z0-9-]{1,80}$/i.test(user.id)) return error("Zaloguj się ponownie.", 401);

    const { data: project, error: projectError } = await supabase.from("projects")
      .select("conversation,image_url").eq("id", projectId).eq("user_email", user.email).maybeSingle();
    if (projectError) throw projectError;
    if (!project?.image_url || !Array.isArray(project.conversation)) {
      return error("Najpierw zapisz projekt z wygenerowaną wizualizacją.", 404);
    }

    const designs: KitchenDesign[] = project.conversation.flatMap(
      (entry: { design?: KitchenDesign }) => entry?.design?.modules?.length ? [entry.design] : [],
    );
    const design = designs.at(-1);
    const cabinets = design ? cabinetSchedule(design) : [];
    const workshop = Boolean(design && workshopSupported(cabinets, design));

    const receipts = await stripe.paymentIntents.search({
      query: `status:'succeeded' AND metadata['dreams_user']:'${user.id}' AND metadata['dreams_project']:'${projectId}'`,
      expand: ["data.latest_charge"],
      limit: 50,
    });
    const reference = body?.sessionId;
    if (typeof reference === "string" && /^cs_(test|live)_[a-z0-9]+$/i.test(reference)) {
      const session = await stripe.checkout.sessions.retrieve(reference, { expand: ["payment_intent.latest_charge"] })
        .catch((cause) => {
          if (cause instanceof Error && "statusCode" in cause && cause.statusCode === 404) return null;
          throw cause;
        });
      if (session?.client_reference_id === user.id && session.payment_status === "paid" &&
          session.payment_intent && typeof session.payment_intent !== "string") {
        receipts.data.push(session.payment_intent);
      }
    }

    const receiptFor = (product: Addon) =>
      receipts.data.find((intent) => addonPaid(intent, user.id, projectId, product));

    const estimateReceipt = receiptFor("estimate");
    const workshopReceipt = receiptFor("workshop");
    const paid = { estimate: Boolean(estimateReceipt), workshop: Boolean(workshopReceipt) };
    function purchasedDesign(receipt: Stripe.PaymentIntent | undefined) {
      return receipt && designs.findLast((version) => designFingerprint(version) === receipt.metadata.dreams_design);
    }
    const estimateDesign = purchasedDesign(estimateReceipt);
    const workshopDesign = purchasedDesign(workshopReceipt);

    const visualization = savedVisualization(project.image_url);
    const imageFingerprint = visualization && createHash("sha256").update(visualization.bytes).digest("hex");
    const purchasedImage = workshopReceipt?.metadata.dreams_image;
    const bundleAvailable = Boolean(estimateReceipt && workshopDesign && visualization &&
      workshopDesign === design && (!purchasedImage || purchasedImage === imageFingerprint));

    if (action === "status") {
      return Response.json({
        paid,
        bundleAvailable,
        available: {
          estimate: paid.estimate ? Boolean(estimateDesign) : cabinets.length > 0,
          workshop: paid.workshop ? Boolean(workshopDesign) : workshop,
        },
      });
    }
    if (!addon) return error("Wybierz dodatek.", 400);

    if (action === "bundle") {
      if (!estimateReceipt || !workshopReceipt) return error("Odblokuj kosztorys i pakiet DIY dla tego projektu.", 403);
      if (!bundleAvailable || !workshopDesign || !visualization) {
        return error("Brakuje zapisanej wizualizacji dla zakupionej wersji projektu. Osobne dokumenty nadal pobierzesz w dodatkach.", 409);
      }
      const zip = await kitchenBundle(cabinetSchedule(workshopDesign), workshopDesign, settings, visualization);
      return new Response(new Uint8Array(zip), { headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="DreamS-Komplet-projektu.zip"',
        "Cache-Control": "private, no-store",
      } });
    }

    if (action === "download") {
      if (!paid[addon]) return error("Najpierw opłać ten dodatek do projektu.", 403);
      const purchased = addon === "workshop" ? workshopDesign : estimateDesign;
      if (!purchased) return error("Brakuje zapisanej wersji zakupionej dokumentacji. Skontaktuj się z DreamS Meble.", 409);
      const file = await kitchenWorkbook(cabinetSchedule(purchased), purchased, addon === "workshop", settings);
      return new Response(new Uint8Array(file), { headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="DreamS-${addon === "estimate" ? "kosztorys" : "formatki-i-okucia"}.xlsx"`,
        "Cache-Control": "private, no-store",
      } });
    }

    if (paid[addon]) return error("Ten dodatek został już opłacony. Odśwież status projektu.", 409);
    if (!design || !cabinets.length || (addon === "workshop" && !workshop)) {
      return error("Ten projekt wymaga uzupełnienia danych przed przygotowaniem dokumentacji.", 422);
    }
    if (addon === "workshop" && !paid.estimate) return error("Najpierw odblokuj kosztorys dla tego projektu.", 409);

    const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || request.url).origin;
    const dashboard = `${origin}/dashboard?project=${encodeURIComponent(projectId)}`;
    const product = projectAddons[addon];
    const fingerprint = designFingerprint(design);
    const metadata = {
      dreams_addon: addon, dreams_user: user.id, dreams_project: projectId, dreams_design: fingerprint,
      ...(addon === "workshop" && imageFingerprint ? { dreams_image: imageFingerprint } : {}),
    };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card", "blik"],
      client_reference_id: user.id,
      customer_email: user.email,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "pln",
          unit_amount: product.amount,
          product_data: { name: product.name },
        },
      }],
      metadata,
      payment_intent_data: { metadata },
      success_url: `${dashboard}&addon_payment=success&addon_session={CHECKOUT_SESSION_ID}#dodatki`,
      cancel_url: `${dashboard}&addon_payment=cancelled#dodatki`,
    }, { idempotencyKey: `dreams-addon-v1:${user.id}:${projectId}:${addon}:${fingerprint}${addon === "workshop" && imageFingerprint ? `:${imageFingerprint}` : ""}` });

    if (!session.url) return error("Nie udało się otworzyć płatności. Odśwież status lub spróbuj później.", 409);
    return Response.json({ url: session.url });
  } catch (cause) {
    console.error("PROJECT ADDON:", cause);
    return error("Nie udało się wczytać dodatków do projektu. Spróbuj ponownie.", 502);
  }
}
