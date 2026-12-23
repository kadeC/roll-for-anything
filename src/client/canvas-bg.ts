/**
 * Lightweight, theme-reactive interactive ambient canvas.
 * Renders subtle geometric tabletop motes that respond softly to pointer motion
 * and emit a celebratory burst when a die lands. Respects prefers-reduced-motion
 * and automatically pauses on `minimal-clean` or when the document is hidden.
 */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  baseAlpha: number;
  tone: 'accent' | 'gold' | 'ink';
  life?: number;
  maxLife?: number;
  burst?: boolean;
}

export interface AmbientCanvasController {
  refreshPalette: () => void;
  triggerBurst: (clientX?: number, clientY?: number) => void;
  destroy: () => void;
}

export function initAmbientCanvas(canvas: HTMLCanvasElement | null): AmbientCanvasController {
  if (!canvas) {
    return {
      refreshPalette: () => {},
      triggerBurst: () => {},
      destroy: () => {},
    };
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      refreshPalette: () => {},
      triggerBurst: () => {},
      destroy: () => {},
    };
  }

  const canvasEl: HTMLCanvasElement = canvas;
  const context: CanvasRenderingContext2D = ctx;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId: number | null = null;
  let pointerX = -9999;
  let pointerY = -9999;
  let palette = {
    accent: '#d94826',
    gold: '#e5a020',
    ink: '#221c16',
    isDark: false,
    bgMode: 'ambient-silk',
  };

  const particles: Particle[] = [];

  function readPalette(): void {
    const root = document.documentElement;
    const cs = getComputedStyle(root);
    palette = {
      accent: cs.getPropertyValue('--accent').trim() || '#d94826',
      gold: cs.getPropertyValue('--gold').trim() || '#e5a020',
      ink: cs.getPropertyValue('--ink').trim() || '#221c16',
      isDark: root.dataset.colorMode === 'dark',
      bgMode: root.dataset.bg || 'ambient-silk',
    };
  }

  function resize(): void {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvasEl.width = Math.max(1, Math.floor(width * dpr));
    canvasEl.height = Math.max(1, Math.floor(height * dpr));
    canvasEl.style.width = `${width}px`;
    canvasEl.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedAmbientParticles();
    if (reducedMotionQuery.matches) {
      drawStaticFrame();
    }
  }

  function seedAmbientParticles(): void {
    // Keep only ambient (non-burst) particles scaled to viewport area
    const targetCount = Math.min(48, Math.max(18, Math.floor((width * height) / 36000)));
    const existingAmbient = particles.filter((p) => !p.burst);
    if (existingAmbient.length >= targetCount) {
      // Trim extras while preserving burst particles
      let removed = 0;
      const toRemove = existingAmbient.length - targetCount;
      for (let i = particles.length - 1; i >= 0 && removed < toRemove; i--) {
        if (!particles[i].burst) {
          particles.splice(i, 1);
          removed++;
        }
      }
      return;
    }

    const tones: Array<Particle['tone']> = ['ink', 'ink', 'accent', 'gold'];
    while (particles.filter((p) => !p.burst).length < targetCount) {
      const size = Math.random() < 0.72 ? 3 : 4;
      const baseAlpha = 0.08 + Math.random() * 0.14;
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.08 - Math.random() * 0.18,
        size,
        alpha: baseAlpha,
        baseAlpha,
        tone: tones[Math.floor(Math.random() * tones.length)],
      });
    }
  }

  function toneColor(tone: Particle['tone']): string {
    if (tone === 'accent') return palette.accent;
    if (tone === 'gold') return palette.gold;
    return palette.ink;
  }

  function isQuietMode(): boolean {
    return palette.bgMode === 'minimal-clean';
  }

  function drawStaticFrame(): void {
    context.clearRect(0, 0, width, height);
    if (isQuietMode()) return;
    const alphaScale = palette.isDark ? 1.15 : 0.82;
    for (const p of particles) {
      if (p.burst) continue;
      context.globalAlpha = Math.min(0.4, p.baseAlpha * alphaScale);
      context.fillStyle = toneColor(p.tone);
      context.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    context.globalAlpha = 1;
  }

  function step(): void {
    rafId = null;
    if (document.hidden || reducedMotionQuery.matches) return;

    context.clearRect(0, 0, width, height);
    const quiet = isQuietMode();
    const alphaScale = palette.isDark ? 1.25 : 0.85;
    const hearthDrift = palette.bgMode === 'candlelight-hearth' ? -0.22 : 0;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];

      if (p.burst) {
        p.life = (p.life ?? 0) + 1;
        const maxLife = p.maxLife ?? 42;
        if (p.life >= maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy = p.vy * 0.96 + 0.06;
        const t = 1 - p.life / maxLife;
        context.globalAlpha = t * 0.72;
        context.fillStyle = toneColor(p.tone);
        context.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        continue;
      }

      if (quiet) continue;

      p.x += p.vx;
      p.y += p.vy + hearthDrift;

      // Gentle pointer wake repulsion & subtle highlight
      const dx = p.x - pointerX;
      const dy = p.y - pointerY;
      const distSq = dx * dx + dy * dy;
      let boost = 0;
      if (distSq < 19600 && distSq > 1) {
        const dist = Math.sqrt(distSq);
        const force = (140 - dist) / 140;
        p.x += (dx / dist) * force * 0.9;
        p.y += (dy / dist) * force * 0.9;
        boost = force * 0.28;
      }

      // Wrap around viewport smoothly
      if (p.y < -10) {
        p.y = height + 8;
        p.x = Math.random() * width;
      } else if (p.y > height + 10) {
        p.y = -8;
      }
      if (p.x < -10) p.x = width + 8;
      if (p.x > width + 10) p.x = -8;

      context.globalAlpha = Math.min(0.55, p.baseAlpha * alphaScale + boost);
      context.fillStyle = boost > 0.12 ? palette.accent : toneColor(p.tone);
      context.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    context.globalAlpha = 1;
    rafId = window.requestAnimationFrame(step);
  }

  function start(): void {
    if (reducedMotionQuery.matches) {
      drawStaticFrame();
      return;
    }
    if (rafId === null && !document.hidden) {
      rafId = window.requestAnimationFrame(step);
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return;
    pointerX = e.clientX;
    pointerY = e.clientY;
  }

  function onPointerLeave(): void {
    pointerX = -9999;
    pointerY = -9999;
  }

  function onVisibilityChange(): void {
    if (document.hidden) {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      start();
    }
  }

  function onMotionChange(): void {
    if (reducedMotionQuery.matches) {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      drawStaticFrame();
    } else {
      start();
    }
  }

  readPalette();
  resize();
  start();

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  reducedMotionQuery.addEventListener('change', onMotionChange);

  return {
    refreshPalette() {
      readPalette();
      if (reducedMotionQuery.matches) {
        drawStaticFrame();
      }
    },
    triggerBurst(clientX?: number, clientY?: number) {
      if (reducedMotionQuery.matches) return;
      const cx = clientX ?? width * 0.65;
      const cy = clientY ?? height * 0.45;
      const count = 18;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = 2.0 + Math.random() * 3.4;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          size: Math.random() < 0.5 ? 4 : 5,
          alpha: 0.75,
          baseAlpha: 0.75,
          tone: i % 2 === 0 ? 'accent' : 'gold',
          life: 0,
          maxLife: 34 + Math.floor(Math.random() * 18),
          burst: true,
        });
      }
      start();
    },
    destroy() {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery.removeEventListener('change', onMotionChange);
    },
  };
}
