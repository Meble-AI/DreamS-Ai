import JSZip from "jszip";
import sharp from "sharp";
import { jsPDF } from "jspdf";
import { cabinetDocumentId, cabinetSchedule, kitchenEstimateSummary, kitchenWorkbook } from "@/lib/kitchen-documents";
import { type KitchenDesign } from "@/lib/ai/designKitchen";
import { type SheetSettings } from "@/lib/board-cut-plan";
import { moduleFrontCount } from "@/lib/cabinet-fronts";

type Cabinets = ReturnType<typeof cabinetSchedule>;

export function savedVisualization(value: unknown) {
  if (typeof value !== "string" || value.length > 3_000_000) return null;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  return match ? { extension: match[1] === "jpeg" ? "jpg" : match[1], bytes: Buffer.from(match[2], "base64") } : null;
}

type Visualization = NonNullable<ReturnType<typeof savedVisualization>>;
const ascii = (value: string) => value.replace(/ł/g, "l").replace(/Ł/g, "L").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^ -~]/g, "").slice(0, 65);
const money = (value: number) => value.toLocaleString("pl-PL").replace(/\s/g, " ") + " PLN";

function pageHeader(pdf: jsPDF, label: string, title: string) {
  pdf.setFillColor(23, 38, 48);
  pdf.rect(0, 0, 297, 32, "F");
  pdf.setTextColor(243, 211, 155);
  pdf.setFontSize(10);
  pdf.text(`DREAMS MEBLE  /  ${label}`, 16, 11);
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(18);
  pdf.text(title, 16, 23, { maxWidth: 265 });
  pdf.setTextColor(23, 38, 48);
}

export async function kitchenPresentation(cabinets: Cabinets, design: KitchenDesign, visualization: Visualization) {
  const pdf = new jsPDF({ orientation: "landscape" });
  const groups = new Map<string, { cabinet: Cabinets[number]; id: string }[]>();
  cabinets.forEach((cabinet, index) => {
    const wall = cabinet.wall?.trim() || "do ustalenia";
    const group = groups.get(wall) ?? [];
    group.push({ cabinet, id: cabinetDocumentId(cabinet.wall, index) });
    groups.set(wall, group);
  });
  const title = ascii(design.project_name || "Projekt kuchni");
  pdf.setProperties({ title: `DreamS AI - ${title}`, subject: "Wizualizacja, projekt i kosztorys" });
  pageHeader(pdf, "PROJEKT I KOSZTORYS", title);
  const photo = await sharp(visualization.bytes, { limitInputPixels: 20_000_000 })
    .rotate().resize(1350, 850, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 })
    .toBuffer({ resolveWithObject: true });
  const imageScale = Math.min(163 / photo.info.width, 137 / photo.info.height);
  const imageW = photo.info.width * imageScale;
  const imageH = photo.info.height * imageScale;
  pdf.addImage(new Uint8Array(photo.data), "JPEG", 16 + (163 - imageW) / 2, 42 + (137 - imageH) / 2, imageW, imageH);
  const estimate = kitchenEstimateSummary(cabinets, design);
  pdf.setFillColor(236, 242, 243);
  pdf.roundedRect(189, 42, 92, 48, 3, 3, "F");
  pdf.setFontSize(10);
  pdf.text("ORIENTACYJNY KOSZT ZABUDOWY", 195, 53);
  pdf.setFontSize(15);
  pdf.text(`${money(estimate.low)} - ${money(estimate.high)}`, 195, 67, { maxWidth: 80 });
  pdf.setFontSize(10);
  pdf.text(`Kwota bazowa: ${money(estimate.base)}`, 195, 83);
  pdf.text([
    `Liczba szafek: ${cabinets.reduce((total, cabinet) => total + cabinet.quantity, 0)}`,
    `Korpus: ${(estimate.area.carcass * 1.15).toFixed(2)} m2`,
    `Fronty: ${(estimate.area.fronts * 1.15).toFixed(2)} m2`,
    `Plecy: ${(estimate.area.backs * 1.15).toFixed(2)} m2`,
    "Powierzchnie z zapasem 15%.",
  ], 195, 105, { lineHeightFactor: 1.65 });
  pdf.text("AGD, montaz, transport i instalacje wyceniane osobno.", 195, 145, { maxWidth: 80 });
  pdf.text("Rzuty i elewacje znajduja sie na kolejnych stronach.", 195, 163, { maxWidth: 80 });
  pdf.text("Wizualizacja koncepcyjna", 16, 185);
  pdf.text("Kontakt: biuro@dreams-meble.pl", 16, 196);
  let page = 1;
  const wallA = [...groups].find(([wall]) => /^(?:sciana )?A$/i.test(ascii(wall)))?.[1];
  const wallB = [...groups].find(([wall]) => /^(?:sciana )?B$/i.test(ascii(wall)))?.[1];
  if (wallA && wallB && groups.size === 2 && /(?:^|\s|["„])L(?:$|\s|["”])/i.test(design.layout || "") && !design.island?.included) {
    pdf.addPage();
    page++;
    pageHeader(pdf, "RZUT Z GORY", "Uklad L - sciany A i B");
    const corner = Math.max(...cabinets.map((cabinet) => cabinet.depth_mm)) + 30;
    const runs = [wallA, wallB].map((group) => [false, true].map((upper) => group
      .filter(({ cabinet }) => (cabinet.category === "wiszaca") === upper)
      .flatMap(({ cabinet, id }) => Array.from({ length: cabinet.quantity }, (_, index) =>
        ({ width: cabinet.width_mm, depth: cabinet.depth_mm, id: `${id}/${index + 1}` })))));
    const totals = runs.map((wall) => corner + Math.max(...wall.map((tier) => tier.reduce((sum, item) => sum + item.width, 0))));
    const scale = Math.min(0.078, 178 / totals[0], 119 / totals[1]);
    const x = 70;
    const y = 55;
    pdf.setDrawColor(53, 78, 89);
    pdf.line(x, y, x + totals[0] * scale, y);
    pdf.line(x, y, x, y + totals[1] * scale);
    for (const [wall, tiers] of runs.entries()) {
      for (const [tier, items] of tiers.entries()) {
        let start = corner;
        pdf.setLineDashPattern(tier ? [1.4, 1.1] : [], 0);
        for (const item of items) {
          const left = wall ? x : x + start * scale;
          const top = wall ? y + start * scale : y;
          const width = (wall ? item.depth : item.width) * scale;
          const height = (wall ? item.width : item.depth) * scale;
          pdf.setFillColor(232, 241, 243);
          pdf.rect(left, top, width, height, tier ? "S" : "FD");
          if (!tier && width >= 12 && height >= 8) {
            pdf.setFontSize(7);
            pdf.text(item.id, left + width / 2, top + height - 2, { align: "center" });
          }
          start += item.width;
        }
      }
      pdf.setLineDashPattern([], 0);
    }
    pdf.setFontSize(9);
    pdf.text(`A: ${totals[0]} mm do konca najdluzszego korpusu`, x, 47);
    pdf.text(`B: ${totals[1]} mm do konca najdluzszego korpusu`, x - 10, y + totals[1] * scale, { angle: 90 });
    pdf.text(`Odsuniecie od naroznika: ${corner} mm (zalozenie do podgladu).`, 16, 189);
    pdf.text("Linia przerywana: szafki wiszace. Uklad przyjety z kolejnosci zestawienia.", 16, 197);
  }
  for (const [wall, group] of groups) {
    for (const upper of [false, true]) {
      const row = group.filter(({ cabinet }) => (cabinet.category === "wiszaca") === upper)
        .flatMap(({ cabinet, id }) => Array.from({ length: cabinet.quantity }, (_, index) =>
          ({ cabinet, id, copy: index + 1 })));
      for (let offset = 0; offset < row.length; offset += 5) {
        const batch = row.slice(offset, offset + 5);
        if (page++) pdf.addPage();
        const total = batch.reduce((sum, { cabinet }) => sum + cabinet.width_mm, 0);
        const scale = Math.min(0.055, 224 / total,
          52 / Math.max(...batch.map(({ cabinet }) => cabinet.height_mm)),
          34 / Math.max(...batch.map(({ cabinet }) => cabinet.depth_mm)));
        pageHeader(pdf, "RZUT I ELEWACJA", title);
        pdf.setFontSize(12);
        pdf.text(`Sciana ${ascii(wall)}  |  Szafki ${upper ? "wiszace" : "dolne"}  |  Odcinek ${Math.floor(offset / 5) + 1}`, 16, 44);
        pdf.setFontSize(9);
        pdf.text("ELEWACJA KORPUSOW", 16, 55);
        pdf.text("RZUT Z GORY", 16, 140);
        pdf.setDrawColor(53, 78, 89);
        pdf.setLineWidth(0.25);
        let x = 26;
        for (const { cabinet, id, copy } of batch) {
          const width = cabinet.width_mm * scale;
          const height = cabinet.height_mm * scale;
          const depth = cabinet.depth_mm * scale;
          pdf.setFillColor(234, 241, 243);
          pdf.rect(x, 115 - height, width, height, "FD");
          if (moduleFrontCount(cabinet) === 2) pdf.line(x + width / 2, 115 - height, x + width / 2, 115);
          pdf.rect(x, 145, width, depth, "FD");
          pdf.setFontSize(width < 13 ? 6 : 8);
          pdf.text(`${id}/${copy}`, x + width / 2, 111, { align: "center" });
          pdf.text(String(cabinet.height_mm), x + width / 2, 114 - height, { align: "center" });
          pdf.text(String(cabinet.depth_mm), x + width / 2, 142 + depth, { align: "center" });
          pdf.line(x, 115, x, 125);
          pdf.text(String(cabinet.width_mm), x + width / 2, 121, { align: "center" });
          x += width;
        }
        pdf.line(x, 115, x, 125);
        pdf.line(26, 123, x, 123);
        pdf.setFontSize(9);
        pdf.text(`Suma szerokosci odcinka: ${total} mm`, 26, 131);
        pdf.setDrawColor(175, 186, 190);
        pdf.line(16, 185, 281, 185);
        pdf.text("Wymiary w mm. ID szafki odpowiada zestawieniu w Excelu; liczba po ukosniku oznacza sztuke.", 16, 191);
        pdf.text("Kolejnosc z zestawienia. Polozenie AGD, przerwy i wysokosci montazu wymagaja potwierdzenia na pomiarze.", 16, 197);
        pdf.text(String(page), 281, 197, { align: "right" });
      }
    }
  }
  return pdf.output("arraybuffer");
}

export async function kitchenBundle(cabinets: Cabinets, design: KitchenDesign, settings: SheetSettings, visualization: NonNullable<ReturnType<typeof savedVisualization>>) {
  const zip = new JSZip();
  const [estimate, workshop] = await Promise.all([
    kitchenWorkbook(cabinets, design, false),
    kitchenWorkbook(cabinets, design, true, settings),
  ]);
  zip.file(`01_Wizualizacja.${visualization.extension}`, visualization.bytes);
  zip.file("02_Projekt_i_Kosztorys.pdf", await kitchenPresentation(cabinets, design, visualization));
  zip.file("03_Kosztorys.xlsx", estimate);
  zip.file("04_Pakiet_DIY.xlsx", workshop);
  return zip.generateAsync({ type: "uint8array" });
}
