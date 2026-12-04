export type SheetPart = {
  id: string;
  cabinet: string;
  name: string;
  group: "Korpus" | "Fronty" | "Plecy";
  material: string;
  thickness: number;
  length: number;
  width: number;
  quantity: number;
  edging: string;
};

export const sheetSettings = { length: 2800, width: 2070, trim: 10, kerf: 4 };
export type SheetSettings = typeof sheetSettings;
export const cutSettingLimits = { trim: 50, kerf: 10 };
export type CutSettings = Pick<SheetSettings, "trim" | "kerf">;

export function validCutSettings(value: unknown): value is CutSettings {
  if (!value || typeof value !== "object" || !("trim" in value) || !("kerf" in value)) return false;
  const { trim, kerf } = value;
  return typeof trim === "number" && Number.isFinite(trim) && trim >= 0 && trim <= cutSettingLimits.trim &&
    typeof kerf === "number" && Number.isFinite(kerf) && kerf > 0 && kerf <= cutSettingLimits.kerf;
}

type Placement = {
  part: SheetPart;
  copy: number;
  strip: number;
  x: number;
  y: number;
};

type Strip = { width: number; usedLength: number; y: number };
type Sheet = {
  stock: SheetPart;
  usedWidth: number;
  strips: Strip[];
  placements: Placement[];
};

export function planBoardCuts(parts: SheetPart[], settings: SheetSettings = sheetSettings) {
  const { length, width, trim, kerf } = settings;
  const usableLength = length - 2 * trim;
  const usableWidth = width - 2 * trim;
  const groups = new Map<string, Sheet[]>();
  const unplaced: SheetPart[] = [];
  const sorted = [...parts].sort((a, b) => b.width - a.width || b.length - a.length);

  for (const part of sorted) {
    // All parts retain their original grain direction. Stock groups never mix.
    if (part.length > usableLength || part.width > usableWidth) {
      unplaced.push(part);
      continue;
    }

    const key = JSON.stringify([part.group, part.material, part.thickness]);
    const sheets = groups.get(key) ?? [];
    groups.set(key, sheets);

    for (let copy = 1; copy <= part.quantity; copy += 1) {
      let sheet = sheets.find((candidate) => candidate.strips.some(
        (strip) => strip.width === part.width && strip.usedLength + part.length <= usableLength,
      ));
      if (!sheet) {
        sheet = sheets.find((candidate) => candidate.usedWidth + part.width <= usableWidth);
      }
      if (!sheet) {
        sheet = { stock: part, usedWidth: 0, strips: [], placements: [] };
        sheets.push(sheet);
      }

      let strip = sheet.strips.find((candidate) =>
        candidate.width === part.width && candidate.usedLength + part.length <= usableLength,
      );
      if (!strip) {
        strip = { width: part.width, usedLength: 0, y: trim + sheet.usedWidth };
        sheet.strips.push(strip);
        sheet.usedWidth += part.width + kerf;
      }

      sheet.placements.push({
        part, copy, strip: sheet.strips.indexOf(strip) + 1,
        x: trim + strip.usedLength, y: strip.y,
      });
      strip.usedLength += part.length + kerf;
    }
  }

  return { sheets: [...groups.values()].flat(), unplaced };
}
