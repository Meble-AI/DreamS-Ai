"use client";

import { useEffect, useState, type FormEvent } from "react";

type Brief = { dimensions: string; layout: string; style: string; equipment: string; notes: string };
const empty: Brief = { dimensions: "", layout: "Zaproponuj układ", style: "", equipment: "", notes: "" };
const draftKey = "dreams_kitchen_brief";

const questions = [
  ["dimensions", "Jakie są wymiary pomieszczenia?", "Np. ściany 340 × 280 cm, wysokość 255 cm"],
  ["style", "Jak ma wyglądać kuchnia?", "Np. kaszmirowe fronty, dębowy blat, bez uchwytów"],
  ["equipment", "Jakie AGD ma się zmieścić?", "Np. lodówka w zabudowie, zmywarka 60, piekarnik w słupku"],
  ["notes", "Gdzie są okna, drzwi i przyłącza?", "Np. okno na dłuższej ścianie, zlew pod oknem"],
] as const;

export default function KitchenBrief({ busy, credits, onGenerate }: {
  busy: boolean;
  credits: number;
  onGenerate: (message: string) => Promise<void>;
}) {
  const [values, setValues] = useState(empty);
  useEffect(() => {
    const restore = window.setTimeout(() => {
      try {
        const draft = sessionStorage.getItem(draftKey);
        if (draft) setValues({ ...empty, ...JSON.parse(draft) });
      } catch {
        // The form remains usable when storage is disabled.
      }
    }, 0);
    return () => window.clearTimeout(restore);
  }, []);

  function update(field: keyof Brief, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(values));
    } catch {
      // Booking and generation can proceed even without local draft persistence.
    }

    if (credits <= 0) {
      window.location.assign("/pricing");
      return;
    }

    void onGenerate([
      "Wygeneruj fotorealistyczną wizualizację kuchni.",
      `Wymiary pomieszczenia: ${values.dimensions}`,
      `Układ: ${values.layout}`,
      `Styl i materiały: ${values.style}`,
      `AGD: ${values.equipment}`,
      `Okna, drzwi, przyłącza i uwagi: ${values.notes || "do potwierdzenia"}`,
    ].join("\n"));
  }

  const fieldClass = "mt-2 w-full rounded-xl border border-white/15 bg-[#15171d] px-3 py-3 text-white";
  return (
    <form onSubmit={submit} className="my-6 rounded-3xl border border-[#d8aa4c]/25 bg-[#111217] p-5 sm:p-7">
      <h2 className="text-2xl font-bold">Opowiedz nam o swojej kuchni</h2>
      <p className="mt-2 text-gray-300">Podaj podstawowe informacje. Po wizualizacji możesz poprosić DreamS Meble o realizację.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {questions.map(([key, label, placeholder]) => (
          <label key={key} className="block text-sm font-medium">
            {label}
            <input className={fieldClass} value={values[key]} placeholder={placeholder}
              maxLength={400} required={key !== "notes"} onChange={(event) => update(key, event.target.value)} />
          </label>
        ))}
        <label className="block text-sm font-medium">
          Jaki układ preferujesz?
          <select className={fieldClass} value={values.layout} onChange={(event) => update("layout", event.target.value)}>
            {["Zaproponuj układ", "Prosta", "L", "U", "Dwie równoległe ściany", "Z wyspą"].map((layout) => (
              <option key={layout}>{layout}</option>
            ))}
          </select>
        </label>
      </div>
      <button type="submit" disabled={busy} className="mt-5 rounded-xl bg-[#f0c56e] px-5 py-3 font-bold text-[#101014] disabled:opacity-50">
        {busy ? "Przygotowujemy wizualizację…" : credits > 0 ? "Wygeneruj wizualizację" : "Zapisz odpowiedzi i wybierz pakiet"}
      </button>
    </form>
  );
}
