import { useEffect, useRef, useState } from "react";

/**
 * O que a GPTracking faz, desenhado: cada linha é um clique em um anúncio. A maioria para no caminho;
 * de tempos em tempos uma rota chega à venda e mostra de qual anúncio ela veio.
 */
const SALES = [
  { ad: "Vídeo 03", campaign: "Coleção de verão", value: "R$ 197,00" },
  { ad: "Carrossel 01", campaign: "Remarketing 7 dias", value: "R$ 289,90" },
  { ad: "Imagem 05", campaign: "Público novo", value: "R$ 149,00" },
  { ad: "Vídeo 11", campaign: "Kit completo", value: "R$ 347,00" },
];
const STAGES = [{ at: 0.04, label: "Clique no anúncio" }, { at: 0.36, label: "Página" }, { at: 0.66, label: "Checkout" }, { at: 0.93, label: "Venda" }];
const LINES = 84;
const POINTS = 72;
const ROUTE_MS = 1900;
const HOLD_MS = 3400;
const END = 0.93;

interface Line { y: number[]; end: number }
interface Scene { lines: Line[]; winners: number[]; width: number; height: number; backdrop: HTMLCanvasElement }

/** Números repetíveis: o desenho é o mesmo a cada visita. */
const noise = (seed: number) => { const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return value - Math.floor(value); };
const smooth = (value: number) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };
const easeInOut = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

function buildScene(width: number, height: number, scale: number, compact: boolean): Scene {
  const center = height * (compact ? 0.66 : 0.65);
  const spread = height * (compact ? 0.27 : 0.25);
  const lines: Line[] = Array.from({ length: LINES }, (_, index) => {
    const lane = (index / (LINES - 1)) * 2 - 1;
    const luck = noise(index);
    // Poucos cliques chegam ao checkout e menos ainda viram venda.
    const end = luck > 0.86 ? END : luck > 0.66 ? 0.58 + noise(index + 90) * 0.24 : luck > 0.3 ? 0.3 + noise(index + 40) * 0.26 : 0.1 + noise(index + 70) * 0.2;
    const sway = (noise(index + 20) - 0.5) * spread * 0.16;
    const y = Array.from({ length: POINTS }, (_, step) => {
      const x = step / (POINTS - 1);
      const narrow = 1 - smooth((x - 0.08) / (END - 0.1)) * 0.975;
      return center + lane * spread * narrow + Math.sin(x * 7 + index) * sway * narrow;
    });
    return { y, end };
  });

  const backdrop = document.createElement("canvas");
  backdrop.width = width * scale;
  backdrop.height = height * scale;
  const context = backdrop.getContext("2d")!;
  context.scale(scale, scale);
  context.lineWidth = 1;
  lines.forEach((line, index) => {
    const last = line.end * width;
    const color = context.createLinearGradient(0, 0, last, 0);
    const strength = 0.24 + noise(index + 7) * 0.34;
    color.addColorStop(0, `rgba(145,186,255,${strength * 0.35})`);
    color.addColorStop(0.5, `rgba(145,186,255,${strength})`);
    color.addColorStop(1, `rgba(145,186,255,${line.end === END ? strength : strength * 0.5})`);
    context.strokeStyle = color;
    tracePath(context, line, width, 0, line.end);
    context.stroke();
    if (line.end < END) {
      context.fillStyle = "rgba(145,186,255,0.45)";
      context.beginPath();
      context.arc(last, yAt(line, line.end), 1.5, 0, Math.PI * 2);
      context.fill();
    }
  });
  return { lines, winners: lines.flatMap((line, index) => line.end === END ? [index] : []), width, height, backdrop };
}

function yAt(line: Line, x: number) {
  const position = Math.min(POINTS - 1.001, Math.max(0, x * (POINTS - 1)));
  const step = Math.floor(position);
  return line.y[step] + (line.y[step + 1] - line.y[step]) * (position - step);
}

function tracePath(context: CanvasRenderingContext2D, line: Line, width: number, from: number, to: number) {
  context.beginPath();
  context.moveTo(from * width, yAt(line, from));
  for (let step = Math.ceil(from * (POINTS - 1)); step / (POINTS - 1) < to; step++) context.lineTo(step / (POINTS - 1) * width, line.y[step]);
  context.lineTo(to * width, yAt(line, to));
}

interface Stop { index: number; startY: number; endY: number; arrived: boolean }

export function SalesRoutes({ busy = false, compact = false }: { busy?: boolean; compact?: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const speed = useRef(1);
  const [stop, setStop] = useState<Stop | null>(null);

  useEffect(() => { speed.current = busy ? 2.4 : 1; }, [busy]);

  useEffect(() => {
    const box = frame.current!;
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: Scene | null = null;
    let request = 0;
    let previous = 0;
    let clock = 0;
    let shown = "";

    const resize = () => {
      const { width, height } = box.getBoundingClientRect();
      if (!width || !height) { scene = null; return; }
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      element.width = width * scale;
      element.height = height * scale;
      scene = buildScene(width, height, scale, compact);
      shown = "";
      if (still.matches) draw(ROUTE_MS + 900);
    };

    const draw = (time: number) => {
      if (!scene) return;
      const { width, height, lines, winners, backdrop } = scene;
      const scale = element.width / width;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);

      // Entrada: as linhas aparecem da esquerda para a direita, uma vez só.
      const reveal = still.matches ? 1 : easeInOut(Math.min(1, time / 1500));
      context.save();
      context.drawImage(backdrop, 0, 0, width, height);
      if (reveal < 1) {
        const edge = (width + 240) * reveal;
        const mask = context.createLinearGradient(edge - 240, 0, edge, 0);
        mask.addColorStop(0, "rgba(0,0,0,0)");
        mask.addColorStop(1, "#000");
        context.globalCompositeOperation = "destination-out";
        context.fillStyle = mask;
        context.fillRect(0, 0, width, height);
      }
      context.restore();

      // Cliques em movimento.
      if (!still.matches) {
        context.lineWidth = 1.25;
        context.lineCap = "round";
        for (let index = 0; index < lines.length; index += 2) {
          const line = lines[index];
          const travel = 5200 + noise(index + 3) * 4200;
          const head = ((time / travel + noise(index + 5)) % 1) * (line.end + 0.06);
          const from = Math.max(0, head - 0.055);
          const to = Math.min(line.end, head);
          if (to <= from || to > reveal) continue;
          context.strokeStyle = `rgba(190,214,255,${0.75 * (1 - smooth((head - line.end + 0.08) / 0.14))})`;
          tracePath(context, line, width, from, to);
          context.stroke();
        }
      }

      // A rota da venda.
      const local = still.matches ? time : time - 1100;
      if (local < 0) return;
      const cycle = ROUTE_MS + HOLD_MS;
      const turn = Math.floor(local / cycle);
      const moment = local % cycle;
      const line = lines[winners[(turn * 3 + 1) % winners.length]];
      const progress = easeInOut(Math.min(1, moment / ROUTE_MS)) * END;
      const fade = still.matches ? 1 : 1 - smooth((moment - cycle + 500) / 500);
      context.globalAlpha = fade;
      context.strokeStyle = "#35c98f";
      context.lineWidth = 2;
      tracePath(context, line, width, 0, progress);
      context.stroke();
      context.fillStyle = "#35c98f";
      context.beginPath();
      context.arc(progress * width, yAt(line, progress), 4, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;

      const arrived = moment >= ROUTE_MS - 150 && moment < cycle - 400;
      const leaving = moment >= cycle - 400;
      const key = `${turn}-${arrived}-${leaving}`;
      if (key !== shown) {
        shown = key;
        setStop(leaving ? null : { index: turn % SALES.length, startY: yAt(line, 0.06), endY: yAt(line, END), arrived });
      }
    };

    const tick = (now: number) => {
      // Ao voltar para a aba, continua de onde parou.
      clock += Math.min(now - previous, 50) * speed.current;
      previous = now;
      draw(clock);
      request = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(request);
      if (still.matches) { draw(ROUTE_MS + 900); return; }
      if (document.hidden) return;
      previous = performance.now();
      request = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(box);
    resize();
    start();
    document.addEventListener("visibilitychange", start);
    still.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      document.removeEventListener("visibilitychange", start);
      still.removeEventListener("change", start);
    };
  }, [compact]);

  const sale = stop && SALES[stop.index];
  return (
    <div ref={frame} aria-hidden className="absolute inset-0 overflow-hidden">
      <canvas ref={canvas} className="absolute inset-0 size-full" />
      {!compact && <>
        {STAGES.map((stage, index) => (
          <span key={stage.label} className="absolute bottom-8 text-[13px] text-[#8fa3c2]"
            style={index === 0 ? { left: 48 } : index === STAGES.length - 1 ? { right: 48 } : { left: `${stage.at * 100}%` }}>{stage.label}</span>
        ))}
        {stop && sale && <>
          <span key={`ad-${stop.index}`} className="auth-rise absolute left-10 -mt-9 rounded-md bg-[#0f1626] px-2 py-1 text-[13px] text-[#dbe6f6]" style={{ top: stop.startY }}>{sale.ad}</span>
          {stop.arrived && <div key={`sale-${stop.index}`} className="auth-rise absolute right-12 w-60 rounded-lg border border-white/10 bg-[#1b2438] p-4 text-[#e7edf6]" style={stop.startY < stop.endY ? { top: stop.endY + 24 } : { bottom: `calc(100% - ${stop.endY}px + 24px)` }}>
            <p className="text-[13px] text-[#35c98f]">Venda aprovada</p>
            <p className="mt-1 text-2xl font-semibold leading-8 tabular-nums">{sale.value}</p>
            <p className="mt-1 text-[13px] leading-5 text-[#aabbd0]">Veio de {sale.ad}<br />{sale.campaign}</p>
          </div>}
        </>}
      </>}
    </div>
  );
}
