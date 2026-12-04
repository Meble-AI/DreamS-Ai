import type OpenAI from "openai";
import type { KitchenModule } from "@/lib/ai/designKitchen";

const upperDepthMm = 350;
const upperCabinetNote = "Front w jednej płaszczyźnie z sąsiednimi szafkami wiszącymi na tej ścianie.";

export const upperCabinetAlignment = `
GEOMETRIA WISZĄCEJ ZABUDOWY:
- Na każdej ścianie sąsiadujące szafki wiszące w tym samym ciągu mają wspólną płaszczyznę frontów i równą linię dolnej krawędzi. W perspektywie krawędzie zbiegają się zgodnie z kierunkiem tej ściany.
- Użyj głębokości korpusów z danych modułów. Standardowy ciąg wiszący ma 350 mm, także dla szafki z okapem w zabudowie. Nie dodawaj wysuniętej lub cofniętej bryły pośrodku ciągu.
- Słupek, dolna zabudowa, wyspa oraz samodzielny okap są osobnymi elementami. Zachowaj ich odrębne głębokości i nie wyrównuj ich z wiszącymi szafkami.
- Przy układzie L lub U zachowaj osobną linię frontów dla każdej ściany. Narożnik rozwiązuj blendą albo szafką narożną; unikaj kolizji frontów.
`.trim();

export function isUpperCabinet(module: KitchenModule) {
  if (module.category === "wiszaca") return true;
  return module.category === "narozna" &&
    /górn|gorn|wisząc|wiszac|upper/i.test(`${module.name} ${module.function}`);
}

export function alignUpperCabinets(modules: KitchenModule[]) {
  return modules.map((module) => {
    if (!isUpperCabinet(module)) return module;

    const notes = module.notes || "";
    return {
      ...module,
      depth_mm: upperDepthMm,
      notes: notes.includes(upperCabinetNote) ? notes : `${notes} ${upperCabinetNote}`.trim(),
    };
  });
}

export async function inspectUpperCabinets(openai: OpenAI, png: string) {
  const result = await openai.chat.completions.create({
    model: "gpt-4.1",
    response_format: { type: "json_object" },
    max_completion_tokens: 100,
    messages: [
      {
        role: "system",
        content: 'Oceń wyłącznie geometrię widocznych wiszących szafek. Zwróć JSON {"obvious_step":true} tylko jeżeli na tej samej ścianie jedna zwykła szafka wisząca w ciągu wyraźnie wystaje przed fronty sąsiadek lub jest względem nich cofnięta. Przejście między ścianami, perspektywa, grubość uchwytów, odrębny okap i słupki nie są błędami. Jeśli nie widać wystarczająco dużo lub masz wątpliwości, zwróć {"obvious_step":false}.',
      },
      {
        role: "user",
        content: [{
          type: "image_url",
          image_url: { url: `data:image/png;base64,${png}`, detail: "high" },
        }],
      },
    ],
  }, { timeout: 15000, maxRetries: 0 });

  return JSON.parse(result.choices[0]?.message.content || "{}").obvious_step === true;
}
