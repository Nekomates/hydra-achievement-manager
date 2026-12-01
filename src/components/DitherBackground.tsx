import React, { useEffect, useRef } from 'react';

// 8x8 Bayer ordered dithering matrix normalized to [0, 1)
const BAYER_8X8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
].map((row) => row.map((v) => (v + 0.5) / 64));

function parseCssColorToRgb(colorStr: string): [number, number, number] {
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext('2d');
  if (!ctx) return [128, 128, 128];
  ctx.fillStyle = '#808080';
  ctx.fillStyle = colorStr.trim();
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  return [data[0], data[1], data[2]];
}

interface DitherBackgroundProps {
  /** Intensity multiplier (e.g. 1 on welcome step, 0.45 on inner steps) */
  intensity?: number;
  /** Re-sample theme CSS variables when this key changes */
  themeKey?: string;
}

const DitherBackground: React.FC<DitherBackgroundProps> = ({
  intensity = 1,
  themeKey,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.38,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const primaryVar = styles.getPropertyValue('--primary') || styles.getPropertyValue('--foreground');
    const fgVar = styles.getPropertyValue('--foreground');
    const [pr, pg, pb] = parseCssColorToRgb(primaryVar || '#ffffff');
    const [fr, fg, fb] = parseCssColorToRgb(fgVar || '#ffffff');
    // Blend primary & foreground for a balanced accent dot color
    const dotR = Math.round(pr * 0.65 + fr * 0.35);
    const dotG = Math.round(pg * 0.65 + fg * 0.35);
    const dotB = Math.round(pb * 0.65 + fb * 0.35);

    const PIXEL_SCALE = 3;
    let width = 0;
    let height = 0;
    let imageData: ImageData | null = null;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = Math.max(1, Math.floor(parent.clientWidth / PIXEL_SCALE));
      height = Math.max(1, Math.floor(parent.clientHeight / PIXEL_SCALE));
      canvas.width = width;
      canvas.height = height;
      imageData = ctx.createImageData(width, height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerRef.current = {
        x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
        active: true,
      };
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    let rafId = 0;
    let lastDraw = 0;
    const startTime = performance.now();

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      // Cap around ~30fps for smooth, ultra-lightweight background animation
      if (now - lastDraw < 33 || !imageData || width === 0 || height === 0) return;
      lastDraw = now;

      const t = (now - startTime) * 0.00055;
      const data = imageData.data;
      const px = pointerRef.current.x;
      const py = pointerRef.current.y;
      const maxAlpha = Math.round(44 * intensity);

      for (let y = 0; y < height; y++) {
        const ny = y / height;
        const bayerRow = BAYER_8X8[y & 7];

        for (let x = 0; x < width; x++) {
          const nx = x / width;

          // Multi-wave organic field + radial focus around cursor
          const wave1 = Math.sin(nx * 5.2 + t * 1.15) * Math.cos(ny * 4.4 - t * 0.9);
          const wave2 = Math.sin((nx + ny) * 6.5 - t * 0.8) * 0.5;
          const wave3 = Math.cos((nx - ny) * 4.0 + t * 0.65) * 0.35;

          const dx = nx - px;
          const dy = (ny - py) * (height / Math.max(1, width));
          const dist = Math.sqrt(dx * dx + dy * dy);
          const cursorGlow = Math.exp(-dist * dist * 8.0) * 0.34;

          // Keep center/background clean by leaving troughs at 0 and accentuating crests
          const edgeFade = Math.sin(nx * Math.PI) * 0.45 + 0.55;
          const verticalFade = 1 - Math.abs(ny - 0.45) * 0.65;
          const raw =
            ((wave1 + wave2 + wave3) * 0.24 + 0.14 + cursorGlow) *
            edgeFade *
            Math.max(0.15, verticalFade);
          const field = Math.pow(Math.max(0, raw), 1.65);

          const threshold = bayerRow[x & 7];
          const idx = (y * width + x) * 4;

          if (field > threshold) {
            data[idx] = dotR;
            data[idx + 1] = dotG;
            data[idx + 2] = dotB;
            data[idx + 3] = maxAlpha;
          } else {
            data[idx + 3] = 0;
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [intensity, themeKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

export default DitherBackground;
