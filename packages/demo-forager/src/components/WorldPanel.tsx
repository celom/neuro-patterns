import { useEffect, useRef } from 'react';
import type { World } from '../simulation/world';
import type { ForagerState } from '../simulation/types';
import type { TickTrace } from '@celom/cognitive-loop';

interface WorldPanelProps {
  world: World | null;
  trace: TickTrace<ForagerState> | null;
}

const CELL_COLORS: Record<string, string> = {
  nutrient: '#22c55e',
  toxin: '#ef4444',
  agent: '#64748b',
  empty: 'transparent',
  neutral: '#334155',
};

export function WorldPanel({ world, trace }: WorldPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !world) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const gridW = world.config.width;
    const gridH = world.config.height;
    const padding = 16;
    const cellSize = Math.min(
      (w - padding * 2) / gridW,
      (h - padding * 2) / gridH,
    );
    const offsetX = (w - cellSize * gridW) / 2;
    const offsetY = (h - cellSize * gridH) / 2;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Grid lines — very faint
    ctx.strokeStyle = 'rgba(100, 200, 255, 0.04)';
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= gridW; x++) {
      ctx.beginPath();
      ctx.moveTo(offsetX + x * cellSize, offsetY);
      ctx.lineTo(offsetX + x * cellSize, offsetY + gridH * cellSize);
      ctx.stroke();
    }
    for (let y = 0; y <= gridH; y++) {
      ctx.beginPath();
      ctx.moveTo(offsetX, offsetY + y * cellSize);
      ctx.lineTo(offsetX + gridW * cellSize, offsetY + y * cellSize);
      ctx.stroke();
    }

    // Draw grid cells
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const cell = world.grid[y][x];
        if (cell.type === 'empty') continue;
        const cx = offsetX + (x + 0.5) * cellSize;
        const cy = offsetY + (y + 0.5) * cellSize;
        const r = cellSize * 0.32;

        const color = CELL_COLORS[cell.type] ?? '#334155';

        // Glow
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();

        // Inner bright core
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = color + 'cc';
        ctx.fill();
      }
    }

    // Draw NPCs
    for (const npc of world.npcs) {
      const cx = offsetX + (npc.position[0] + 0.5) * cellSize;
      const cy = offsetY + (npc.position[1] + 0.5) * cellSize;
      const r = cellSize * 0.28;

      ctx.save();
      ctx.shadowColor = '#64748b';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#64748b';
      ctx.fill();
      ctx.restore();

      // Direction indicator
      ctx.beginPath();
      ctx.moveTo(
        cx + Math.cos(npc.heading) * r * 1.3,
        cy + Math.sin(npc.heading) * r * 1.3,
      );
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.lineTo(cx, cy);
      ctx.stroke();
    }

    // Trail
    const trail = world.trail;
    if (trail.length > 1) {
      for (let i = 1; i < trail.length; i++) {
        const alpha = (i / trail.length) * 0.4;
        const px = offsetX + (trail[i][0] + 0.5) * cellSize;
        const py = offsetY + (trail[i][1] + 0.5) * cellSize;
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 240, 255, ${alpha})`;
        ctx.fill();
      }
    }

    // Vision cone
    const creature = world.creature;
    const cx = offsetX + (creature.position[0] + 0.5) * cellSize;
    const cy = offsetY + (creature.position[1] + 0.5) * cellSize;
    const visionDist = world.config.visionRange * cellSize;
    const halfAngle = world.config.visionAngle / 2;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(
      cx,
      cy,
      visionDist,
      creature.heading - halfAngle,
      creature.heading + halfAngle,
    );
    ctx.closePath();
    const vGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, visionDist);
    vGrad.addColorStop(0, 'rgba(0, 240, 255, 0.08)');
    vGrad.addColorStop(1, 'rgba(0, 240, 255, 0.01)');
    ctx.fillStyle = vGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.12)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.restore();

    // Creature — triangle with behavioral tells (Fix #8)
    const triSize = cellSize * 0.4;
    const energy = creature.energy;
    const arousal = creature.arousal;
    const stress = creature.stress;

    // Behavioral tell: high arousal → jittery heading offset
    const jitter = arousal > 0.3
      ? (Math.random() - 0.5) * arousal * 0.3
      : 0;

    // Behavioral tell: low energy → creature shrinks slightly
    const energyScale = 0.7 + energy * 0.3;

    // Behavioral tell: high stress → color shifts toward red
    const stressR = Math.round(stress * 200);
    const creatureColor = stress > 0.3
      ? `rgb(${stressR}, ${240 - stressR}, 255)`
      : '#00f0ff';

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(creature.heading + jitter);

    const sz = triSize * energyScale;
    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.6, -sz * 0.5);
    ctx.lineTo(-sz * 0.6, sz * 0.5);
    ctx.closePath();

    // Neon glow — pulsing when aroused
    ctx.shadowColor = creatureColor;
    ctx.shadowBlur = 12 + arousal * 8;
    ctx.fillStyle = creatureColor;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Inner bright core
    ctx.beginPath();
    ctx.moveTo(sz * 0.6, 0);
    ctx.lineTo(-sz * 0.3, -sz * 0.25);
    ctx.lineTo(-sz * 0.3, sz * 0.25);
    ctx.closePath();
    ctx.fillStyle = stress > 0.3 ? '#ffb0b0' : '#b0f8ff';
    ctx.fill();
    ctx.restore();

    // Counterfactual ghost paths
    if (trace?.counterfactuals && trace.counterfactuals.length > 0) {
      const ghosts = trace.counterfactuals.slice(0, 2);
      for (let gi = 0; gi < ghosts.length; gi++) {
        const ghost = ghosts[gi];
        const gState = ghost.scenario.hypothetical as ForagerState;
        if (!gState?.position) continue;
        const gx = offsetX + (gState.position[0] + 0.5) * cellSize;
        const gy = offsetY + (gState.position[1] + 0.5) * cellSize;

        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = `rgba(0, 240, 255, ${0.2 - gi * 0.07})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(gx, gy);
        ctx.stroke();

        // Ghost triangle
        ctx.globalAlpha = 0.15 - gi * 0.05;
        ctx.translate(gx, gy);
        ctx.rotate(gState.heading);
        ctx.beginPath();
        ctx.moveTo(triSize * 0.7, 0);
        ctx.lineTo(-triSize * 0.4, -triSize * 0.35);
        ctx.lineTo(-triSize * 0.4, triSize * 0.35);
        ctx.closePath();
        ctx.fillStyle = '#00f0ff';
        ctx.fill();
        ctx.restore();
      }
    }
  }, [world, trace]);

  // Resize observer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ro = new ResizeObserver(() => {
      // Trigger re-render by changing nothing — the main effect redraws
      cancelAnimationFrame(animRef.current);
      animRef.current = requestAnimationFrame(() => {
        canvas.dispatchEvent(new Event('resize'));
      });
    });
    ro.observe(canvas.parentElement!);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute top-3 left-3 z-10">
        <span
          className="text-[10px] uppercase tracking-[0.2em] font-medium"
          style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
        >
          World View
        </span>
      </div>
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        style={{ imageRendering: 'pixelated' }}
      />
      {world && !world.creature.alive && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
          <span
            className="text-lg tracking-widest uppercase"
            style={{ color: '#ef4444', fontFamily: "'DM Mono', monospace" }}
          >
            Creature Expired
          </span>
        </div>
      )}
    </div>
  );
}
