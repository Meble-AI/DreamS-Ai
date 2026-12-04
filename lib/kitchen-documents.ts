import ExcelJS from "exceljs";
import { hingedFrontCount } from "@/lib/cabinet-fronts";
import { pricing } from "@/lib/pricing";
import type { KitchenDesign, KitchenModule } from "@/lib/ai/designKitchen";

type Module = KitchenModule & { width_mm: number; height_mm: number; depth_mm: number };
type Part = [string, string, string, number, number, number, number, string];
type Hardware = [string, string, number, string];

const thickness = 18;

function validModule(module: KitchenModule): module is Module {
  return Boolean(module && typeof module.name === "string" &&
    Number.isInteger(module.quantity) && module.quantity > 0 && module.quantity <= 50 &&
    [module.width_mm, module.height_mm, module.depth_mm].every(
      (value) => typeof value === "number" && Number.isInteger(value) && value >= 100 && value <= 3500,
    ));
}

export function cabinetSchedule(design: KitchenDesign) {
  if (!Array.isArray(design?.modules) || design.modules.length > 100) return [];
  const cabinets = design.modules.filter((module) => module?.category !== "agd");
  return cabinets.length && cabinets.every(validModule) ? cabinets : [];
}

function standardCabinet(module: Module) {
  const name = `${module.name} ${module.function || ""} ${module.notes || ""}`.toLowerCase();
  return ["dolna", "wiszaca"].includes(module.category) &&
    /półk|polk|drzwi|front.{0,12}uchyln/.test(name) &&
    !/szuflad|cargo|szufl|zlew|zmywar|piekarn|okap|lodów|lodow|naroż|naroz|witryn|podnoś|podnos|otwart|blend|nisk|pod płyt|bezuchwyt|tip.on|push.to.open|gola/.test(name) &&
    module.width_mm <= 1000 && module.height_mm <= 1000 && module.depth_mm <= 650;
}

export function workshopSupported(cabinets: Module[], design: KitchenDesign) {
  const handles = String(design.materials?.handles || "").toLowerCase();
  return cabinets.length > 0 && cabinets.every(standardCabinet) &&
    !design.island?.included && !/gola|frez|tip.on|bezuchwyt|push/.test(handles);
}

function estimateBoardArea(cabinets: Module[]) {
  return cabinets.reduce((total, module) => {
    const { width_mm: w, height_mm: h, depth_mm: d, quantity: q } = module;
    return {
      carcass: total.carcass + q * (2 * h * d + 3 * Math.max(w - 36, 0) * d) / 1e6,
      fronts: total.fronts + q * w * h / 1e6,
      backs: total.backs + q * w * h / 1e6,
      meters: total.meters + q * w / 1000,
    };
  }, { carcass: 0, fronts: 0, backs: 0, meters: 0 });
}

export async function kitchenWorkbook(cabinets: Module[], design: KitchenDesign, workshop: boolean) {
  const book = new ExcelJS.Workbook();
  book.creator = "DreamS AI";
  const scope = book.addWorksheet("Założenia");
  scope.addRows([
    ["DreamS AI", workshop ? "Pakiet DIY" : "Kosztorys orientacyjny"],
    ["Wymiary", "Sprawdź na miejscu szerokość, wysokość, głębokość i kąty ścian."],
    ["Wycena", "Przedział orientacyjny w PLN. AGD, montaż, transport oraz prace instalacyjne wyceniane osobno."],
    ["Kontakt", "DreamS Meble · kontakt@dreamsai.pl"],
  ]);
  const schedule = book.addWorksheet("Szafki");
  schedule.addRow(["ID", "Nazwa", "Ściana", "Szer. mm", "Wys. mm", "Gł. mm", "Szt."]);
  cabinets.forEach((cabinet, index) => schedule.addRow([
    index + 1, cabinet.name, cabinet.wall || "Do ustalenia",
    cabinet.width_mm, cabinet.height_mm, cabinet.depth_mm, cabinet.quantity,
  ]));

  const estimate = book.addWorksheet("Kosztorys");
  const area = estimateBoardArea(cabinets);
  const materials = design.materials;
  const front = String(materials?.fronts || "");
  const base = area.meters * pricing.basePricePerMeter;
  const frontExtra = /lakier/.test(front.toLowerCase()) ? pricing.fronts.lakier
    : /akryl/.test(front.toLowerCase()) ? pricing.fronts.akryl : 0;
  const lighting = materials?.lighting?.length ? pricing.accessories.led : 0;
  const midpoint = base + frontExtra + lighting;
  const round = (value: number) => Math.round(value / 100) * 100;
  estimate.addRows([
    ["Pozycja", "Materiał / reguła", "Ilość / PLN"],
    ["Korpus", materials?.carcass || "Płyta 18 mm", Number((area.carcass * 1.15).toFixed(2)), "m² z zapasem 15%"],
    ["Front", front || "Do ustalenia", Number((area.fronts * 1.15).toFixed(2)), "m² z zapasem 15%"],
    ["Plecy", "Szacunek powierzchni", Number((area.backs * 1.15).toFixed(2)), "m² z zapasem 15%"],
    ["Blat", materials?.countertop || "Do ustalenia", "", "Rodzaj i cenę sprawdź po wyborze dostawcy"],
    ["Zabudowa", `${area.meters.toFixed(2)} mb modułów × ${pricing.basePricePerMeter} zł`, round(base)],
    ["Dopłata za fronty", front || "Do ustalenia", frontExtra],
    ["Oświetlenie", "Szacunek", lighting],
    ["Przedział orientacyjny", "PLN, stawki modelowe DreamS AI", round(midpoint * 0.8), round(midpoint * 1.25)],
  ]);

  if (workshop) {
    scope.addRows([
      ["Korpus", "18 mm. Pełne boki, dno i wieniec pomiędzy bokami, jedna półka z luzem."],
      ["Głębokość", "Wymiary szafki traktowane jako wymiar korpusu bez frontu i bez pleców nakładanych."],
      ["Plecy", "Dolne nakładane 3 mm, wiszące HDF 3 mm wpuszczane od tyłu na listwy. Dobierz mocowanie do systemu."],
      ["Fronty", "Układ nakładany, szczeliny 3 mm. Zweryfikuj nakładanie i wiercenia w instrukcji wybranych zawiasów."],
      ["Zakres montażu", "Przed rozkrojem sprawdź szczeliny przy ścianach, blaty, cokoły i panele na rzeczywistym pomiarze. Dobierz kotwy do podłoża i obciążenia."],
      ["Wymiary cięcia", "Wymiary nominalne elementów po oklejeniu. Uzgodnij kompensację grubości ABS z zakładem rozkroju."],
    ]);

    const parts = book.addWorksheet("Formatki");
    parts.addRow(["Szafka", "Element", "Materiał", "Długość mm", "Szerokość mm", "Grubość mm", "Szt.", "Okleina"]);
    const hardware = book.addWorksheet("Okucia");
    hardware.addRow(["Szafka", "Okucie", "Szt.", "Specyfikacja"]);
    cabinets.forEach(({ width_mm: w, height_mm: h, depth_mm: d, quantity: q, category }, index) => {
      const cabinet = String(index + 1);
      const wall = category === "wiszaca";
      const doorCount = hingedFrontCount(w);
      const hingeCount = h > 900 ? 3 : 2;
      const insideW = w - 2 * thickness;
      const carcass = materials?.carcass || "Płyta korpusowa";
      const partRows: Part[] = [
        [cabinet, "Bok lewy i prawy", carcass, h, d, 18, 2 * q, "1 długa od frontu"],
        [cabinet, "Dno i wieniec", carcass, insideW, d, 18, 2 * q, "1 od frontu"],
        [cabinet, "Półka", carcass, insideW - 2, d - (wall ? 35 : 15), 18, q, "1 od frontu"],
        [cabinet, "Plecy", "HDF", wall ? h - 36 : h, wall ? insideW : w, 3, q, "—"],
        [cabinet, "Front", front || "Płyta frontowa", h - 3, (w - 3 * doorCount) / doorCount, 18, doorCount * q, "4 krawędzie"],
      ];
      if (wall) partRows.push([cabinet, "Listwy pod plecy", "Płyta korpusowa", insideW, 60, 18, 2 * q, "—"]);
      parts.addRows(partRows);
      const hardwareRows: Hardware[] = [
        [cabinet, "Zawias puszkowy z prowadnikiem", hingeCount * doorCount * q, "Do frontów nakładanych, dobierz wg ciężaru i tabeli producenta"],
        [cabinet, "Uchwyt z mocowaniem", doorCount * q, "Rozstaw według wybranego modelu"],
        [cabinet, "Podpórka półki", 4 * q, "Komplet na jedną półkę"],
        [cabinet, "Wkręty do połączeń korpusu", 8 * q, "Dobierz do grubości 18 mm"],
      ];
      if (wall) {
        hardwareRows.push([cabinet, "Komplet zawieszek L/P", q, "Razem z kompatybilną listwą montażową i kotwami dobranymi do ściany"]);
      } else {
        hardwareRows.push([cabinet, "Regulowana nóżka i klipsy cokołu", 4 * q, "Wysokość zgodna z pomiarem, klipsy od strony cokołu"]);
      }
      hardware.addRows(hardwareRows);
    });
  }

  for (const sheet of book.worksheets) {
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF242421" } };
    sheet.columns.forEach((column, index) => {
      column.width = index === 1 ? 66 : 22;
      column.alignment = { vertical: "middle", wrapText: true };
    });
  }
  return book.xlsx.writeBuffer();
}
