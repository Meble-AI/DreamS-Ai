"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { addonPrice, type Addon, projectAddons } from "@/lib/project-addons";
import { supabase } from "@/lib/supabase";

type Status = { paid: Record<Addon, boolean>; available: Record<Addon, boolean> };

async function requestAddon(projectId: string, action: string, sessionId: string | null, addon?: Addon, signal?: AbortSignal) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Zaloguj się ponownie, aby otworzyć dodatki.");
  const response = await fetch("/api/project-addons", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ projectId, action, addon, sessionId }),
    signal,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || "Nie udało się otworzyć dodatków.");
  }
  return response;
}

export default function ProjectAddons({ projectId }: { projectId: string }) {
  return (
    <Suspense fallback={<p role="status">Ładowanie dodatków…</p>}>
      <ProjectAddonOptions key={projectId} projectId={projectId} />
    </Suspense>
  );
}

function ProjectAddonOptions({ projectId }: { projectId: string }) {
  const query = useSearchParams();
  const sessionId = query.get("addon_session");
  const paymentResult = query.get("addon_payment");
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<Addon | null>(null);
  const [checkCount, setCheckCount] = useState(0);
  const lock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    requestAddon(projectId, "status", sessionId, undefined, controller.signal)
      .then((response) => response.json())
      .then((value: Status) => { if (!controller.signal.aborted) setStatus(value); })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [projectId, sessionId, checkCount]);

  async function handleAddon(addon: Addon) {
    if (!status || lock.current) return;
    lock.current = true;
    setBusy(addon);
    setError("");
    try {
      if (!status.paid[addon]) {
        const response = await requestAddon(projectId, "buy", sessionId, addon);
        const { url } = await response.json();
        if (!url) throw new Error("Brak adresu płatności.");
        window.location.assign(url);
        return;
      }

      const response = await requestAddon(projectId, "download", sessionId, addon);
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = addon === "estimate" ? "DreamS-kosztorys.xlsx" : "DreamS-formatki-i-okucia.xlsx";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Spróbuj ponownie.");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  return (
    <section id="dodatki" className="my-6 scroll-mt-24 rounded-3xl border border-[#d8aa4c]/25 bg-[#111217] p-5 sm:p-7">
      <h2 className="text-xl font-bold text-white">Dodatki do tej kuchni</h2>
      {paymentResult === "success" && (
        <p role="status" className="mt-3 text-sm text-[#f5ddb0]">
          Po potwierdzeniu płatności dokument jest dostępny do pobrania. Jeśli przycisk jeszcze się nie zmienił, sprawdź status.
        </p>
      )}
      {paymentResult === "cancelled" && <p role="status" className="mt-3 text-sm text-gray-300">Wrócono z płatności do projektu.</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-200">{error}</p>}
      {(!status || paymentResult === "success" || error) && (
        <button type="button" className="mt-3 text-sm font-semibold text-[#f5ddb0] underline" onClick={() => {
          setError("");
          setCheckCount((value) => value + 1);
        }}>Sprawdź status</button>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {(["estimate", "workshop"] as const).map((addon) => {
          const paid = status?.paid[addon];
          const available = status?.available[addon];
          const needsEstimate = addon === "workshop" && !paid && !status?.paid.estimate;
          return (
            <article key={addon} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h3 className="font-bold">{projectAddons[addon].name}</h3>
              <p className="mt-2 text-sm leading-6 text-gray-300">
                {addon === "estimate"
                  ? "Orientacyjny koszt, rozpiska szafek i szacunkowe zużycie materiałów. Plik Excel."
                  : "Formatki, okleina, lista okuć i orientacyjny układ elementów na płytach dla standardowych szafek. Plik Excel."}
              </p>
              {status && !available && (
                <p className="mt-3 text-sm text-amber-200">
                  {addon === "estimate" ? "Brakuje pełnych wymiarów szafek."
                    : "Ten projekt obejmuje zabudowę wymagającą indywidualnej dokumentacji. Skontaktuj się z DreamS Meble."}
                </p>
              )}
              {available && needsEstimate && <p className="mt-3 text-sm text-gray-400">Dostępny po zakupie kosztorysu.</p>}
              <button type="button" onClick={() => void handleAddon(addon)}
                disabled={!available || busy !== null || needsEstimate}
                className="mt-4 w-full rounded-xl bg-[#f0c56e] px-4 py-3 font-bold text-[#101014] disabled:opacity-45">
                {busy === addon ? "Chwilę…" : paid ? "Pobierz Excel" : `Odblokuj za ${addonPrice(addon)}`}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
