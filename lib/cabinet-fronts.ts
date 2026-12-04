import type { KitchenModule } from "@/lib/ai/designKitchen";

export function hingedFrontCount(widthMm: number): 1 | 2 {
  return widthMm <= 600 ? 1 : 2;
}

export function moduleFrontCount(module: KitchenModule): 1 | 2 | null {
  const width = module.width_mm;
  if (typeof width !== "number" || !Number.isFinite(width) || width <= 0) return null;

  const label = `${module.name} ${module.function}`.toLowerCase();
  if (/szuflad|cargo|uchyln[ae] do g[oó]ry|podnoś|podnos|otwart|blend|panel|zmywar|piekarn|lod[oó]w|mikrofal/.test(label)) return null;

  const isOrdinaryCabinet = module.category === "dolna" || module.category === "wiszaca";
  const isHingedTallCabinet = module.category === "wysoka_zabudowa" && /drzwi|front.{0,12}uchyln/.test(label);
  return isOrdinaryCabinet || isHingedTallCabinet ? hingedFrontCount(width) : null;
}

export const cabinetFrontLayout = `
FRONTY UCHYLNE:
- Licz skrzydła dla każdej szafki osobno, według szerokości jej korpusu. Do 600 mm włącznie narysuj jeden ciągły front, bez pionowego podziału pośrodku.
- Powyżej 600 mm narysuj dwa równe, niezależne fronty z cienką pionową szczeliną pośrodku szafki. Zawiasy wypadają po zewnętrznych stronach, a uchwyty tradycyjne, jeśli są w projekcie, po obu stronach środkowej szczeliny.
- Nie rozbijaj jednej szerokiej szafki na dwa osobne korpusy. Przy jednakowym dekorze szczelina nadal musi być czytelna. Nie dodawaj linii imitującej podział na froncie jednoskrzydłowym.
- Reguła dotyczy zwykłych drzwi uchylnych. Zachowaj właściwą budowę szuflad, frontów AGD, klap, wnęk i elementów narożnych.
`.trim();
