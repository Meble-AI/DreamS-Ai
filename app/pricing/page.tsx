"use client";

import { addonPriceAndPoints } from "@/lib/project-addons";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  Suspense,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

const PENDING_CHECKOUT_KEY =
  "dreams_ai_pending_checkout";

type PendingCheckout = {
  priceId: string;
  planName: string;
};

const plans = [
  {
    name: "START",
    oldPrice: "39,99 zł",
    price: "19,99 zł",
    projects: 1,
    credits: 3,
    description:
      "1 projekt kuchni + 2 poprawki",
    priceId:
      process.env
        .NEXT_PUBLIC_STRIPE_START_PRICE_ID || "",
  },
  {
    name: "PRO",
    oldPrice: "59,99 zł",
    price: "29,99 zł",
    projects: 2,
    credits: 6,
    description:
      "2 projekty kuchni + po 2 poprawki do każdego",
    priceId:
      process.env
        .NEXT_PUBLIC_STRIPE_PRO_PRICE_ID || "",
  },
  {
    name: "PREMIUM",
    oldPrice: "99,99 zł",
    price: "49,99 zł",
    projects: 3,
    credits: 9,
    description:
      "3 projekty kuchni + po 2 poprawki do każdego",
    priceId:
      process.env
        .NEXT_PUBLIC_STRIPE_PREMIUM_PRICE_ID || "",
  },
];

export default function PricingPage() {
  const router = useRouter();

  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const checkoutInProgress = useRef(false);

  const checkout = useCallback(async (priceId: string, planName: string) => {
    if (checkoutInProgress.current) return;
    setCheckoutError("");

    if (!priceId) {
      setCheckoutError("Zakup tego pakietu jest chwilowo niedostępny. Spróbuj ponownie później.");
      return;
    }

    checkoutInProgress.current = true;
    setLoadingPlan(planName);
    let leavingPage = false;

    function continueAfterLogin() {
      localStorage.setItem(PENDING_CHECKOUT_KEY, JSON.stringify({ priceId, planName }));
      router.push(`/login?redirect=${encodeURIComponent("/pricing?resumeCheckout=1")}`);
    }

    function requestCheckout(token: string) {
      return fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ priceId, planName }),
        signal: AbortSignal.timeout(20000),
      });
    }

    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error && error.name !== "AuthSessionMissingError") throw error;
      if (!session) {
        continueAfterLogin();
        return;
      }

      let response = await requestCheckout(session.access_token);
      if (response.status === 401) {
        const { data: { session: refreshed }, error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError?.name === "AuthRetryableFetchError") throw refreshError;
        if (refreshed) response = await requestCheckout(refreshed.access_token);
      }
      if (response.status === 401) {
        continueAfterLogin();
        return;
      }

      const data: { url?: string; error?: string } = await response.json();
      if (!response.ok || !data.url) {
        setCheckoutError(data.error || "Nie udało się otworzyć płatności. Spróbuj ponownie.");
        return;
      }

      localStorage.removeItem(PENDING_CHECKOUT_KEY);
      window.location.assign(data.url);
      leavingPage = true;
    } catch (error) {
      console.error("CHECKOUT ERROR:", error);
      setCheckoutError("Nie udało się połączyć z płatnościami. Spróbuj ponownie.");
    } finally {
      if (!leavingPage) {
        checkoutInProgress.current = false;
        setLoadingPlan(null);
      }
    }
  }, [router]);

  useEffect(() => {
    function restorePurchaseButtons(event: PageTransitionEvent) {
      if (!event.persisted) return;
      checkoutInProgress.current = false;
      setLoadingPlan(null);
    }

    window.addEventListener("pageshow", restorePurchaseButtons);
    return () => window.removeEventListener("pageshow", restorePurchaseButtons);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("resumeCheckout") !== "1") return;

    const resumeTimer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.delete("resumeCheckout");
      window.history.replaceState(null, "", url);
      try {
        const saved = localStorage.getItem(PENDING_CHECKOUT_KEY);
        if (!saved) return;

        const pending: PendingCheckout | null = JSON.parse(saved);
        const plan = plans.find(({ priceId, name }) => priceId && priceId === pending?.priceId && name === pending.planName);
        if (plan) {
          void checkout(plan.priceId, plan.name);
        } else {
          localStorage.removeItem(PENDING_CHECKOUT_KEY);
          setCheckoutError("Wybierz pakiet ponownie, aby rozpocząć płatność.");
        }
      } catch {
        setCheckoutError("Wybierz pakiet ponownie, aby rozpocząć płatność.");
      }
    }, 0);
    return () => window.clearTimeout(resumeTimer);
  }, [checkout]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07090d] px-4 py-16 text-white sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(216,170,76,0.14),transparent_28%),radial-gradient(circle_at_85%_85%,rgba(59,130,246,0.08),transparent_24%)]" />

      <div className="relative z-10 mx-auto max-w-7xl">
        {checkoutError && (
          <p role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-lg items-center justify-between gap-4 rounded-xl border border-red-400/40 bg-[#2b1519] p-4 text-red-100 shadow-xl">
            <span>{checkoutError}</span>
            <button type="button" onClick={() => setCheckoutError("")} aria-label="Zamknij komunikat" className="shrink-0 rounded px-2 py-1 text-xl">×</button>
          </p>
        )}
        <Suspense fallback={null}><CancelledPaymentNotice /></Suspense>
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-3 rounded-full border border-[#d8aa4c]/25 bg-[#d8aa4c]/10 px-5 py-3 text-sm font-semibold text-[#f0c56e]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#f0c56e] shadow-[0_0_16px_rgba(240,197,110,0.8)]" />
            Pakiety Projektuj AI
          </div>

          <h1 className="mt-7 text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
            Wybierz pakiet dopasowany
            <span className="block bg-gradient-to-r from-white via-[#f5ddb0] to-[#d8aa4c] bg-clip-text text-transparent">
              do liczby projektów
            </span>
          </h1>

          <p className="mt-6 text-lg leading-8 text-gray-400">
            Każdy projekt obejmuje pierwszą wizualizację oraz 2 poprawki.
            Rozmowa z projektantem AI przed wygenerowaniem wizualizacji nie zużywa kredytu.
          </p>
        </div>

        <div className="mt-14 grid gap-7 lg:grid-cols-3">
          {plans.map((plan, index) => {
            const isLoading =
              loadingPlan === plan.name;

            const isRecommended =
              plan.name === "PRO";

            return (
              <div
                key={plan.name}
                className={`relative rounded-[30px] border p-7 shadow-2xl backdrop-blur-xl transition duration-300 hover:-translate-y-1 ${
                  isRecommended
                    ? "border-[#d8aa4c]/50 bg-gradient-to-b from-[#d8aa4c]/10 to-[#0c1016]"
                    : "border-white/10 bg-[#0c1016]/95"
                }`}
              >
                {isRecommended && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#d8aa4c] to-[#f4ca73] px-5 py-2 text-xs font-black uppercase tracking-[0.18em] text-black shadow-lg">
                    Najczęściej wybierany
                  </div>
                )}

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold uppercase tracking-[0.18em] text-gray-500">
                      Pakiet
                    </div>

                    <h2 className="mt-2 text-3xl font-black">
                      {plan.name}
                    </h2>
                  </div>

                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d8aa4c]/10 text-xl text-[#f0c56e]">
                    {index === 0 ? "✦" : index === 1 ? "◆" : "★"}
                  </div>
                </div>

                <div className="mt-8">
                  <div className="text-lg text-gray-600 line-through">
                    {plan.oldPrice}
                  </div>

                  <div className="mt-1 flex items-end gap-2">
                    <span className="text-5xl font-black text-white">
                      {plan.price}
                    </span>

                    <span className="pb-1 text-sm text-gray-500">
                      jednorazowo
                    </span>
                  </div>

                  <div className="mt-4 inline-flex items-center rounded-full border border-red-500/20 bg-red-500/10 px-4 py-2 text-sm font-bold text-red-300">
                    Promocja -50%
                  </div>
                </div>

                <div className="mt-7 rounded-2xl border border-white/10 bg-black/20 p-5">
                  <div className="text-sm text-gray-500">
                    Liczba projektów
                  </div>

                  <div className="mt-1 text-3xl font-black text-[#f0c56e]">
                    {plan.projects}
                  </div>
                </div>

                <p className="mt-6 min-h-[56px] leading-7 text-gray-400">
                  {plan.description}
                </p>

                <div className="mt-7 space-y-4">
                  {[
                    "Fotorealistyczna wizualizacja AI",
                    "2 poprawki do każdego projektu",
                    "Historia wersji projektu",
                    "Pobieranie wizualizacji",
                    "Kontakt do DreamS Meble",
                  ].map((feature) => (
                    <div
                      key={feature}
                      className="flex items-center gap-3"
                    >
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d8aa4c]/10 text-sm text-[#f0c56e]">
                        ✓
                      </div>

                      <span className="text-sm text-gray-300">
                        {feature}
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={loadingPlan !== null}
                  onClick={() =>
                    checkout(
                      plan.priceId,
                      plan.name
                    )
                  }
                  className={`mt-8 w-full rounded-2xl px-6 py-4 text-lg font-black transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    isRecommended
                      ? "bg-gradient-to-r from-[#d8aa4c] to-[#f4ca73] text-black hover:brightness-110"
                      : "border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.1]"
                  }`}
                >
                  {isLoading
                    ? "Przygotowujemy płatność..."
                    : "Kup pakiet"}
                </button>
              </div>
            );
          })}
        </div>

        <section className="mt-10 rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
          <h2 className="text-2xl font-bold">Dodatki kupujesz do wybranej kuchni</h2>
          <p className="mt-3 text-gray-300">Po zapisaniu wizualizacji możesz odblokować kosztorys w panelu projektu. Dla standardowej zabudowy po odblokowaniu kosztorysu dostępny jest pakiet formatek i okuć.</p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 p-4">
              <dt className="text-sm text-gray-300">Kosztorys kuchni</dt>
              <dd className="mt-1 font-bold text-[#f0c56e]">{addonPriceAndPoints("estimate")}</dd>
            </div>
            <div className="rounded-xl border border-white/10 p-4">
              <dt className="text-sm text-gray-300">Dokumentacja DIY</dt>
              <dd className="mt-1 font-bold text-[#f0c56e]">{addonPriceAndPoints("workshop")}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-gray-400">Dostępny sposób odblokowania zobaczysz w panelu zapisanego projektu.</p>
        </section>

        <section className="mt-20 rounded-[32px] border border-white/10 bg-[#0c1016] p-6 sm:p-8">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
            <div>
              <div className="text-sm font-semibold uppercase tracking-[0.2em] text-[#d8aa4c]">
                Bezpieczny zakup
              </div>

              <h2 className="mt-4 text-3xl font-black">
                Płatność dopiero po zalogowaniu
              </h2>

              <p className="mt-4 max-w-2xl leading-7 text-gray-400">
                Po wybraniu pakietu sprawdzamy Twoje konto. Jeżeli nie jesteś
                zalogowany, zapisujemy wybrany pakiet i kierujemy Cię do
                logowania. Po zalogowaniu płatność uruchomi się automatycznie.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  title: "1",
                  text: "Wybierasz pakiet",
                },
                {
                  title: "2",
                  text: "Logujesz się",
                },
                {
                  title: "3",
                  text: "Przechodzisz do płatności",
                },
              ].map((step) => (
                <div
                  key={step.title}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-center"
                >
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#d8aa4c]/10 font-black text-[#f0c56e]">
                    {step.title}
                  </div>

                  <div className="mt-4 text-sm font-semibold text-gray-300">
                    {step.text}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-16">
          <div className="mx-auto max-w-3xl text-center">
            <div className="text-sm font-semibold uppercase tracking-[0.2em] text-[#d8aa4c]">
              Najczęstsze pytania
            </div>

            <h2 className="mt-4 text-3xl font-black sm:text-4xl">
              Wszystko, co warto wiedzieć przed zakupem
            </h2>
          </div>

          <div className="mx-auto mt-10 grid max-w-5xl gap-5 md:grid-cols-2">
            {[
              {
                q: "Czy płatność jest jednorazowa?",
                a: "Tak. Każdy pakiet to jednorazowy zakup określonej liczby projektów. Każdy projekt obejmuje pierwszą wizualizację i 2 poprawki.",
              },
              {
                q: "Czy muszę mieć konto?",
                a: "Tak. Konto jest potrzebne do zapisania kredytów, projektów i historii poprawek.",
              },
              {
                q: "Czy mogę poprawiać projekt?",
                a: "Tak. Po wygenerowaniu wizualizacji możesz opisać, co należy zmienić.",
              },
              {
                q: "Czy mogę pobrać wizualizację?",
                a: "Tak. Gotowe obrazy możesz powiększyć i pobrać na komputer.",
              },
            ].map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border border-white/10 bg-[#0c1016] p-6"
              >
                <h3 className="font-bold text-white">
                  {item.q}
                </h3>

                <p className="mt-3 leading-7 text-gray-400">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

function CancelledPaymentNotice() {
  const params = useSearchParams();
  if (params.get("payment") !== "cancelled") return null;

  return (
    <p role="status" className="mb-6 rounded-xl border border-[#d8aa4c]/25 bg-[#d8aa4c]/10 p-4 text-[#f5ddb0]">
      Wrócono z płatności do cennika. Możesz ponownie wybrać pakiet.
    </p>
  );
}
