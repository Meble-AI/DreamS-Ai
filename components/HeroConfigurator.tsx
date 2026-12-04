"use client";
import { useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from "react";

const finishes = [
  { label: "Grafit i marmur", image: "/dreams-kitchen-photoreal.webp", color: "#3b4047" },
  { label: "Dąb i beton", image: "/dreams-kitchen-oak.webp", color: "#c9a070" },
  { label: "Szałwia i mosiądz", image: "/dreams-kitchen-sage.webp", color: "#a6b895" },
  { label: "Granat i czerń", image: "/dreams-kitchen-navy.webp", color: "#2d4262" },
  { label: "Biel i dąb", image: "/dreams-kitchen-white.webp", color: "#f5f5f3" },
];

interface Mod { w: number; code: string; kind: string; mm: number }

const LOWER: Mod[] = [
  { w: 84, code: "D-PLYTA-60", kind: "drawers", mm: 600 },
  { w: 112, code: "D-ZLEW-80", kind: "doors", mm: 800 },
  { w: 84, code: "D-ZMYW-60", kind: "dish", mm: 600 },
  { w: 84, code: "D-3S-60", kind: "drawers", mm: 600 },
  { w: 112, code: "D-3S-80", kind: "drawers", mm: 800 },
  { w: 84, code: "D-2D-60", kind: "doors", mm: 600 },
  { w: 70, code: "D-1D-50", kind: "door", mm: 500 },
];
const UPPER: Mod[] = [
  { w: 84, code: "G-OKAP-60", kind: "hood", mm: 600 },
  { w: 112, code: "G-2D-80", kind: "doors", mm: 800 },
  { w: 84, code: "G-WITR-60", kind: "glass", mm: 600 },
  { w: 84, code: "G-2D-60", kind: "doors", mm: 600 },
  { w: 112, code: "G-OSUSZ-80", kind: "doors", mm: 800 },
  { w: 84, code: "G-2D-60", kind: "doors", mm: 600 },
  { w: 56, code: "G-1D-40", kind: "door", mm: 400 },
  { w: 14, code: "", kind: "filler", mm: 100 },
];

const X0 = 124;
function place(arr: Mod[]) {
  let x = X0;
  return arr.map((m) => {
    const r = { ...m, x };
    x += m.w;
    return r;
  });
}
const LOW = place(LOWER);
const UP = place(UPPER);

const MONO = { fontFamily: "JetBrains Mono, ui-monospace, monospace" } as CSSProperties;

const delay = (d: number) => ({ "--d": `${d}s` }) as CSSProperties;

/* ── pomocnicze elementy warstwy rysunku ── */
function Wr({ x, y, w, h, d = 0, o = 1, sw = 1 }: { x: number; y: number; w: number; h: number; d?: number; o?: number; sw?: number }) {
  return <rect className="draw" pathLength={1} x={x} y={y} width={w} height={h} fill="none" stroke="#f0c56e" strokeOpacity={o} strokeWidth={sw} style={delay(d)} />;
}
function Wl({ x1, y1, x2, y2, d = 0, o = 0.55 }: { x1: number; y1: number; x2: number; y2: number; d?: number; o?: number }) {
  return <line className="draw" pathLength={1} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f0c56e" strokeOpacity={o} strokeWidth={0.8} style={delay(d)} />;
}
function DimH({ x1, x2, y, label, d }: { x1: number; x2: number; y: number; label: string; d: number }) {
  return (
    <g className="fade-d" style={delay(d)}>
      <line x1={x1} y1={y} x2={x2} y2={y} stroke="#8fa6c9" strokeWidth={0.8} />
      <line x1={x1} y1={y - 5} x2={x1} y2={y + 5} stroke="#8fa6c9" strokeWidth={0.8} />
      <line x1={x2} y1={y - 5} x2={x2} y2={y + 5} stroke="#8fa6c9" strokeWidth={0.8} />
      <text x={(x1 + x2) / 2} y={y + 12} textAnchor="middle" fontSize={8} fill="#cfe0ff" style={MONO}>{label}</text>
    </g>
  );
}
function DimV({ x, y1, y2, label, d, side }: { x: number; y1: number; y2: number; label: string; d: number; side: "l" | "r" }) {
  const tx = side === "l" ? x - 8 : x + 12;
  return (
    <g className="fade-d" style={delay(d)}>
      <line x1={x} y1={y1} x2={x} y2={y2} stroke="#8fa6c9" strokeWidth={0.8} />
      <line x1={x - 5} y1={y1} x2={x + 5} y2={y1} stroke="#8fa6c9" strokeWidth={0.8} />
      <line x1={x - 5} y1={y2} x2={x + 5} y2={y2} stroke="#8fa6c9" strokeWidth={0.8} />
      <text transform={`translate(${tx} ${(y1 + y2) / 2}) rotate(${side === "l" ? -90 : 90})`} textAnchor="middle" fontSize={8} fill="#cfe0ff" style={MONO}>{label}</text>
    </g>
  );
}

function hoodPath(x: number, w: number) {
  return `M${x + 6} 217 H${x + w - 6} L${x + w - 18} 180 H${x + w - 30} V56 H${x + 30} V180 H${x + 18} Z`;
}

export default function HeroConfigurator() {
  const [pos, setPos] = useState(55);
  const [finishIndex, setFinishIndex] = useState(0);
  const dragging = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  const setFromX = (clientX: number) => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setFromX(e.clientX);
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    if (dragging.current) setFromX(e.clientX);
  };
  const up = () => {
    dragging.current = false;
  };
  const key = (e: RKeyboardEvent<HTMLDivElement>) => {
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) e.preventDefault();
    if (e.key === "Home") setPos(0);
    if (e.key === "End") setPos(100);
    if (e.key === "ArrowLeft") { setPos((p) => Math.max(0, p - 4)); }
    if (e.key === "ArrowRight") { setPos((p) => Math.min(100, p + 4)); }
  };

  const hx = pos * 8;
  const chain = [{ x: 40, w: 84, mm: 600 }, ...LOW.map((m) => ({ x: m.x, w: m.w, mm: m.mm }))];

  return (
    <div className="hairline relative overflow-hidden rounded-[1.75rem] p-2 shadow-[0_40px_90px_-40px_rgba(216,170,76,0.45)] md:rounded-[2.25rem] md:p-3">
      <div className="pointer-events-none absolute left-5 top-5 z-10 hidden items-center gap-2 rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#f4ca73] backdrop-blur sm:flex md:left-7 md:top-7">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#f4ca73]" /> Przeciągnij suwak
      </div>

      <div
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label="Porównanie: fotorealistyczna wizualizacja i rysunek techniczny"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        className="relative cursor-ew-resize select-none overflow-hidden rounded-[1.4rem] md:rounded-[1.8rem]"
        style={{ touchAction: "pan-y" }}
      >
        <svg viewBox="0 0 800 480" className="block h-auto w-full" aria-hidden="true">
          <defs>
            <pattern id="hc-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#16253f" strokeWidth="1" /></pattern>
            <pattern id="hc-grid2" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="#1f3558" strokeWidth="1" /></pattern>
            <clipPath id="hc-clip"><rect x={0} y={0} width={hx} height={480} /></clipPath>
          </defs>

          {/* ═══════ WARSTWA 2: RYSUNEK TECHNICZNY ═══════ */}
          <g>
            <rect width={800} height={480} fill="#0a1322" />
            <rect width={800} height={480} fill="url(#hc-grid)" />
            <rect width={800} height={480} fill="url(#hc-grid2)" />
            <Wl x1={0} y1={420} x2={800} y2={420} d={0} o={0.6} />
            <Wl x1={0} y1={56} x2={800} y2={56} d={0.1} o={0.35} />
            <Wr x={40} y={126} w={84} h={280} d={0.3} />
            <Wl x1={40} y1={250} x2={124} y2={250} d={0.5} />
            <Wr x={40} y={406} w={714} h={14} d={0.4} o={0.4} />
            <Wr x={124} y={294} w={634} h={6} d={0.6} />
            {LOW.map((m, i) => (
              <g key={"wl" + i}>
                <Wr x={m.x} y={300} w={m.w} h={106} d={0.7 + i * 0.12} />
                {m.kind === "drawers" && <><Wl x1={m.x} y1={334} x2={m.x + m.w} y2={334} d={1 + i * 0.1} /><Wl x1={m.x} y1={370} x2={m.x + m.w} y2={370} d={1 + i * 0.1} /></>}
                {m.kind === "doors" && <Wl x1={m.x + m.w / 2} y1={300} x2={m.x + m.w / 2} y2={406} d={1 + i * 0.1} />}
                <text x={m.x + m.w / 2} y={357} textAnchor="middle" fontSize={7} fill="#9fb6d9" style={MONO} className="fade-d"><tspan style={delay(1.4)}>{m.code}</tspan></text>
              </g>
            ))}
            {UP.map((m, i) =>
              m.kind === "hood" ? (
                <path key={"wu" + i} className="draw" pathLength={1} d={hoodPath(m.x, m.w)} fill="none" stroke="#f0c56e" strokeWidth={1} style={delay(0.9)} />
              ) : m.kind === "filler" ? (
                <Wr key={"wu" + i} x={m.x} y={126} w={m.w} h={91} d={1.2} o={0.6} />
              ) : (
                <g key={"wu" + i}>
                  <Wr x={m.x} y={126} w={m.w} h={91} d={0.9 + i * 0.12} />
                  {m.kind === "doors" && <Wl x1={m.x + m.w / 2} y1={126} x2={m.x + m.w / 2} y2={217} d={1.3} />}
                  {m.kind === "glass" && <Wr x={m.x + 5} y={131} w={m.w - 10} h={81} d={1.3} o={0.55} />}
                </g>
              )
            )}
            {UP.filter((m) => m.code).map((m, i) => (
              <text key={"ut" + i} x={m.x + m.w / 2} y={m.kind === "hood" ? 205 : 176} textAnchor="middle" fontSize={7} fill="#9fb6d9" style={MONO}>{m.code}</text>
            ))}
            <text transform="translate(86 270) rotate(-90)" textAnchor="middle" fontSize={7} fill="#9fb6d9" style={MONO}>S-LOD-60</text>

            {/* wymiary */}
            <DimH x1={40} x2={754} y={36} label="5 100 mm" d={1.6} />
            {chain.map((c, i) => (
              <DimH key={"dc" + i} x1={c.x} x2={c.x + c.w} y={440} label={String(c.mm)} d={1.8 + i * 0.08} />
            ))}
            <DimV x={778} y1={56} y2={420} label="2600" d={2} side="r" />
            <DimV x={20} y1={294} y2={420} label="900" d={2.1} side="l" />
            <text x={40} y={472} fontSize={7} fill="#5b7399" style={MONO}>ELEWACJA A · SKALA 1:25 · DREAMS MEBLE</text>
          </g>

          <image
            href={finishes[finishIndex].image}
            width={800}
            height={480}
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#hc-clip)"
          />

          {/* ═══════ UCHWYT SUWAKA ═══════ */}
          <g>
            <line x1={hx} y1={0} x2={hx} y2={480} stroke="#f4ca73" strokeWidth={1.6} />
            <line x1={hx} y1={0} x2={hx} y2={480} stroke="#f4ca73" strokeWidth={8} opacity={0.18} />
            <g transform={`translate(${hx} 240)`}>
              <circle r={19} fill="#07090d" stroke="#f4ca73" strokeWidth={1.6} />
              <path d="M-6 -5 l-5 5 l5 5 M6 -5 l5 5 l-5 5" fill="none" stroke="#f4ca73" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </g>
            {(() => {
              const lr = Math.max(hx - 14, 122);
              const rl = Math.min(hx + 14, 716);
              return (
                <>
                  <rect x={lr - 108} y={20} width={108} height={22} rx={11} fill="rgba(7,9,13,.78)" stroke="rgba(244,202,115,.4)" />
                  <text x={lr - 54} y={35} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#fff" style={{ ...MONO, letterSpacing: "0.14em" }}>WIZUALIZACJA</text>
                  <rect x={rl} y={20} width={72} height={22} rx={11} fill="rgba(7,9,13,.78)" stroke="rgba(244,202,115,.4)" />
                  <text x={rl + 36} y={35} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#f4ca73" style={{ ...MONO, letterSpacing: "0.14em" }}>PROJEKT</text>
                </>
              );
            })()}
          </g>
        </svg>
      </div>

      <div role="group" aria-label="Wykończenie kuchni" className="flex flex-wrap gap-2 px-2 pb-1 pt-3">
        {finishes.map((finish, index) => (
          <button
            key={finish.image}
            type="button"
            aria-pressed={finishIndex === index}
            onClick={() => {
              setFinishIndex(index);
              setPos((current) => current < 15 ? 55 : current);
            }}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition ${finishIndex === index ? "border-[#f4ca73] bg-[#d8aa4c]/15 text-white" : "border-white/15 bg-white/[0.04] text-gray-300 hover:border-white/40"}`}
          >
            <span aria-hidden="true" className="size-4 rounded-full border border-white/30" style={{ backgroundColor: finish.color }} />
            {finish.label}
          </button>
        ))}
      </div>
    </div>
  );
}
