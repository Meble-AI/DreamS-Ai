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

export async function inspectCabinetRender(
  openai: OpenAI,
  png: string,
  moduleLayout: string,
  reviewUpperAlignment: boolean,
  reviewFronts: boolean,
) {
  const result = await openai.chat.completions.create({
    model: "gpt-4.1",
    response_format: { type: "json_object" },
    max_completion_tokens: 100,
    messages: [
      {
        role: "system",
        content: `Zwróć JSON {"obvious_step":boolean,"wrong_front_count":boolean}.
${reviewUpperAlignment ? "Obvious_step ustaw na true tylko wtedy, gdy jedna zwykła szafka wisząca wyraźnie wystaje lub jest cofnięta względem sąsiadek na tej samej ścianie. Wyłącz perspektywę, narożniki, uchwyty, okap samodzielny i słupki." : "Obvious_step ustaw na false."}
${reviewFronts ? "Wrong_front_count ustaw na true tylko przy oczywistej niezgodności liczby drzwi uchylnych z danymi modułu, który da się jednoznacznie przyporządkować do widocznej szafki. Dwa fronty mają pionową szczelinę pośrodku korpusu. Pomiń szuflady, AGD, klapy, wnęki i narożniki. Nie zgaduj szerokości w milimetrach z perspektywy." : "Wrong_front_count ustaw na false."}
Jeśli widok jest nieczytelny lub nie da się dopasować modułu, użyj false.`,
      },
      {
        role: "user",
        content: [{ type: "text", text: moduleLayout }, {
          type: "image_url",
          image_url: { url: `data:image/png;base64,${png}`, detail: "high" },
        }],
      },
    ],
  }, { timeout: 15000, maxRetries: 0 });

  const inspection = JSON.parse(result.choices[0]?.message.content || "{}");
  return [
    reviewUpperAlignment && inspection.obvious_step === true && "uskok sąsiadujących górnych frontów",
    reviewFronts && inspection.wrong_front_count === true && "liczba drzwi uchylnych niezgodna z danymi modułu",
  ].filter(Boolean).join(" oraz ");
}
