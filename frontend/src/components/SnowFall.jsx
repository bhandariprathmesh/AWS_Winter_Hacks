import { useEffect, useRef, useState } from 'react';
import { Snowflake } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const STORAGE_KEY = 'frost_guard_snow_enabled';

function readInitialSnowPref() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage access restrictions
  }
  return true;
}

function createParticle(width, height, spreadVertically = false) {
  const isGlyph = Math.random() > 0.86;
  const size = isGlyph ? 14 + Math.random() * 8 : 2 + Math.random() * 4;
  return {
    x: Math.random() * width,
    y: spreadVertically ? Math.random() * height : -24 - Math.random() * 40,
    isGlyph,
    size,
    speedY: isGlyph ? 26 + Math.random() * 20 : 28 + Math.random() * 34,
    swayAmp: isGlyph ? 14 + Math.random() * 12 : 8 + Math.random() * 14,
    swayFreq: 0.6 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2,
    driftX: (Math.random() - 0.5) * 10,
    alpha: 0.4 + Math.random() * 0.5,
  };
}

function drawParticles(ctx, particles) {
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    ctx.globalAlpha = p.alpha;

    if (p.isGlyph) {
      ctx.font = `${Math.round(p.size)}px system-ui, "Segoe UI Symbol", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(108, 162, 210, 0.6)';
      ctx.strokeText('❄', p.x, p.y);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('❄', p.x, p.y);
    } else {
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      const s = Math.max(2, Math.round(p.size));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px, py, s, s);
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = 'rgba(112, 168, 216, 0.52)';
      ctx.strokeRect(px, py, s, s);
    }
  }
  ctx.globalAlpha = 1;
}

export default function SnowFall() {
  const canvasRef = useRef(null);
  const [enabled, setEnabled] = useState(readInitialSnowPref);
  const { t } = useLanguage();

  const toggleSnow = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (!enabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return undefined;
    }

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles = [];
    let animId = 0;
    let lastTime = performance.now();

    const getTargetCount = (w, reduced) => {
      if (reduced) return w < 768 ? 8 : 16;
      return w < 768 ? 35 : 80;
    };

    const syncCanvasSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const desired = getTargetCount(width, motionQuery.matches);
      if (particles.length === 0) {
        particles = Array.from({ length: desired }, () => createParticle(width, height, true));
      } else if (particles.length < desired) {
        while (particles.length < desired) {
          particles.push(createParticle(width, height, true));
        }
      } else if (particles.length > desired) {
        particles.length = desired;
      }

      if (motionQuery.matches) {
        ctx.clearRect(0, 0, width, height);
        drawParticles(ctx, particles);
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

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.y += p.speedY * dt;
        p.phase += p.swayFreq * dt;
        p.x += (Math.sin(p.phase) * p.swayAmp + p.driftX) * dt;

        if (p.x > width + 24) p.x = -24;
        else if (p.x < -24) p.x = width + 24;

        if (p.y > height + 24) {
          particles[i] = createParticle(width, height, false);
        }
      }

      drawParticles(ctx, particles);
    };

    const startOrStatic = () => {
      window.cancelAnimationFrame(animId);
      syncCanvasSize();
      if (!motionQuery.matches && !document.hidden) {
        lastTime = performance.now();
        animId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(animId);
      } else if (!motionQuery.matches) {
        lastTime = performance.now();
        animId = window.requestAnimationFrame(tick);
      }
    };

    startOrStatic();
    window.addEventListener('resize', syncCanvasSize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    motionQuery.addEventListener('change', startOrStatic);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', syncCanvasSize);
      document.removeEventListener('visibilitychange', handleVisibility);
      motionQuery.removeEventListener('change', startOrStatic);
    };
  }, [enabled]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[25] select-none"
      />
      <button
        type="button"
        onClick={toggleSnow}
        aria-label={t('snow.toggleLabel')}
        aria-pressed={enabled}
        title={enabled ? t('snow.turnOff') : t('snow.turnOn')}
        className={`fixed bottom-4 left-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition-colors ${
          enabled
            ? 'border-sage-300 bg-cream-50/90 text-[#4a6b1f] hover:bg-white'
            : 'border-cream-300 bg-white/85 text-slate-400 hover:text-agri-800'
        }`}
      >
        <Snowflake className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </>
  );
}
