import { useRef, useEffect } from "react";

interface DotDef {
  lat: number;
  lng: number;
  baseOpacity: number;
  speed: number;
  phase: number;
  isWhite: boolean;
  radius: number;
}

const RAW_COORDS: Array<[number, number]> = [
  [38, -97], [34, -118], [41, -74], [51, -0.1], [48, 2.3],
  [52, 13], [55, 37], [35, 139], [31, 121], [39, 116],
  [28, 77], [19, 73], [-34, 151], [-33, -70], [-23, -43],
  [-26, 28], [9, 7], [6, 3], [-1, 37], [30, 31],
  [33, 44], [24, 54], [1, 104], [13, 100], [14, 121],
  [37, 127], [45, -75], [19, -99], [4, -74], [-12, -77],
  [60, 25], [59, 18], [40, -4], [41, 12], [50, 4],
  [52, 5], [47, 19], [50, 14], [-36, 175], [64, -22],
  [43, -79], [25, -80], [-37, 145], [22, 114], [17, 78],
];

const DOTS: DotDef[] = RAW_COORDS.map(([lat, lng]) => ({
  lat: (lat * Math.PI) / 180,
  lng: (lng * Math.PI) / 180,
  baseOpacity: 0.35 + Math.random() * 0.35,
  speed: 1.5 + Math.random() * 2.5,
  phase: Math.random() * Math.PI * 2,
  isWhite: Math.random() < 0.3,
  radius: 2 + Math.random() * 1,
}));

export default function HeroGlobe({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const rotRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const SIZE = canvas.offsetWidth || 440;
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);

    const cx = SIZE / 2;
    const cy = SIZE / 2;
    const R = SIZE * 0.44;

    function project(lat: number, lng: number, rot: number) {
      const x3 = Math.cos(lat) * Math.sin(lng + rot);
      const y3 = Math.sin(lat);
      const z3 = Math.cos(lat) * Math.cos(lng + rot);
      return { x: cx + R * x3, y: cy - R * y3, z: z3 };
    }

    function draw(time: number) {
      ctx.clearRect(0, 0, SIZE, SIZE);
      rotRef.current += 0.003;
      const rot = rotRef.current;
      const t = time / 1000;

      // Ambient glow behind globe
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.2);
      glow.addColorStop(0, "rgba(255,107,0,0.04)");
      glow.addColorStop(1, "rgba(255,107,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.2, 0, Math.PI * 2);
      ctx.fill();

      const lineColor = "rgba(100,80,60,0.18)";

      // 12 latitude circles every 15°
      for (let i = 0; i <= 12; i++) {
        const lat = -Math.PI / 2 + (Math.PI / 12) * i;
        ctx.beginPath();
        let started = false;
        for (let j = 0; j <= 200; j++) {
          const lng = -Math.PI + (Math.PI * 2 / 200) * j;
          const p = project(lat, lng, rot);
          if (p.z < 0) { started = false; continue; }
          if (!started) { ctx.moveTo(p.x, p.y); started = true; }
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // 24 longitude arcs every 15°
      for (let i = 0; i < 24; i++) {
        const lng = -Math.PI + (Math.PI * 2 / 24) * i;
        ctx.beginPath();
        let started = false;
        for (let j = 0; j <= 100; j++) {
          const lat = -Math.PI / 2 + (Math.PI / 100) * j;
          const p = project(lat, lng, rot);
          if (p.z < 0) { started = false; continue; }
          if (!started) { ctx.moveTo(p.x, p.y); started = true; }
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Globe outline
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(100,80,60,0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Flickering dots with glow
      for (const dot of DOTS) {
        const p = project(dot.lat, dot.lng, rot);
        if (p.z <= 0) continue;

        const opacity = dot.baseOpacity + Math.sin(t * dot.speed + dot.phase) * 0.4;
        const clampedOpacity = Math.max(0.05, Math.min(1, opacity));
        const fade = Math.min(1, (p.z + 0.1) * 3);
        const finalOpacity = clampedOpacity * fade;

        // Glow circle (larger, low opacity)
        ctx.beginPath();
        ctx.arc(p.x, p.y, dot.radius * 3.5, 0, Math.PI * 2);
        ctx.fillStyle = dot.isWhite
          ? `rgba(255,255,255,${finalOpacity * 0.07})`
          : `rgba(255,107,0,${finalOpacity * 0.15})`;
        ctx.fill();

        // Sharp circular dot
        ctx.beginPath();
        ctx.arc(p.x, p.y, dot.radius, 0, Math.PI * 2);
        ctx.fillStyle = dot.isWhite
          ? `rgba(255,255,255,${finalOpacity * 0.9})`
          : `rgba(255,107,0,${finalOpacity})`;
        ctx.fill();
      }

      animRef.current = requestAnimationFrame(draw);
    }

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ display: "block" }}
    />
  );
}
