import JSZip from "jszip";
import { jsPDF } from "jspdf";
import { cabinetSchedule, kitchenWorkbook } from "@/lib/kitchen-documents";
import { type KitchenDesign } from "@/lib/ai/designKitchen";
import { type SheetSettings } from "@/lib/board-cut-plan";
import { hingedFrontCount } from "@/lib/cabinet-fronts";

type Cabinets = ReturnType<typeof cabinetSchedule>;

export function savedVisualization(value: unknown) {
  if (typeof value !== "string" || value.length > 3_000_000) return null;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  return match ? { extension: match[1] === "jpeg" ? "jpg" : match[1], bytes: Buffer.from(match[2], "base64") } : null;
}

function cabinetDrawing(cabinets: Cabinets) {
  const pdf = new jsPDF({ orientation: "landscape" });
  const groups = new Map<string, { cabinet: Cabinets[number]; label: number }[]>();
  cabinets.forEach((cabinet, index) => {
    const wall = cabinet.wall?.trim() || "?";
    const group = groups.get(wall) ?? [];
    group.push({ cabinet, label: index + 1 });
    groups.set(wall, group);
  });
  const ascii = (value: string) => value.replace(/ł/g, "l").replace(/Ł/g, "L").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^ -~]/g, "").slice(0, 60);
  for (const [wall, group] of groups) {
    if (wall !== groups.keys().next().value) pdf.addPage();
    pdf.setFontSize(19);
    pdf.text(`DreamS AI | Rzut i elewacja | Sciana ${ascii(wall)}`, 15, 17);
    pdf.setFontSize(10);
    pdf.text("Schemat szafek w kolejnosci zestawienia. Wymiary w mm.", 15, 25);
    pdf.text("Projekt nie zawiera wspolrzednych montazowych. Przerwy, AGD i wysokosc montazu sprawdz na miejscu.", 15, 32);
    const expanded = group.flatMap(({ cabinet, label }) =>
      Array.from({ length: cabinet.quantity }, (_, index) => ({ cabinet, id: `${label}.${index + 1}` })));
    const tiers = [expanded.filter(({ cabinet }) => cabinet.category === "wiszaca"),
      expanded.filter(({ cabinet }) => cabinet.category !== "wiszaca")];
    const perPage = 6;
    const pages = Math.ceil(Math.max(...tiers.map((tier) => tier.length)) / perPage);
    for (let page = 0; page < pages; page++) {
      if (page > 0) {
        pdf.addPage();
        pdf.setFontSize(13);
        pdf.text(`Sciana ${ascii(wall)} | ciag dalszy ${page + 1}/${pages}`, 15, 18);
      }
      for (const [tier, items] of tiers.entries()) {
        const batch = items.slice(page * perPage, (page + 1) * perPage);
        const scale = 0.045;
        pdf.setFontSize(10);
        pdf.text(tier === 0 ? "Szafki wiszace" : "Szafki dolne", 15, tier === 0 ? 44 : 123);
        for (const [column, { cabinet, id }] of batch.entries()) {
          const x = 15 + column * 45;
          const y = tier === 0 ? 95 : 175;
          const width = cabinet.width_mm * scale;
          const height = cabinet.height_mm * scale;
          pdf.setDrawColor(53, 78, 89);
          pdf.setFillColor(232, 240, 242);
          pdf.rect(x, y - height, width, height, "FD");
          if (hingedFrontCount(cabinet.width_mm) === 2) pdf.line(x + width / 2, y - height, x + width / 2, y);
          pdf.setFontSize(8);
          pdf.text(`#${id} | ${cabinet.width_mm} x ${cabinet.height_mm}`, x, y + 4);
          pdf.rect(x, y + 8, width, cabinet.depth_mm * 0.026);
          pdf.text(`Rzut: ${cabinet.width_mm} x ${cabinet.depth_mm}`, x, y + 29);
        }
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
  zip.file("02_Rzut_i_elewacja.pdf", cabinetDrawing(cabinets));
  zip.file("03_Kosztorys.xlsx", estimate);
  zip.file("04_Pakiet_DIY.xlsx", workshop);
  return zip.generateAsync({ type: "uint8array" });
}
