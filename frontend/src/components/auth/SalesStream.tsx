import { useEffect, useRef, useState } from "react";

/**
 * Cada ponto é um clique vindo de um anúncio. Eles correm juntos numa fita que se torce e estreita;
 * muitos se soltam no caminho e, de tempos em tempos, um fio verde mostra a origem de uma venda.
 * Tudo é calculado na placa de vídeo, então pesa pouco.
 */
const SALES = [
  { value: "R$ 197,00", from: "Vídeo 03", campaign: "Coleção de verão" },
  { value: "R$ 289,90", from: "Carrossel 01", campaign: "Remarketing" },
  { value: "R$ 149,00", from: "Imagem 05", campaign: "Público novo" },
  { value: "R$ 347,00", from: "Vídeo 11", campaign: "Kit completo" },
];
const TRAVEL = 2600;
const HOLD = 3600;
const LANES = [-0.62, 0.3, 0.78, -0.18];

const VERTEX = `
attribute vec4 a; // faixa, fase, semente, fim
uniform float time, sale, lane, glow, dpr, tall;
uniform vec2 size;
varying vec4 tint;
float ease(float v) { return v * v * (3.0 - 2.0 * v); }
void main() {
  float x = fract(a.y + time * (0.016 + a.z * 0.012));
  float near = smoothstep(0.034, 0.012, abs(a.x - lane));
  float lit = near * step(x, sale) * glow;
  float end = mix(a.w, 2.0, step(0.01, near * glow));
  float narrow = mix(1.0, 0.16, ease(clamp(x * 1.02, 0.0, 1.0)));
  float twist = x * 5.6 - 0.5 + 0.5 * sin(x * 3.0 + time * 0.11) + time * 0.06;
  float depth = a.x * sin(twist);
  float loose = max(0.0, x - end + 0.2);
  float y = 0.13 * sin(x * 3.6 - 0.9 + time * 0.07)
    + a.x * cos(twist) * 0.36 * narrow * (1.0 + depth * 0.25)
    + 0.012 * sin(x * 21.0 + a.z * 40.0 + time * 0.5) * narrow
    + (fract(a.z * 57.3) - 0.5) * 0.014 * narrow
    + (fract(a.z * 91.7) - 0.5) * loose * loose * 5.0;
  gl_Position = vec4((x * 1.16 - 0.08) * 2.0 - 1.0, y * tall * 2.0, 0.0, 1.0);
  float front = depth * 0.5 + 0.5;
  gl_PointSize = dpr * mix(1.0 + front * 1.5 + a.z * 0.6, 3.0, lit);
  float fade = (1.0 - smoothstep(end - 0.05, end + 0.08, x)) * smoothstep(0.0, 0.05, x);
  vec3 blue = mix(vec3(0.27, 0.47, 0.86), vec3(0.82, 0.90, 1.0), front * front);
  tint = vec4(mix(blue, vec3(0.16, 0.86, 0.58), lit), fade * mix(0.2 + front * 0.65, 1.0, lit));
}`;
const FRAGMENT = `
precision mediump float;
varying vec4 tint;
void main() {
  float edge = length(gl_PointCoord - 0.5);
  float alpha = tint.a * smoothstep(0.5, 0.28, edge);
  gl_FragColor = vec4(tint.rgb * alpha, alpha);
}`;

function program(gl: WebGLRenderingContext) {
  const result = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(result, shader);
  }
  gl.linkProgram(result);
  return gl.getProgramParameter(result, gl.LINK_STATUS) ? result : null;
}

export function SalesStream({ busy = false, tall = 1 }: { busy?: boolean; /** Altura da fita em relação à área. */ tall?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pace = useRef(1);
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => { pace.current = busy ? 5 : 1; }, [busy]);

  useEffect(() => {
    const element = canvas.current!;
    const gl = element.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
    const shader = gl && program(gl);
    if (!gl || !shader) return;
    const count = window.innerWidth < 768 ? 9000 : 30000;
    const points = new Float32Array(count * 4);
    for (let index = 0; index < count; index++) {
      const strand = Math.floor(Math.random() * 90) / 89 * 2 - 1;
      points.set([strand + (Math.random() - 0.5) * 0.012, Math.random(), Math.random(), Math.random() < 0.45 ? 2 : 0.12 + Math.random() * 0.8], index * 4);
    }
    gl.useProgram(shader);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(shader, "a");
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const uniform = (name: string) => gl.getUniformLocation(shader, name);
    const at = { time: uniform("time"), sale: uniform("sale"), lane: uniform("lane"), glow: uniform("glow"), dpr: uniform("dpr"), tall: uniform("tall") };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let request = 0;
    let previous = 0;
    let flow = 40;
    let story = 0;
    let visible: number | null = null;

    const draw = () => {
      const moment = Math.max(0, story - 900);
      const turn = Math.floor(moment / (TRAVEL + HOLD)) % SALES.length;
      const local = moment % (TRAVEL + HOLD);
      const progress = Math.min(1, local / TRAVEL);
      const glow = story < 900 ? 0 : Math.min(1, (TRAVEL + HOLD - local) / 700);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(at.time, flow);
      gl.uniform1f(at.sale, 1 - (1 - progress) ** 2 * (1 + progress) ** 0.5);
      gl.uniform1f(at.lane, LANES[turn]);
      gl.uniform1f(at.glow, glow);
      gl.drawArrays(gl.POINTS, 0, count);
      const next = progress > 0.86 && glow > 0.7 ? turn : null;
      if (next !== visible) { visible = next; setShown(next); }
    };
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      element.width = element.clientWidth * ratio;
      element.height = element.clientHeight * ratio;
      gl.viewport(0, 0, element.width, element.height);
      gl.uniform1f(at.dpr, ratio);
      gl.uniform1f(at.tall, tall);
      draw();
    };
    const tick = (now: number) => {
      const step = Math.min(now - previous, 50);
      previous = now;
      flow += step / 1000 * pace.current;
      story += step;
      draw();
      request = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(request);
      if (still.matches) { story = 900 + TRAVEL + 200; draw(); return; }
      if (document.hidden) return;
      previous = performance.now();
      request = requestAnimationFrame(tick);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    start();
    document.addEventListener("visibilitychange", start);
    still.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      document.removeEventListener("visibilitychange", start);
      still.removeEventListener("change", start);
    };
  }, [tall]);

  const sale = shown === null ? null : SALES[shown];
  return (
    <div aria-hidden className="absolute inset-0">
      <canvas ref={canvas} className="auth-appear auth-stream absolute inset-y-0 left-0 h-full w-full" />
      {sale && (
        <div key={shown} className="auth-rise absolute right-6 top-[17%] flex items-center gap-3 rounded-2xl bg-white py-2.5 pl-3 pr-4 text-[#14233a] shadow-[0_12px_32px_rgba(4,9,20,0.35)] max-lg:top-20 max-lg:scale-90 max-lg:origin-right lg:right-10 lg:py-3 lg:pl-3.5 lg:pr-5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#dff6ec]">
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="#0a7d55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8.5 3.2 3L13 4.5" /></svg>
          </span>
          <span>
            <span className="block text-[15px] font-semibold leading-5 tabular-nums">{sale.value}</span>
            <span className="block text-[13px] leading-5 text-[#506481]">{sale.from}, {sale.campaign}</span>
          </span>
        </div>
      )}
    </div>
  );
}
