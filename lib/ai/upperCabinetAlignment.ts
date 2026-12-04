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

export const verticalCabinetAxes = `
WSPÓLNE OSIE ZABUDOWY:
- Rozplanuj osobno każdą ścianę. Rozpocznij od okien, narożników, słupków, przyłączy i wymaganych szerokości AGD. W części, w której szafki wiszące znajdują się nad dolnymi, zaplanuj wspólne osie podziału korpusów. Przykład: sekcja 800 / 600 / 800 mm w obu rzędach, a płyta i okap w osi środkowego modułu.
- Jeśli jedna szafka wisząca obejmuje dwa dolne moduły, uwzględnij ich wspólną oś, gdy pozwala na to prawidłowy podział drzwi. Zapisz ważne pary i osie w uwagach modułów, podając, które krawędzie lub środki mają być wyrównane.
- Priorytetem są wymiary, otwieranie frontów, przyłącza i brak kolizji. Każdy celowy rozjazd, np. przy zmywarce 450 mm, oknie lub narożniku, opisz w uwagach. Nie dodawaj fikcyjnych szczelin, żeby wymusić symetrię.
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
  reviewVerticalAxes: boolean,
) {
  const result = await openai.chat.completions.create({
    model: "gpt-4.1",
    response_format: { type: "json_object" },
    max_completion_tokens: 100,
    messages: [
      {
        role: "system",
        content: `Zwróć JSON {"obvious_step":boolean,"wrong_front_count":boolean,"misaligned_axes":boolean}.
${reviewUpperAlignment ? "Obvious_step ustaw na true tylko wtedy, gdy jedna zwykła szafka wisząca wyraźnie wystaje lub jest cofnięta względem sąsiadek na tej samej ścianie. Wyłącz perspektywę, narożniki, uchwyty, okap samodzielny i słupki." : "Obvious_step ustaw na false."}
${reviewFronts ? "Wrong_front_count ustaw na true tylko przy oczywistej niezgodności liczby drzwi uchylnych z danymi modułu, który da się jednoznacznie przyporządkować do widocznej szafki. Dwa fronty mają pionową szczelinę pośrodku korpusu. Pomiń szuflady, AGD, klapy, wnęki i narożniki. Nie zgaduj szerokości w milimetrach z perspektywy." : "Wrong_front_count ustaw na false."}
${reviewVerticalAxes ? "Misaligned_axes ustaw na true tylko gdy na tej samej ścianie wyraźnie rozjeżdżają się pionowe krawędzie górnych i dolnych modułów, które według uwag mają mieć wspólną oś. Porównuj wskazane granice korpusów, nie każdą szczelinę skrzydeł. Uwzględnij zbiegi perspektywy, różną głębokość obu rzędów, przesłonięcie dołu przez wyspę i celowe wyjątki." : "Misaligned_axes ustaw na false."}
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
    reviewVerticalAxes && inspection.misaligned_axes === true && "rozjechane zaplanowane osie podziału korpusów góra–dół",
  ].filter(Boolean).join(" oraz ");
}
