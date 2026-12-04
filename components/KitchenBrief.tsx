"use client";

import { useEffect, useState, type FormEvent } from "react";

type Brief = {
  dimensions: string;
  layout: string;
  style: string;
  equipment: string;
  notes: string;
  drawerLayout: string;
  drawerBrand: string;
  drawerSystem: string;
};

const empty: Brief = {
  dimensions: "", layout: "Zaproponuj układ", style: "", equipment: "", notes: "",
  drawerLayout: "", drawerBrand: "", drawerSystem: "",
};

const drawerLayouts = [
  ["", "Do ustalenia"],
  ["none", "Bez szuflad"],
  ["one", "1 szuflada z własnym frontem"],
  ["two", "2 szuflady z własnymi frontami"],
  ["three", "3 szuflady z własnymi frontami"],
  ["three-low-top", "3 szuflady, górne czoło 140 mm"],
  ["internal-equal", "3 równe szuflady wewnętrzne za jednym frontem"],
  ["internal-low-top", "3 szuflady wewnętrzne za jednym frontem, niska górna"],
  ["sink", "Szuflada pod zlewem + dolna"],
] as const;

const drawerSystems: Record<string, readonly string[]> = {
  Blum: ["MERIVOBOX", "TANDEMBOX antaro", "LEGRABOX"],
  Hettich: ["InnoTech Atira", "AvanTech YOU"],
  AMIX: ["System Box TB10", "SB HD SlimBox", "SB SlimBox", "DTC SB HD 3D Magic Star+"],
  REJS: ["UltraBOX", "ComfortBOX"],
  GTV: ["Axis Pro", "ModernBox"],
};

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

  const hasDrawerLayout = Boolean(values.drawerLayout && values.drawerLayout !== "none");
  const systemsForBrand = drawerSystems[values.drawerBrand] ?? [];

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

    const drawerLayoutLabel = drawerLayouts.find(([id]) => id === values.drawerLayout)?.[1];
    const chosenDrawerSystem = systemsForBrand.includes(values.drawerSystem) ? values.drawerSystem : "";
    const drawerPreference = hasDrawerLayout
      ? [drawerLayoutLabel, values.drawerBrand || "producent do ustalenia", chosenDrawerSystem || "system do ustalenia"].join(" / ")
      : drawerLayoutLabel || "Do ustalenia";

    void onGenerate([
      "Wygeneruj fotorealistyczną wizualizację kuchni.",
      `Wymiary pomieszczenia: ${values.dimensions}`,
      `Układ: ${values.layout}`,
      `Styl i materiały: ${values.style}`,
      `AGD: ${values.equipment}`,
      `Preferencje szuflad klienta: ${drawerPreference}`,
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
      <fieldset className="mt-6 border-t border-white/10 pt-5">
        <legend className="pt-4 text-base font-semibold">Szuflady</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium">
            Układ szuflad
            <select className={fieldClass} value={values.drawerLayout} onChange={(event) => update("drawerLayout", event.target.value)}>
              {drawerLayouts.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {hasDrawerLayout && (
            <>
              <label className="block text-sm font-medium">
                Producent szuflad
                <select className={fieldClass} value={values.drawerBrand} onChange={(event) => {
                  const drawerBrand = event.target.value;
                  setValues((draft) => ({ ...draft, drawerBrand, drawerSystem: "" }));
                }}>
                  <option value="">Do ustalenia</option>
                  {Object.keys(drawerSystems).map((brand) => <option key={brand}>{brand}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium">
                System szuflad
                <select className={fieldClass} value={systemsForBrand.includes(values.drawerSystem) ? values.drawerSystem : ""}
                  disabled={!systemsForBrand.length} onChange={(event) => update("drawerSystem", event.target.value)}>
                  <option value="">Do ustalenia</option>
                  {systemsForBrand.map((system) => <option key={system}>{system}</option>)}
                </select>
              </label>
            </>
          )}
        </div>
      </fieldset>
      <button type="submit" disabled={busy} className="mt-5 rounded-xl bg-[#f0c56e] px-5 py-3 font-bold text-[#101014] disabled:opacity-50">
        {busy ? "Przygotowujemy wizualizację…" : credits > 0 ? "Wygeneruj wizualizację" : "Zapisz odpowiedzi i wybierz pakiet"}
      </button>
    </form>
  );
}
