"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { CardFaces } from "@/components/home/HeroCard";

// the card is a 3:4 label; textures are drawn on a 2D canvas with the page's own fonts
const TEX_W = 900;
const TEX_H = 1200;
const CARD_W = 3;
const CARD_H = 4;
const CARD_D = 0.045;
const BASE_TILT = { x: 0.1, y: -0.32, z: 0.04 };
const POINTER_TILT = 0.22;
const FLIP_DAMP = 5.5;
const TILT_DAMP = 3.5;
const FLOAT_AMP = 0.07;

const C = { ink: "#111110", ink2: "#4a4a45", paper: "#ffffff", marker: "#ffe500", loss: "#c42612", tint: "#f6f0e2" };

type Fonts = { sans: string; mono: string };

/** next/font gives the faces generated names; read them off <html>'s CSS variables. */
function pageFonts(): Fonts {
  const css = getComputedStyle(document.documentElement);
  const sans = css.getPropertyValue("--font-franklin").trim() || "system-ui, sans-serif";
  const mono = css.getPropertyValue("--font-dm-mono").trim() || "ui-monospace, monospace";
  return { sans, mono };
}

/** Greedy word wrap; returns the lines that fit `width` at the context's current font. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function sheet(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement("canvas");
  cv.width = TEX_W; cv.height = TEX_H;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("no 2d canvas");
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, TEX_W, TEX_H);
  ctx.strokeStyle = C.ink; ctx.lineWidth = 16; ctx.strokeRect(8, 8, TEX_W - 16, TEX_H - 16);
  ctx.textBaseline = "alphabetic";
  return [cv, ctx];
}

function drawFront(f: CardFaces, fonts: Fonts): HTMLCanvasElement {
  const [cv, ctx] = sheet();
  const L = 64; const R = TEX_W - 64; const inner = R - L;
  ctx.fillStyle = C.ink;
  ctx.font = `900 104px ${fonts.sans}`;
  ctx.fillText("Electricity Facts", L, 160, inner);
  ctx.fillText("Label", L, 262);
  ctx.font = `600 38px ${fonts.sans}`;
  ctx.fillText(f.who, L, 330, inner);
  ctx.font = `400 38px ${fonts.sans}`;
  ctx.fillText(f.plan, L, 380, inner);
  ctx.fillRect(L, 410, inner, 26);
  ctx.font = `500 30px ${fonts.mono}`;
  ctx.fillStyle = C.ink2;
  const cols = [R - 470, R - 240, R];
  ["500 kWh", "1,000 kWh", "2,000 kWh"].forEach((h, i) => { ctx.textAlign = "right"; ctx.fillText(h, cols[i], 490); });
  ctx.textAlign = "left";
  ctx.fillStyle = C.ink; ctx.fillRect(L, 515, inner, 5);
  ctx.font = `800 40px ${fonts.sans}`;
  ctx.fillText(f.avgHead, L, 580);
  f.avg.forEach((v, i) => {
    ctx.textAlign = "right";
    ctx.font = i === 1 ? `500 76px ${fonts.mono}` : `400 44px ${fonts.mono}`;
    ctx.fillText(v, cols[i], 680);
  });
  ctx.textAlign = "left";
  ctx.fillRect(L, 720, inner, 12);
  if (f.hot) {
    ctx.font = `600 40px ${fonts.mono}`;
    const lines = wrap(ctx, f.hot, inner - 40).slice(0, 4);
    const top = 780; const lh = 56;
    ctx.save(); ctx.translate(L - 6, top); ctx.rotate(-0.012);
    ctx.fillStyle = C.marker; ctx.fillRect(0, 0, inner + 12, lines.length * lh + 34);
    ctx.restore();
    ctx.fillStyle = C.ink;
    lines.forEach((l, i) => ctx.fillText(l, L + 14, top + 58 + i * lh));
  }
  ctx.fillStyle = C.ink2; ctx.font = `600 32px ${fonts.sans}`;
  ctx.fillText("↻", R - 26, TEX_H - 52);
  return cv;
}

function drawBack(f: CardFaces, fonts: Fonts): HTMLCanvasElement {
  const [cv, ctx] = sheet();
  const L = 64; const inner = TEX_W - 128;
  ctx.fillStyle = C.tint; ctx.fillRect(16, 16, TEX_W - 32, TEX_H - 32);
  ctx.fillStyle = C.ink;
  ctx.font = `800 54px ${fonts.sans}`;
  wrap(ctx, f.really, inner).slice(0, 3).forEach((l, i) => ctx.fillText(l, L, 150 + i * 64));
  ctx.fillStyle = C.loss;
  ctx.font = `500 300px ${fonts.mono}`;
  ctx.fillText(f.real, L - 14, 560, inner + 20);
  ctx.fillStyle = C.ink2;
  ctx.font = `400 92px ${fonts.mono}`;
  ctx.fillText(f.sticker, L, 730);
  const w = ctx.measureText(f.sticker).width;
  ctx.fillStyle = C.loss; ctx.fillRect(L - 6, 695, w + 12, 9);
  ctx.fillStyle = C.ink2; ctx.font = `600 44px ${fonts.sans}`;
  ctx.fillText(f.stickerWord, L + w + 26, 722);
  ctx.font = `900 76px ${fonts.sans}`;
  const mw = Math.min(inner, ctx.measureText(f.more).width);
  ctx.save(); ctx.translate(L - 10, 830); ctx.rotate(-0.02);
  ctx.fillStyle = C.marker; ctx.fillRect(0, 0, mw + 28, 104);
  ctx.restore();
  ctx.fillStyle = C.ink;
  ctx.fillText(f.more, L, 908, inner);
  return cv;
}

function texture(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

type CardProps = { faces: CardFaces; flipped: boolean; onReady: () => void };

function Card({ faces, flipped, onReady }: CardProps) {
  const group = useRef<THREE.Group>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const readySent = useRef(false);
  const [fonts, setFonts] = useState<Fonts | null>(null);
  useEffect(() => {
    let live = true;
    void document.fonts.ready.then(() => { if (live) setFonts(pageFonts()); });
    const move = (e: PointerEvent) => {
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 };
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { live = false; window.removeEventListener("pointermove", move); };
  }, []);

  const materials = useMemo(() => {
    if (!fonts) return null;
    const edge = new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.6 });
    const face = (cv: HTMLCanvasElement) => { const map = texture(cv); return new THREE.MeshPhysicalMaterial({
      map, emissiveMap: map, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.45, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.4, sheenColor: new THREE.Color("#ffd9a8"),
    }); };
    // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
    return [edge, edge, edge, edge, face(drawFront(faces, fonts)), face(drawBack(faces, fonts))];
  }, [faces, fonts]);

  useEffect(() => () => {
    materials?.forEach((m) => { (m as THREE.MeshPhysicalMaterial).map?.dispose(); m.dispose(); });
  }, [materials]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g || !materials) return;
    if (!readySent.current) { readySent.current = true; onReady(); }
    const t = state.clock.elapsedTime;
    const p = pointer.current;
    const targetY = BASE_TILT.y + (flipped ? Math.PI : 0) + p.x * POINTER_TILT;
    const targetX = BASE_TILT.x + p.y * POINTER_TILT * 0.6;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetY, FLIP_DAMP, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, TILT_DAMP, delta);
    g.rotation.z = BASE_TILT.z + Math.sin(t * 0.6) * 0.015;
    g.position.y = Math.sin(t * 0.9) * FLOAT_AMP;
  });

  if (!materials) return null;
  return (
    <group ref={group} rotation={[BASE_TILT.x, BASE_TILT.y, BASE_TILT.z]}>
      <mesh material={materials}>
        <boxGeometry args={[CARD_W, CARD_H, CARD_D]} />
      </mesh>
    </group>
  );
}

type Props = CardProps & { onFlip: () => void };

/** The hero label as a lit, slightly tilted card. Click flips it; it only draws while it is on screen. */
export function LabelCard3D({ faces, flipped, onReady, onFlip }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrapRef} className="h-full w-full" onClick={onFlip}>
      <Canvas dpr={[1, 2]} gl={{ alpha: true, antialias: true }} camera={{ position: [0, 0, 7.5], fov: 34 }}
        frameloop={visible ? "always" : "never"} flat>
        <ambientLight intensity={1.7} color="#fff8ec" />
        <directionalLight position={[3, 4, 6]} intensity={1.6} color="#fff4dc" />
        {/* warm peach rim from behind-left, the house glow */}
        <directionalLight position={[-5, 1, -4]} intensity={2.4} color="#ffbc95" />
        <pointLight position={[2, -3, 3]} intensity={6} color="#ffe58a" />
        <Card faces={faces} flipped={flipped} onReady={onReady} />
      </Canvas>
    </div>
  );
}
