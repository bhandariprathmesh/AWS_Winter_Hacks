import { useEffect, useRef } from 'react';

function createSnowflakeSprite(radius, blurFactor) {
  const pad = Math.ceil(radius * blurFactor) + 2;
  const size = (radius + pad) * 2;
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;

  const octx = offscreen.getContext('2d');
  if (!octx) return offscreen;

  const cx = size / 2;
  const cy = size / 2;
  const grad = octx.createRadialGradient(cx, cy, 0, cx, cy, radius + pad);

  // Pure white snow center with a gentle frost-blue rim so particles stay crisp on light cream backgrounds
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.38, 'rgba(240, 248, 253, 0.95)');
  grad.addColorStop(0.7, 'rgba(120, 170, 204, 0.52)');
  grad.addColorStop(1, 'rgba(120, 170, 204, 0)');

  octx.fillStyle = grad;
  octx.beginPath();
  octx.arc(cx, cy, radius + pad, 0, Math.PI * 2);
  octx.fill();

  return offscreen;
}

function createCrystalSprite(size = 36) {
  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;

  const octx = offscreen.getContext('2d');
  if (!octx) return offscreen;

  const c = size / 2;
  const arm = size * 0.4;

  octx.translate(c, c);
  octx.lineCap = 'round';
  octx.strokeStyle = 'rgba(108, 160, 198, 0.92)';
  octx.lineWidth = 1.65;

  for (let i = 0; i < 6; i += 1) {
    octx.save();
    octx.rotate((Math.PI / 3) * i);
    octx.beginPath();
    octx.moveTo(0, 0);
    octx.lineTo(0, -arm);
    octx.moveTo(0, -arm * 0.58);
    octx.lineTo(-arm * 0.24, -arm * 0.78);
    octx.moveTo(0, -arm * 0.58);
    octx.lineTo(arm * 0.24, -arm * 0.78);
    octx.stroke();
    octx.restore();
  }

  octx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  octx.beginPath();
  octx.arc(0, 0, 2.1, 0, Math.PI * 2);
  octx.fill();

  return offscreen;
}

function createFlake(width, height, sprites, initialSpread = false) {
  const roll = Math.random();
  let tier = 0; // 0: tiny distant, 1: medium soft, 2: larger blurred foreground, 3: 6-point crystal
  if (roll > 0.87) tier = 3;
  else if (roll > 0.73) tier = 2;
  else if (roll > 0.36) tier = 1;

  const radius =
    tier === 0
      ? 1.7 + Math.random() * 1.1
      : tier === 1
      ? 3.0 + Math.random() * 1.6
      : tier === 2
      ? 5.2 + Math.random() * 2.4
      : 4.0 + Math.random() * 1.8;

  const speedY =
    tier === 0
      ? 24 + Math.random() * 18
      : tier === 1
      ? 38 + Math.random() * 24
      : tier === 2
      ? 52 + Math.random() * 26
      : 34 + Math.random() * 20;

  return {
    x: Math.random() * width,
    y: initialSpread ? Math.random() * height : -16 - Math.random() * 44,
    tier,
    radius,
    speedY,
    swaySpeed: 0.55 + Math.random() * 1.05,
    swayAmplitude: tier === 0 ? 10 : tier === 1 ? 18 : 24,
    phase: Math.random() * Math.PI * 2,
    windBias: (Math.random() - 0.5) * 8,
    rotation: Math.random() * Math.PI * 2,
    spinSpeed: tier === 3 ? (Math.random() - 0.5) * 0.85 : 0,
    alpha:
      tier === 0
        ? 0.7 + Math.random() * 0.25
        : tier === 1
        ? 0.82 + Math.random() * 0.16
        : tier === 2
        ? 0.58 + Math.random() * 0.24
        : 0.72 + Math.random() * 0.22,
    sprite: sprites[tier],
  };
}

export default function SnowfallLayer() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    // Pre-render 3 snow sprites + 1 crisp crystal sprite once for low CPU usage
    const sprites = [
      createSnowflakeSprite(2.2, 0.9),
      createSnowflakeSprite(3.8, 1.4),
      createSnowflakeSprite(6.4, 2.2),
      createCrystalSprite(36),
    ];

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let flakes = [];
    let animId = 0;
    let lastTime = performance.now();

    const targetCount = (w) => (w < 640 ? 40 : w < 1024 ? 62 : 88);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const desired = targetCount(width);
      if (flakes.length === 0) {
        flakes = Array.from({ length: desired }, () =>
          createFlake(width, height, sprites, true)
        );
      } else if (flakes.length < desired) {
        while (flakes.length < desired) {
          flakes.push(createFlake(width, height, sprites, true));
        }
      } else if (flakes.length > desired) {
        flakes.length = desired;
      }
    };

    const tick = (now) => {
      animId = window.requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        f.phase += f.swaySpeed * dt;
        f.x += (Math.sin(f.phase) * f.swayAmplitude + f.windBias) * dt;
        f.rotation += f.spinSpeed * dt;

        // Wrap horizontally & regenerate seamlessly at top after reaching bottom
        if (f.x > width + 20) f.x = -20;
        else if (f.x < -20) f.x = width + 20;

        if (f.y > height + 20) {
          flakes[i] = createFlake(width, height, sprites, false);
          continue;
        }

        const drawSize = f.tier === 3 ? f.radius * 4.2 : f.radius * 3.4;
        ctx.globalAlpha = f.alpha;
        if (f.tier === 3) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rotation);
          ctx.drawImage(f.sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        } else {
          ctx.drawImage(
            f.sprite,
            f.x - drawSize / 2,
            f.y - drawSize / 2,
            drawSize,
            drawSize
          );
        }
      }
      ctx.globalAlpha = 1;
    };

    const handleMotionChange = (event) => {
      if (event.matches) {
        window.cancelAnimationFrame(animId);
        ctx.clearRect(0, 0, width, height);
      } else {
        lastTime = performance.now();
        animId = window.requestAnimationFrame(tick);
      }
    };

    resize();
    animId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize, { passive: true });
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] select-none"
    />
  );
}
