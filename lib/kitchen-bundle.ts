import JSZip from "jszip";
import { jsPDF } from "jspdf";
import { cabinetDocumentId, cabinetSchedule, kitchenWorkbook } from "@/lib/kitchen-documents";
import { type KitchenDesign } from "@/lib/ai/designKitchen";
import { type SheetSettings } from "@/lib/board-cut-plan";
import { hingedFrontCount } from "@/lib/cabinet-fronts";

type Cabinets = ReturnType<typeof cabinetSchedule>;

export function savedVisualization(value: unknown) {
  if (typeof value !== "string" || value.length > 3_000_000) return null;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  return match ? { extension: match[1] === "jpeg" ? "jpg" : match[1], bytes: Buffer.from(match[2], "base64") } : null;
}

function cabinetDrawing(cabinets: Cabinets, design: KitchenDesign) {
  const pdf = new jsPDF({ orientation: "landscape" });
  const groups = new Map<string, { cabinet: Cabinets[number]; id: string }[]>();
  cabinets.forEach((cabinet, index) => {
    const wall = cabinet.wall?.trim() || "do ustalenia";
    const group = groups.get(wall) ?? [];
    group.push({ cabinet, id: cabinetDocumentId(cabinet.wall, index) });
    groups.set(wall, group);
  });
  const ascii = (value: string) => value.replace(/ł/g, "l").replace(/Ł/g, "L").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^ -~]/g, "").slice(0, 65);
  const title = ascii(design.project_name || "Projekt kuchni");
  pdf.setProperties({ title: `DreamS AI - ${title}`, subject: "Rzut i elewacja korpusow" });
  let page = 0;
  for (const [wall, group] of groups) {
    for (const upper of [false, true]) {
      const row = group.filter(({ cabinet }) => (cabinet.category === "wiszaca") === upper)
        .flatMap(({ cabinet, id }) => Array.from({ length: cabinet.quantity }, (_, index) =>
          ({ cabinet, id, copy: index + 1 })));
      for (let offset = 0; offset < row.length; offset += 5) {
        const batch = row.slice(offset, offset + 5);
        if (page++) pdf.addPage();
        const total = batch.reduce((sum, { cabinet }) => sum + cabinet.width_mm, 0);
        const scale = Math.min(0.055, 224 / total);
        pdf.setFillColor(23, 38, 48);
        pdf.rect(0, 0, 297, 32, "F");
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(10);
        pdf.text("DREAMS AI  /  DOKUMENTACJA DIY", 16, 11);
        pdf.setFontSize(18);
        pdf.text(title, 16, 23);
        pdf.setTextColor(23, 38, 48);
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
          if (hingedFrontCount(cabinet.width_mm) === 2) pdf.line(x + width / 2, 115 - height, x + width / 2, 115);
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
  zip.file("02_Rzut_i_elewacja.pdf", cabinetDrawing(cabinets, design));
  zip.file("03_Kosztorys.xlsx", estimate);
  zip.file("04_Pakiet_DIY.xlsx", workshop);
  return zip.generateAsync({ type: "uint8array" });
}
