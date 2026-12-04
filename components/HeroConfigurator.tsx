"use client";
import { useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from "react";

interface Look {
  id: string; label: string; code: string;
  front: string; front2: string; counter: string; counter2: string;
  splash: string; splash2: string; handle: string;
  wall: string; wall2: string; floor: string; floor2: string;
}

const LOOKS: Look[] = [
  { id: "grafit", label: "Grafit & Marmur", code: "Egger U741 · Calacatta", front: "#3b4047", front2: "#23272c", counter: "#f1eee8", counter2: "#d7d1c4", splash: "#dcd7cb", splash2: "#c4bdae", handle: "#e6bd62", wall: "#ece8e0", wall2: "#d9d3c5", floor: "#a9825a", floor2: "#8b6742" },
  { id: "dab", label: "Dąb & Beton", code: "Kronospan K003 · Beton", front: "#c9a070", front2: "#a67c4d", counter: "#8f949a", counter2: "#737880", splash: "#b4b8bc", splash2: "#9a9ea3", handle: "#1b1e23", wall: "#efece5", wall2: "#ddd7ca", floor: "#7b5b3e", floor2: "#624830" },
  { id: "szalwia", label: "Szałwia & Mosiądz", code: "Swiss Krono 1205 · Marmur", front: "#a6b895", front2: "#869878", counter: "#f3f0e9", counter2: "#dad4c7", splash: "#eee7d7", splash2: "#d8cfbb", handle: "#c99a3a", wall: "#f2efe7", wall2: "#e0dacb", floor: "#b99b74", floor2: "#9c7e58" },
  { id: "granat", label: "Granat & Czerń", code: "Egger U540 · Marmur Nero", front: "#2d4262", front2: "#1b2a40", counter: "#26272c", counter2: "#131418", splash: "#2c3037", splash2: "#1d2026", handle: "#f0c56e", wall: "#dfe3e9", wall2: "#ccd2da", floor: "#8a6d4b", floor2: "#6f553a" },
  { id: "biel", label: "Biel & Dąb", code: "Woodeco W01 · Dąb Craft", front: "#f5f5f3", front2: "#dddbd5", counter: "#c9a070", counter2: "#a67c4d", splash: "#f1efe9", splash2: "#dfdbd0", handle: "#22262b", wall: "#f4f2ed", wall2: "#e5e1d6", floor: "#c9aa80", floor2: "#ac8c62" },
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

/* ── pomocnicze elementy warstwy wizualizacji ── */
function Fr({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x + 0.8} y={y + 0.8} width={w - 1.6} height={h - 1.6} rx={1.2} fill="url(#hc-front)" stroke="rgba(0,0,0,.35)" strokeWidth={0.7} />
      <rect x={x + 0.8} y={y + 0.8} width={w - 1.6} height={h - 1.6} rx={1.2} fill="url(#hc-sheen)" />
    </g>
  );
}
function Hd({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={1} style={{ fill: "var(--handle)" }} />;
}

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
  const [idx, setIdx] = useState(0);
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

  const L = LOOKS[idx];
  const vars = {
    "--front": L.front, "--front2": L.front2, "--counter": L.counter, "--counter2": L.counter2,
    "--splash": L.splash, "--splash2": L.splash2, "--handle": L.handle,
    "--wall": L.wall, "--wall2": L.wall2, "--floor": L.floor, "--floor2": L.floor2,
  } as CSSProperties;
  const hx = pos * 8;
  const chain = [{ x: 40, w: 84, mm: 600 }, ...LOW.map((m) => ({ x: m.x, w: m.w, mm: m.mm }))];

  return (
    <div className="cfg hairline relative overflow-hidden rounded-[1.75rem] p-2 shadow-[0_40px_90px_-40px_rgba(216,170,76,0.45)] md:rounded-[2.25rem] md:p-3" style={vars}>
      <div className="pointer-events-none absolute left-5 top-5 z-10 hidden items-center gap-2 rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#f4ca73] backdrop-blur sm:flex md:left-7 md:top-7">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#f4ca73]" /> Przeciągnij suwak
      </div>

      <div
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label="Porównanie: wizualizacja i projekt techniczny"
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
            <linearGradient id="hc-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--front)" }} /><stop offset="1" style={{ stopColor: "var(--front2)" }} /></linearGradient>
            <linearGradient id="hc-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".1" /></linearGradient>
            <linearGradient id="hc-counter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--counter)" }} /><stop offset="1" style={{ stopColor: "var(--counter2)" }} /></linearGradient>
            <linearGradient id="hc-splash" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: "var(--splash)" }} /><stop offset="1" style={{ stopColor: "var(--splash2)" }} /></linearGradient>
            <linearGradient id="hc-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--wall)" }} /><stop offset="1" style={{ stopColor: "var(--wall2)" }} /></linearGradient>
            <linearGradient id="hc-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--floor)" }} /><stop offset="1" style={{ stopColor: "var(--floor2)" }} /></linearGradient>
            <linearGradient id="hc-beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".34" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
            <linearGradient id="hc-led" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd98a" stopOpacity=".85" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></linearGradient>
            <linearGradient id="hc-shadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".28" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
            <linearGradient id="hc-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8d9298" /><stop offset=".35" stopColor="#e9ecef" /><stop offset=".6" stopColor="#b6bbc1" /><stop offset="1" stopColor="#7d8288" /></linearGradient>
            <linearGradient id="hc-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe3a8" stopOpacity=".5" /><stop offset="1" stopColor="#ffffff" stopOpacity=".1" /></linearGradient>
            <linearGradient id="hc-plinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c1f23" /><stop offset="1" stopColor="#0c0d10" /></linearGradient>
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

          {/* ═══════ WARSTWA 1: WIZUALIZACJA ═══════ */}
          <g clipPath="url(#hc-clip)">
            {/* pomieszczenie */}
            <rect width={800} height={420} fill="url(#hc-wall)" />
            <rect width={800} height={56} fill="rgba(0,0,0,.07)" />
            <polygon points="520,56 800,56 800,420 330,420" fill="url(#hc-beam)" />
            <rect y={420} width={800} height={60} fill="url(#hc-floor)" />
            {Array.from({ length: 20 }, (_, i) => (
              <line key={"pl" + i} x1={i * 42} y1={420} x2={i * 42 - 8} y2={480} stroke="rgba(0,0,0,.14)" strokeWidth={1} />
            ))}
            <rect y={420} width={800} height={14} fill="url(#hc-shadow)" />

            {/* ściana robocza */}
            <rect x={124} y={217} width={630} height={77} fill="url(#hc-splash)" />
            <path d="M150 217 q22 30 8 77 M260 217 q-14 28 10 77 M420 217 q26 20 14 77 M560 217 q-18 30 6 77 M690 217 q14 28 -4 77" stroke="rgba(110,110,110,.2)" strokeWidth={1.2} fill="none" />
            <rect x={124} y={217} width={630} height={26} fill="url(#hc-shadow)" />
            <rect x={124} y={217} width={630} height={10} fill="url(#hc-led)" />

            {/* szafki górne */}
            {UP.map((m, i) => {
              if (m.kind === "hood") {
                return (
                  <g key={"ru" + i}>
                    <path d={hoodPath(m.x, m.w)} fill="url(#hc-steel)" stroke="rgba(0,0,0,.35)" strokeWidth={0.7} />
                    <rect x={m.x + 22} y={206} width={m.w - 44} height={3} rx={1.5} fill="#ffd98a" opacity={0.85} />
                  </g>
                );
              }
              if (m.kind === "filler") return <rect key={"ru" + i} x={m.x} y={126} width={m.w} height={91} fill="var(--front2)" style={{ fill: "var(--front2)" }} stroke="rgba(0,0,0,.35)" strokeWidth={0.7} />;
              if (m.kind === "glass") {
                return (
                  <g key={"ru" + i}>
                    <Fr x={m.x} y={126} w={m.w} h={91} />
                    <rect x={m.x + 5} y={131} width={m.w - 10} height={81} fill="url(#hc-glass)" stroke="rgba(255,255,255,.45)" strokeWidth={0.8} />
                    {[152, 178, 200].map((yy) => <line key={yy} x1={m.x + 5} y1={yy} x2={m.x + m.w - 5} y2={yy} stroke="rgba(255,255,255,.55)" strokeWidth={1} />)}
                    <circle cx={m.x + 22} cy={146} r={5} fill="rgba(255,255,255,.7)" />
                    <circle cx={m.x + 40} cy={147} r={4} fill="rgba(255,255,255,.55)" />
                    <rect x={m.x + 52} y={139} width={9} height={13} rx={2} fill="rgba(255,255,255,.6)" />
                    <rect x={m.x + 18} y={166} width={30} height={12} rx={2} fill="rgba(255,255,255,.45)" />
                    <circle cx={m.x + 58} cy={171} r={5} fill="rgba(255,255,255,.65)" />
                    <rect x={m.x + 16} y={187} width={44} height={13} rx={2} fill="rgba(255,255,255,.4)" />
                    <line x1={m.x + m.w / 2} y1={131} x2={m.x + m.w / 2} y2={212} stroke="rgba(0,0,0,.35)" strokeWidth={1} />
                  </g>
                );
              }
              if (m.kind === "door") {
                return (
                  <g key={"ru" + i}>
                    <Fr x={m.x} y={126} w={m.w} h={91} />
                    <Hd x={m.x + 6} y={186} w={2.4} h={22} />
                  </g>
                );
              }
              return (
                <g key={"ru" + i}>
                  <Fr x={m.x} y={126} w={m.w / 2} h={91} />
                  <Fr x={m.x + m.w / 2} y={126} w={m.w / 2} h={91} />
                  <Hd x={m.x + m.w / 2 - 6} y={186} w={2.4} h={22} />
                  <Hd x={m.x + m.w / 2 + 3.6} y={186} w={2.4} h={22} />
                </g>
              );
            })}

            {/* słupek z lodówką */}
            <Fr x={40} y={126} w={84} h={124} />
            <Fr x={40} y={250} w={84} h={156} />
            <Hd x={113} y={140} w={2.6} h={70} />
            <Hd x={113} y={262} w={2.6} h={84} />

            {/* cokół */}
            <rect x={40} y={406} width={714} height={14} fill="url(#hc-plinth)" />

            {/* szafki dolne */}
            {LOW.map((m, i) => {
              if (m.kind === "drawers") {
                return (
                  <g key={"rl" + i}>
                    <Fr x={m.x} y={300} w={m.w} h={34} />
                    <Fr x={m.x} y={334} w={m.w} h={36} />
                    <Fr x={m.x} y={370} w={m.w} h={36} />
                    {[309, 345, 381].map((yy) => <Hd key={yy} x={m.x + m.w * 0.27} y={yy} w={m.w * 0.46} h={2.4} />)}
                  </g>
                );
              }
              if (m.kind === "dish") {
                return (
                  <g key={"rl" + i}>
                    <Fr x={m.x} y={300} w={m.w} h={106} />
                    <Hd x={m.x + m.w * 0.2} y={307} w={m.w * 0.6} h={2.6} />
                  </g>
                );
              }
              if (m.kind === "door") {
                return (
                  <g key={"rl" + i}>
                    <Fr x={m.x} y={300} w={m.w} h={106} />
                    <Hd x={m.x + 6} y={306} w={2.4} h={24} />
                  </g>
                );
              }
              return (
                <g key={"rl" + i}>
                  <Fr x={m.x} y={300} w={m.w / 2} h={106} />
                  <Fr x={m.x + m.w / 2} y={300} w={m.w / 2} h={106} />
                  <Hd x={m.x + m.w / 2 - 6} y={306} w={2.4} h={24} />
                  <Hd x={m.x + m.w / 2 + 3.6} y={306} w={2.4} h={24} />
                </g>
              );
            })}

            {/* blat */}
            <rect x={124} y={294} width={634} height={6} fill="url(#hc-counter)" />
            <rect x={124} y={294} width={634} height={1.4} fill="#fff" opacity={0.55} />

            {/* garnek z parą */}
            <rect x={148} y={277} width={36} height={17} rx={2.5} fill="#2b2e33" />
            <rect x={148} y={277} width={36} height={5} rx={2} fill="#4a4f56" />
            <rect x={140} y={282} width={8} height={2.6} rx={1.2} fill="#2b2e33" />
            <rect x={184} y={282} width={8} height={2.6} rx={1.2} fill="#2b2e33" />
            <path className="steam" d="M160 274 q-5 -8 0 -15 t0 -15" stroke="rgba(255,255,255,.7)" strokeWidth={1.6} strokeLinecap="round" fill="none" />
            <path className="steam" style={{ animationDelay: "1.1s" }} d="M170 274 q5 -8 0 -15 t0 -15" stroke="rgba(255,255,255,.6)" strokeWidth={1.4} strokeLinecap="round" fill="none" />

            {/* bateria */}
            <path d="M264 294 V276 Q264 266 274 266 H281 V273" stroke="var(--handle)" style={{ stroke: "var(--handle)" }} strokeWidth={3} strokeLinecap="round" fill="none" />
            <circle cx={264} cy={293} r={3.2} style={{ fill: "var(--handle)" }} />

            {/* miska z owocami */}
            <path d="M398 284 H442 Q440 294 420 294 Q400 294 398 284Z" fill="#e0cfa9" stroke="rgba(0,0,0,.15)" strokeWidth={0.7} />
            <circle cx={408} cy={281} r={6} fill="#e8892b" />
            <circle cx={421} cy={278} r={6.5} fill="#8cb04a" />
            <circle cx={433} cy={281} r={6} fill="#e8892b" />
            <circle cx={415} cy={274} r={5.2} fill="#d9602e" />

            {/* wazon z gałązkami */}
            <path d="M686 294 Q682 280 688 266 H700 Q706 280 702 294Z" fill="#ece6d8" stroke="rgba(0,0,0,.15)" strokeWidth={0.7} />
            <path d="M694 266 Q690 244 682 230 M694 266 Q698 240 704 224 M694 266 Q695 250 712 240" stroke="#4f6b3a" strokeWidth={1.4} fill="none" />
            <ellipse cx={682} cy={229} rx={4.5} ry={8} fill="#6f8f4a" transform="rotate(-24 682 229)" />
            <ellipse cx={704} cy={223} rx={4.5} ry={8} fill="#7a9a52" transform="rotate(14 704 223)" />
            <ellipse cx={712} cy={240} rx={4.2} ry={7} fill="#6f8f4a" transform="rotate(62 712 240)" />

            {/* cień kontaktowy */}
            <rect x={40} y={420} width={714} height={9} fill="url(#hc-shadow)" />
          </g>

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

      {/* wybór wykończenia + wycena na żywo */}
      <div className="flex flex-wrap items-center gap-3 px-2 pb-1 pt-3 md:px-3">
        <div className="flex flex-wrap items-center gap-2">
          {LOOKS.map((l, i) => (
            <button
              key={l.id}
              type="button"
              aria-label={l.label}
              aria-pressed={i === idx}
              onClick={() => setIdx(i)}
              className={`touch-btn flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-[12.5px] font-bold transition ${
                i === idx ? "border-[#f4ca73] bg-[#d8aa4c]/15 text-white" : "border-white/10 bg-white/[0.04] text-gray-300 hover:border-white/25"
              }`}
            >
              <span className="flex -space-x-1.5">
                {[l.front, l.counter, l.handle].map((c, k) => (
                  <span key={k} className="h-4 w-4 rounded-full border border-black/40" style={{ background: c }} />
                ))}
              </span>
              <span className="hidden sm:inline">{l.label}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-2.5">
          <span aria-hidden="true" className="text-[#f4ca73]">✦</span>
          <div className="leading-tight">
            <p className="font-mono-d text-[10px] uppercase tracking-[0.18em] text-gray-400">{L.code}</p>
            <p key={L.id} className="anim-pop font-serif-d text-[26px] leading-none text-white">
              {L.label}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
