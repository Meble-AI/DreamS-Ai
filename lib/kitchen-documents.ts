import ExcelJS from "exceljs";
import sharp from "sharp";
import { planBoardCuts, sheetSettings, type SheetPart, type SheetSettings } from "@/lib/board-cut-plan";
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

export function cabinetDocumentId(wall: string | null, index: number) {
  const prefix = wall?.trim().toUpperCase().match(/^(?:ŚCIANA\s+)?([A-Z0-9]{1,6})$/)?.[1] ?? "SZ";
  return `${prefix}-${String(index + 1).padStart(2, "0")}`;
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

export function kitchenEstimateSummary(cabinets: Module[], design: KitchenDesign) {
  const area = estimateBoardArea(cabinets);
  const materials = design.materials;
  const front = String(materials?.fronts || "");
  const base = area.meters * pricing.basePricePerMeter;
  const frontExtra = /lakier/.test(front.toLowerCase()) ? pricing.fronts.lakier
    : /akryl/.test(front.toLowerCase()) ? pricing.fronts.akryl : 0;
  const lighting = materials?.lighting?.length ? pricing.accessories.led : 0;
  const midpoint = base + frontExtra + lighting;
  const round = (value: number) => Math.round(value / 100) * 100;
  return { area, materials, front, base: round(base), frontExtra, lighting, low: round(midpoint * 0.8), high: round(midpoint * 1.25) };
}

export async function kitchenWorkbook(cabinets: Module[], design: KitchenDesign, workshop: boolean, settings: SheetSettings = sheetSettings) {
  const book = new ExcelJS.Workbook();
  book.creator = "DreamS AI";
  const scope = book.addWorksheet("Założenia");
  scope.addRows([
    ["DreamS AI", workshop ? "Pakiet DIY" : "Kosztorys orientacyjny"],
    ["Wymiary", "Sprawdź na miejscu szerokość, wysokość, głębokość i kąty ścian."],
    ["Wycena", "Przedział orientacyjny w PLN. AGD, montaż, transport oraz prace instalacyjne wyceniane osobno."],
    ["Kontakt", "DreamS Meble · biuro@dreams-meble.pl"],
  ]);
  const schedule = book.addWorksheet("Szafki");
  schedule.addRow(["ID", "Nazwa", "Ściana", "Szer. mm", "Wys. mm", "Gł. mm", "Szt."]);
  cabinets.forEach((cabinet, index) => schedule.addRow([
    cabinetDocumentId(cabinet.wall, index), cabinet.name, cabinet.wall || "Do ustalenia",
    cabinet.width_mm, cabinet.height_mm, cabinet.depth_mm, cabinet.quantity,
  ]));

  const estimate = book.addWorksheet("Kosztorys");
  const { area, materials, front, base, frontExtra, lighting, low, high } = kitchenEstimateSummary(cabinets, design);
  estimate.addRows([
    ["Pozycja", "Materiał / reguła", "Ilość lub kwota od", "Jednostka / uwagi", "Kwota do (PLN)"],
    ["Korpus", materials?.carcass || "Płyta 18 mm", Number((area.carcass * 1.15).toFixed(2)), "m² z zapasem 15%"],
    ["Front", front || "Do ustalenia", Number((area.fronts * 1.15).toFixed(2)), "m² z zapasem 15%"],
    ["Plecy", "Szacunek powierzchni", Number((area.backs * 1.15).toFixed(2)), "m² z zapasem 15%"],
    ["Blat", materials?.countertop || "Do ustalenia", "", "Rodzaj i cenę sprawdź po wyborze dostawcy"],
    ["Zabudowa", `${area.meters.toFixed(2)} mb modułów × ${pricing.basePricePerMeter} zł`, base],
    ["Dopłata za fronty", front || "Do ustalenia", frontExtra],
    ["Oświetlenie", "Szacunek", lighting],
    ["Przedział orientacyjny", "PLN, stawki modelowe DreamS AI", low, "PLN", high],
  ]);

  if (workshop) {
    scope.addRows([
      ["Korpus", "18 mm. Pełne boki, dno i wieniec pomiędzy bokami, jedna półka z luzem."],
      ["Głębokość", "Wymiary szafki traktowane jako wymiar korpusu bez frontu i bez pleców nakładanych."],
      ["Plecy", "Dolne nakładane 3 mm, wiszące HDF 3 mm wpuszczane od tyłu na listwy. Dobierz mocowanie do systemu."],
      ["Fronty", "Układ nakładany, szczeliny 3 mm. Zweryfikuj nakładanie i wiercenia w instrukcji wybranych zawiasów."],
      ["Zakres montażu", "Przed rozkrojem sprawdź szczeliny przy ścianach, blaty, cokoły i panele na rzeczywistym pomiarze. Dobierz kotwy do podłoża i obciążenia."],
      ["Okleinowanie", "Cztery krawędzie po kolei: długość 1, szerokość 1, długość 2, szerokość 2. Wartości w mm na sztukę. 0 oznacza krawędź bez okleiny."],
      ["Wymiary cięcia", "Wymiary nominalne po oklejeniu. Przed przekazaniem zamówienia ustal kompensację grubości ABS i potwierdź wymiar surowej formatki."],
      ["Rozkrój płyt", `Układ pasowy dla orientacyjnej płyty ${settings.length} × ${settings.width} mm, rzaz ${settings.kerf} mm, brzegowanie ${settings.trim} mm z każdej strony. Wymiar po brzegowaniu ${settings.length - 2 * settings.trim} × ${settings.width - 2 * settings.trim} mm. Rzaz jest liczony między pasami i formatkami. Zweryfikuj format każdej płyty i HDF z dostawcą.`],
      ["Współrzędne", "X liczony wzdłuż długości płyty, Y wzdłuż szerokości, od tego samego narożnika. Najpierw rozdziel pasy wzdłuż długości, potem skróć pasy na formatki. Zachowano orientację dekoru przez brak obrotu elementów."],
    ]);

    const parts = book.addWorksheet("Formatki");
    parts.addRow(["Szafka", "Element", "Materiał", "Długość mm", "Szerokość mm", "Grubość mm", "Szt.", "Okleina", "ID formatki", "Długość okleiny 1 (mm)", "Szerokość okleiny 1 (mm)", "Długość okleiny 2 (mm)", "Szerokość okleiny 2 (mm)", "Kierunek dekoru"]);
    const cutParts: SheetPart[] = [];
    const hardware = book.addWorksheet("Okucia");
    hardware.addRow(["Szafka", "Okucie", "Szt.", "Specyfikacja"]);
    cabinets.forEach(({ width_mm: w, height_mm: h, depth_mm: d, quantity: q, category, wall: wallName }, index) => {
      const cabinet = cabinetDocumentId(wallName, index);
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
      if (wall) partRows.push([cabinet, "Listwy pod plecy", carcass, insideW, 60, 18, 2 * q, "—"]);
      partRows.forEach((row, partIndex) => {
        const [cabinetId, name, material, length, width, boardThickness, quantity, edging] = row;
        const id = `${cabinetId}-${partIndex + 1}`;
        const group = name === "Front" ? "Fronty" : name === "Plecy" ? "Plecy" : "Korpus";
        cutParts.push({ id, cabinet: cabinetId, name, group, material, length, width, thickness: boardThickness, quantity, edging });
        const edges = group === "Fronty" ? [length, width, length, width]
          : edging === "—" ? [0, 0, 0, 0] : [length, 0, 0, 0];
        parts.addRow([...row, id, ...edges, group === "Plecy" ? "—" : "Wzdłuż długości formatki"]);

      });
      const hardwareRows: Hardware[] = [
        [cabinet, "Zawias puszkowy z prowadnikiem", hingeCount * doorCount * q, "Do frontów nakładanych, dobierz wg ciężaru i tabeli producenta"],
        [cabinet, "Uchwyt z mocowaniem", doorCount * q, "Rozstaw według wybranego modelu"],
        [cabinet, "Podpórka półki", 4 * q, "Komplet na jedną półkę"],
        [cabinet, "Wkręty do połączeń korpusu", 8 * q, "Dobierz do grubości 18 mm"],
      ];
      if (wall) {
        hardwareRows.push([cabinet, "Komplet zawieszek L/P", q, "Razem z kompatybilną listwą montażową i kotwami dobranymi do ściany"]);
      } else {
        hardwareRows.push(
          [cabinet, "Regulowana nóżka", 4 * q, "Wysokość zgodna z projektem cokołu"],
          [cabinet, "Klips cokołu", 2 * q, "Po jednym na każdą przednią nóżkę w standardowym wariancie"],
        );
      }
      hardware.addRows(hardwareRows);
    });

    const cutPlan = planBoardCuts(cutParts, settings);
    const summary = book.addWorksheet("Podsumowanie płyt");
    summary.addRow(["Materiał", "Rodzaj", "Grubość mm", "Format mm", "Liczba płyt"]);
    const stockCounts = new Map<string, { stock: SheetPart; count: number }>();
    for (const { stock } of cutPlan.sheets) {
      const key = JSON.stringify([stock.material, stock.group, stock.thickness]);
      const entry = stockCounts.get(key);
      if (entry) {
        entry.count += 1;
      } else {
        stockCounts.set(key, { stock, count: 1 });
      }
    }
    const format = `${settings.width} × ${settings.length}`;
    for (const { stock, count } of stockCounts.values()) {
      summary.addRow([stock.material, stock.group, stock.thickness, format, count]);
    }
    summary.addRow(["Razem", "", "", format, cutPlan.sheets.length]).font = { bold: true };
    if (cutPlan.unplaced.length) {
      const count = cutPlan.unplaced.reduce((total, part) => total + part.quantity, 0);
      summary.addRow(["Formatki poza formatem płyty — sztuki nieuwzględnione w planie", "", "", "", count]);
      summary.getRow(summary.rowCount).height = 42;
    }

    const stock = book.addWorksheet("Płyty");
    stock.addRow(["Płyta", "Materiał", "Grupa", "Grubość mm", "Długość mm", "Szerokość mm", "Formatek", "Wykorzystanie"]);
    const cuts = book.addWorksheet("Rozkrój");
    cuts.addRow(["Płyta", "Element", "ID sztuki", "Szafka", "Pas", "X mm", "Y mm", "Długość mm", "Szerokość mm", "Okleina"]);

    const diagrams = book.addWorksheet("Schematy płyt");
    diagrams.addRow(["Schematy cięcia", "Szary: brzegowanie. Niebieski: formatka. Jasne pole: pozostały obszar. Wymiary i współrzędne w arkuszu Rozkrój."]);
    for (const [index, sheet] of cutPlan.sheets.entries()) {
      const sheetId = index + 1;
      const title = diagrams.addRow([
        `Płyta ${sheetId}`,
        `${sheet.stock.material} · ${sheet.stock.thickness} mm · ${settings.length} × ${settings.width} mm`,
      ]);
      const shapes = sheet.placements.map(({ part, x, y, copy }) => {
        const label = `${part.id}/${copy}`;
        const size = Math.min(42, part.width / 2, part.length / (label.length * 0.75));
        return `<rect x="${x}" y="${y}" width="${part.length}" height="${part.width}" fill="#b9ddf0" stroke="#31536b" stroke-width="2"/><text x="${x + part.length / 2}" y="${y + part.width / 2 + size / 3}" font-size="${size}" text-anchor="middle">${label}</text>`;
      }).join("");
      const height = Math.round(660 * settings.width / settings.length);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="660" height="${height}" viewBox="0 0 ${settings.length} ${settings.width}">
        <rect width="100%" height="100%" fill="#7b8388"/>
        <rect x="${settings.trim}" y="${settings.trim}" width="${settings.length - 2 * settings.trim}" height="${settings.width - 2 * settings.trim}" fill="#f3f5f6"/>
        ${shapes}
      </svg>`;
      const image = await sharp(Buffer.from(svg)).png().toBuffer();
      const imageId = book.addImage({ base64: image.toString("base64"), extension: "png" });
      diagrams.addImage(imageId, { tl: { col: 0, row: title.number }, ext: { width: 660, height } });
      for (let row = 1; row <= Math.ceil(height / 20) + 1; row++) {
        diagrams.addRow([]).height = 15;
      }
      const usedArea = sheet.placements.reduce((total, { part }) => total + part.length * part.width, 0);
      stock.addRow([
        sheetId, sheet.stock.material, sheet.stock.group, sheet.stock.thickness,
        settings.length, settings.width, sheet.placements.length,
        usedArea / (settings.length * settings.width),
      ]).getCell(8).numFmt = "0.0%";
      sheet.placements.forEach(({ part, copy, strip, x, y }) => {
        cuts.addRow([
          sheetId, part.name, `${part.id}/${copy}`, part.cabinet, strip, x, y, part.length, part.width, part.edging,
        ]);
      });
    }

    if (cutPlan.unplaced.length) {
      const oversized = book.addWorksheet("Poza formatem płyty");
      oversized.addRow(["ID", "Element", "Długość mm", "Szerokość mm", "Szt."]);
      cutPlan.unplaced.forEach((part) => oversized.addRow([part.id, part.name, part.length, part.width, part.quantity]));
    }
  }

  for (const sheet of book.worksheets) {
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:1" };
    sheet.getRow(1).height = 30;
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF242421" } };
    sheet.columns.forEach((column, index) => {
      column.width = index === 1 ? 66 : 22;
      column.alignment = { vertical: "middle", wrapText: true };
    });
  }
  return book.xlsx.writeBuffer();
}
