"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cutSettingLimits, sheetSettings, validCutSettings, type CutSettings } from "@/lib/board-cut-plan";
import { addonPrice, addonPriceAndPoints, type Addon, projectAddons } from "@/lib/project-addons";
import { supabase } from "@/lib/supabase";

type Status = { paid: Record<Addon, boolean>; available: Record<Addon, boolean>; bundleAvailable?: boolean; presentationAvailable?: boolean; pointsEnabled: boolean; current: Record<Addon, boolean>; currentAvailable: Record<Addon, boolean> };

async function requestAddon(projectId: string, action: string, sessionId: string | null, addon?: Addon, signal?: AbortSignal, cutSettings?: CutSettings) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Zaloguj się ponownie, aby otworzyć dodatki.");
  const response = await fetch("/api/project-addons", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ projectId, action, addon, sessionId, cutSettings }),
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
  const [busy, setBusy] = useState<Addon | "bundle" | null>(null);
  const [checkCount, setCheckCount] = useState(0);
  const [remainingPoints, setRemainingPoints] = useState<number | null>(null);
  const lock = useRef(false);
  const [trim, setTrim] = useState(String(sheetSettings.trim));
  const [kerf, setKerf] = useState(String(sheetSettings.kerf));
  const cutSettings = { trim: trim === "" ? NaN : Number(trim), kerf: Number(kerf) };
  const cutSettingsValid = validCutSettings(cutSettings);

  useEffect(() => {
    const controller = new AbortController();
    requestAddon(projectId, "status", sessionId, undefined, controller.signal)
      .then((response) => response.json())
      .then((value: Status) => { if (!controller.signal.aborted) setStatus(value); })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [projectId, sessionId, checkCount]);

  async function unlockWithPoints(addon: Addon) {
    if (lock.current) return;
    lock.current = true;
    setBusy(addon);
    setError("");
    try {
      const response = await requestAddon(projectId, "unlock", sessionId, addon);
      const result = await response.json();
      if (typeof result.credits === "number") {
        setRemainingPoints(result.credits);
        window.dispatchEvent(new Event("dreams-points-changed"));
      }
      const refreshed = await requestAddon(projectId, "status", sessionId);
      setStatus(await refreshed.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Spróbuj ponownie.");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  async function handleAddon(addon: Addon, format: "excel" | "bundle" | "presentation" = "excel") {
    if (!status || lock.current || (addon === "workshop" && status.paid.workshop && !cutSettingsValid)) return;
    lock.current = true;
    setBusy(format === "bundle" ? "bundle" : addon);
    setError("");
    try {
      if (!status.paid[addon]) {
        const response = await requestAddon(projectId, "buy", sessionId, addon);
        const { url } = await response.json();
        if (!url) throw new Error("Brak adresu płatności.");
        window.location.assign(url);
        return;
      }

      const response = await requestAddon(projectId, format === "excel" ? "download" : format, sessionId, addon, undefined, addon === "workshop" ? cutSettings : undefined);
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = format === "bundle" ? "DreamS-Komplet-projektu.zip" : format === "presentation" ? "DreamS-Projekt-i-kosztorys.pdf" : addon === "estimate" ? "DreamS-kosztorys.xlsx" : "DreamS-formatki-i-okucia.xlsx";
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
      {status && <p className="mt-2 text-sm text-gray-300">
        {status.pointsEnabled
          ? "Wizualizacja, kosztorys i pakiet DIY korzystają z jednego salda punktów. Odblokowanie dotyczy wersji projektu."
          : "Punkty służą do generowania wizualizacji. Kosztorys i pakiet do samodzielnego montażu odblokowujesz osobno dla tego projektu."}
      </p>}
      {remainingPoints !== null && <p role="status" className="mt-2 text-sm text-[#f5ddb0]">Punkty po odblokowaniu: {remainingPoints}</p>}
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
          const points = status?.pointsEnabled;
          const needsEstimate = addon === "workshop" && (points ? !status?.current.estimate : !status?.paid.estimate);
          const showPoints = points && !status?.current[addon] && status?.currentAvailable[addon];
          return (
            <article key={addon} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h3 className="font-bold">{projectAddons[addon].name}</h3>
              <p className="mt-1 font-semibold text-[#f0c56e]">{addonPriceAndPoints(addon)}</p>
              <p className="mt-2 text-sm leading-6 text-gray-300">
                {addon === "estimate"
                  ? "Orientacyjny koszt, rozpiska szafek i szacunkowe zużycie materiałów. Plik Excel."
                  : "Formatki, okleina, lista okuć i zwymiarowany układ elementów na płytach dla standardowych szafek. Plik Excel."}
              </p>
              {status && !available && (
                <p className="mt-3 text-sm text-amber-200">
                  {addon === "estimate" ? "Brakuje pełnych wymiarów szafek."
                    : "Ten projekt obejmuje zabudowę wymagającą indywidualnej dokumentacji. Skontaktuj się z DreamS Meble."}
                </p>
              )}
              {available && needsEstimate && <p className="mt-3 text-sm text-gray-400">Dostępny po odblokowaniu kosztorysu{points ? " dla tej wersji" : ""}.</p>}
              {addon === "workshop" && paid && available && (
                <fieldset className="mt-4 grid grid-cols-2 gap-3">
                  <legend className="mb-2 text-sm text-gray-300">Płyta {sheetSettings.width} × {sheetSettings.length} mm</legend>
                  <label className="text-sm text-gray-300">
                    Brzegowanie na stronę (mm)
                    <input type="number" min="0" max={cutSettingLimits.trim} step="any" value={trim}
                      onChange={(event) => setTrim(event.target.value)} className="mt-1 w-full rounded border border-white/25 bg-black/20 px-2 py-1 text-white" />
                  </label>
                  <label className="text-sm text-gray-300">
                    Rzaz (mm)
                    <input type="number" min="0.1" max={cutSettingLimits.kerf} step="any" value={kerf}
                      onChange={(event) => setKerf(event.target.value)} className="mt-1 w-full rounded border border-white/25 bg-black/20 px-2 py-1 text-white" />
                  </label>
                  {!cutSettingsValid && <p className="col-span-2 text-sm text-amber-200">Brzegowanie 0–50 mm, rzaz powyżej 0 do 10 mm.</p>}
                </fieldset>
              )}
              {(!points || paid) && (
                <button type="button" onClick={() => void handleAddon(addon)}
                  disabled={!available || busy !== null || (!paid && needsEstimate) || (addon === "workshop" && paid && !cutSettingsValid)}
                  className="mt-4 w-full rounded-xl bg-[#f0c56e] px-4 py-3 font-bold text-[#101014] disabled:opacity-45">
                  {busy === addon ? "Chwilę…" : paid ? (points && !status?.current[addon] ? "Pobierz poprzednią wersję" : "Pobierz Excel") : `Odblokuj za ${addonPrice(addon)}`}
                </button>
              )}
              {addon === "estimate" && status?.presentationAvailable && (
                <button type="button" onClick={() => void handleAddon("estimate", "presentation")}
                  disabled={busy !== null}
                  className="mt-3 w-full rounded-xl border border-[#f0c56e]/60 px-4 py-3 font-bold text-[#f0c56e] disabled:opacity-45">
                  Pobierz projekt i kosztorys (PDF)
                </button>
              )}
              {showPoints && (
                <button type="button" onClick={() => void unlockWithPoints(addon)}
                  disabled={busy !== null || needsEstimate}
                  className="mt-4 w-full rounded-xl bg-[#f0c56e] px-4 py-3 font-bold text-[#101014] disabled:opacity-45">
                  {busy === addon ? "Chwilę…" : `Odblokuj aktualną wersję za ${projectAddons[addon].points} pkt`}
                </button>
              )}
              {addon === "workshop" && paid && available && (
                status?.bundleAvailable ? (
                  <button type="button" onClick={() => void handleAddon("workshop", "bundle")}
                    disabled={busy !== null || !cutSettingsValid}
                    className="mt-3 w-full rounded-xl border border-[#f0c56e]/60 px-4 py-3 font-bold text-[#f0c56e] disabled:opacity-45">
                    {busy === "bundle" ? "Przygotowuję ZIP…" : "Pobierz komplet projektu (ZIP)"}
                  </button>
                ) : (
                  <p className="mt-3 text-sm text-gray-400">Komplet ZIP wymaga zapisanej wizualizacji zgodnej z zakupioną wersją projektu.</p>
                )
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
