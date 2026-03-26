// ---------------------------------------------------------------------------
// World Simulation — 2D grid with nutrients, toxins, agents, regime changes
// ---------------------------------------------------------------------------

import type {
  Action,
  AgentStrategy,
  CellObservation,
  CellType,
  Creature,
  GridCell,
  NPCAgent,
  PredictedBehavior,
  Regime,
  WorldConfig,
} from './types';
import { DEFAULT_WORLD_CONFIG } from './types';

// ---- Helpers ---------------------------------------------------------------

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function wrap(v: number, max: number): number {
  return ((v % max) + max) % max;
}

function angleDiff(a: number, b: number): number {
  let d = ((b - a) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  return d;
}

function distance(a: [number, number], b: [number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}

// ---- Regime Definitions ----------------------------------------------------

function createDefaultRegime(): Regime {
  const effects = new Map<CellType, PredictedBehavior>([
    ['nutrient', { effect: 'beneficial', magnitude: 0.3 }],
    ['toxin', { effect: 'harmful', magnitude: 0.4 }],
    ['neutral', { effect: 'neutral', magnitude: 0 }],
    ['agent', { effect: 'neutral', magnitude: 0 }],
  ]);
  return { effects, nutrientSpawnRate: 0.02, threatsMove: false };
}

function createSwappedRegime(): Regime {
  const effects = new Map<CellType, PredictedBehavior>([
    ['nutrient', { effect: 'harmful', magnitude: 0.3 }],
    ['toxin', { effect: 'beneficial', magnitude: 0.25 }],
    ['neutral', { effect: 'neutral', magnitude: 0 }],
    ['agent', { effect: 'neutral', magnitude: 0 }],
  ]);
  return { effects, nutrientSpawnRate: 0.01, threatsMove: true };
}

function createDangerousRegime(): Regime {
  const effects = new Map<CellType, PredictedBehavior>([
    ['nutrient', { effect: 'beneficial', magnitude: 0.15 }],
    ['toxin', { effect: 'harmful', magnitude: 0.6 }],
    ['neutral', { effect: 'harmful', magnitude: 0.1 }],
    ['agent', { effect: 'harmful', magnitude: 0.2 }],
  ]);
  return { effects, nutrientSpawnRate: 0.03, threatsMove: true };
}

const REGIME_POOL = [createDefaultRegime, createSwappedRegime, createDangerousRegime];

// ---- World -----------------------------------------------------------------

export class World {
  readonly config: WorldConfig;
  readonly grid: GridCell[][];
  readonly creature: Creature;
  readonly npcs: NPCAgent[];
  regime: Regime;
  tick: number;
  nextRegimeChange: number;
  regimeIndex: number;
  trail: [number, number][];

  constructor(config: WorldConfig = DEFAULT_WORLD_CONFIG) {
    this.config = config;
    this.tick = 0;
    this.regimeIndex = 0;
    this.regime = createDefaultRegime();
    this.nextRegimeChange = randInt(
      config.regimeChangeInterval[0],
      config.regimeChangeInterval[1],
    );
    this.trail = [];

    // Initialize grid
    this.grid = [];
    for (let y = 0; y < config.height; y++) {
      const row: GridCell[] = [];
      for (let x = 0; x < config.width; x++) {
        row.push({ type: 'empty', position: [x, y], regenTimer: 0 });
      }
      this.grid.push(row);
    }

    // Place nutrients
    for (let i = 0; i < config.nutrientCount; i++) {
      this.placeRandom('nutrient');
    }

    // Place toxins
    for (let i = 0; i < config.toxinCount; i++) {
      this.placeRandom('toxin');
    }

    // Initialize creature at center
    const cx = Math.floor(config.width / 2);
    const cy = Math.floor(config.height / 2);
    this.creature = {
      position: [cx, cy],
      heading: 0,
      energy: 0.8,
      arousal: 0.1,
      stress: 0.0,
      alive: true,
    };

    // Initialize NPC agents
    this.npcs = [];
    const strategies: AgentStrategy[] = ['greedy', 'random', 'oscillating'];
    for (let i = 0; i < config.agentCount; i++) {
      const pos = this.findEmpty();
      this.npcs.push({
        id: `npc-${i}`,
        position: pos,
        heading: Math.random() * 2 * Math.PI,
        strategy: strategies[i % strategies.length],
      });
    }
  }

  // ---- Grid operations -----------------------------------------------------

  private placeRandom(type: CellType): void {
    const pos = this.findEmpty();
    this.grid[pos[1]][pos[0]] = { type, position: pos, regenTimer: 0 };
  }

  private findEmpty(): [number, number] {
    const { width, height } = this.config;
    for (let attempts = 0; attempts < 200; attempts++) {
      const x = randInt(0, width - 1);
      const y = randInt(0, height - 1);
      if (this.grid[y][x].type === 'empty') {
        return [x, y];
      }
    }
    // Fallback: just return a random position
    return [randInt(0, width - 1), randInt(0, height - 1)];
  }

  cellAt(x: number, y: number): GridCell {
    const wx = wrap(x, this.config.width);
    const wy = wrap(y, this.config.height);
    return this.grid[wy][wx];
  }

  // ---- Vision --------------------------------------------------------------

  getVisibleCells(): CellObservation[] {
    const { visionRange, visionAngle, width, height } = this.config;
    const [cx, cy] = this.creature.position;
    const heading = this.creature.heading;
    const halfAngle = visionAngle / 2;
    const observations: CellObservation[] = [];

    // Include creature's own cell (distance 0, no angle check)
    const ownCell = this.grid[cy][cx];
    if (ownCell.type !== 'empty') {
      observations.push({
        type: ownCell.type as CellType,
        position: [cx, cy],
        distance: 0,
        direction: heading,
      });
    }

    for (let dy = -visionRange; dy <= visionRange; dy++) {
      for (let dx = -visionRange; dx <= visionRange; dx++) {
        if (dx === 0 && dy === 0) continue;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > visionRange) continue;

        const angle = Math.atan2(dy, dx);
        const diff = angleDiff(heading, angle);
        if (Math.abs(diff) > halfAngle) continue;

        const gx = wrap(cx + dx, width);
        const gy = wrap(cy + dy, height);
        const cell = this.grid[gy][gx];

        if (cell.type !== 'empty') {
          observations.push({
            type: cell.type as CellType,
            position: [gx, gy],
            distance: dist,
            direction: angle,
          });
        }
      }
    }

    // Also observe NPCs as 'agent' type
    for (const npc of this.npcs) {
      const dx = npc.position[0] - cx;
      const dy = npc.position[1] - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > visionRange) continue;
      const angle = Math.atan2(dy, dx);
      const diff = angleDiff(heading, angle);
      if (Math.abs(diff) > halfAngle) continue;

      observations.push({
        type: 'agent',
        position: npc.position,
        distance: dist,
        direction: angle,
      });
    }

    return observations;
  }

  // ---- Creature Actions ----------------------------------------------------

  applyAction(action: Action): void {
    const { width, height } = this.config;
    const c = this.creature;

    switch (action) {
      case 'move-forward': {
        const dx = Math.round(Math.cos(c.heading));
        const dy = Math.round(Math.sin(c.heading));
        c.position = [
          wrap(c.position[0] + dx, width),
          wrap(c.position[1] + dy, height),
        ];
        this.trail.push([...c.position]);
        if (this.trail.length > 20) this.trail.shift();
        break;
      }
      case 'turn-left':
        c.heading = (c.heading - Math.PI / 4 + 2 * Math.PI) % (2 * Math.PI);
        break;
      case 'turn-right':
        c.heading = (c.heading + Math.PI / 4) % (2 * Math.PI);
        break;
      case 'eat': {
        const cell = this.cellAt(c.position[0], c.position[1]);
        if (cell.type === 'nutrient' || cell.type === 'toxin') {
          const effect = this.regime.effects.get(cell.type);
          if (effect) {
            if (effect.effect === 'beneficial') {
              c.energy = Math.min(1, c.energy + effect.magnitude);
            } else if (effect.effect === 'harmful') {
              c.energy = Math.max(0, c.energy - effect.magnitude);
              c.stress = Math.min(1, c.stress + 0.2);
              c.arousal = Math.min(1, c.arousal + 0.3);
            }
          }
          // Mark cell for regeneration
          cell.type = 'empty';
          cell.regenTimer = randInt(15, 40);
        }
        break;
      }
      case 'flee': {
        // Move away from nearest visible threat
        const dx = Math.round(-Math.cos(c.heading));
        const dy = Math.round(-Math.sin(c.heading));
        c.position = [
          wrap(c.position[0] + dx, width),
          wrap(c.position[1] + dy, height),
        ];
        this.trail.push([...c.position]);
        if (this.trail.length > 20) this.trail.shift();
        break;
      }
      case 'wait':
        break;
    }
  }

  // ---- Tick ----------------------------------------------------------------

  step(): void {
    this.tick++;
    const c = this.creature;

    // Homeostatic decay
    c.energy = Math.max(0, c.energy - this.config.energyDecayRate);
    c.arousal = Math.max(0, c.arousal - this.config.arousalDecayRate);
    c.stress = Math.max(0, c.stress - this.config.stressDecayRate);

    // Check survival
    if (c.energy <= 0) {
      c.alive = false;
    }

    // Regenerate depleted cells
    for (let y = 0; y < this.config.height; y++) {
      for (let x = 0; x < this.config.width; x++) {
        const cell = this.grid[y][x];
        if (cell.regenTimer > 0) {
          cell.regenTimer--;
          if (cell.regenTimer === 0) {
            cell.type = Math.random() < 0.7 ? 'nutrient' : 'toxin';
          }
        }
      }
    }

    // Stochastic nutrient spawn
    if (Math.random() < this.regime.nutrientSpawnRate) {
      this.placeRandom('nutrient');
    }

    // Move NPCs
    this.moveNPCs();

    // Regime change check
    if (this.tick >= this.nextRegimeChange) {
      this.triggerRegimeChange();
    }
  }

  // ---- NPC Movement --------------------------------------------------------

  private moveNPCs(): void {
    const { width, height } = this.config;

    for (const npc of this.npcs) {
      switch (npc.strategy) {
        case 'greedy': {
          // Move toward nearest nutrient
          let nearest: GridCell | null = null;
          let nearestDist = Infinity;
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              if (this.grid[y][x].type === 'nutrient') {
                const d = distance(npc.position, [x, y]);
                if (d < nearestDist) {
                  nearestDist = d;
                  nearest = this.grid[y][x];
                }
              }
            }
          }
          if (nearest && Math.random() < 0.3) {
            const dx = Math.sign(nearest.position[0] - npc.position[0]);
            const dy = Math.sign(nearest.position[1] - npc.position[1]);
            npc.position = [
              wrap(npc.position[0] + dx, width),
              wrap(npc.position[1] + dy, height),
            ];
          }
          break;
        }
        case 'random': {
          if (Math.random() < 0.3) {
            npc.position = [
              wrap(npc.position[0] + randInt(-1, 1), width),
              wrap(npc.position[1] + randInt(-1, 1), height),
            ];
          }
          break;
        }
        case 'oscillating': {
          // Back and forth along one axis
          const phase = Math.sin(this.tick * 0.1);
          const dx = phase > 0 ? 1 : -1;
          if (Math.random() < 0.25) {
            npc.position = [wrap(npc.position[0] + dx, width), npc.position[1]];
          }
          break;
        }
      }
    }
  }

  // ---- Regime Changes ------------------------------------------------------

  triggerRegimeChange(): void {
    this.regimeIndex = (this.regimeIndex + 1) % REGIME_POOL.length;
    this.regime = REGIME_POOL[this.regimeIndex]();
    this.nextRegimeChange =
      this.tick +
      randInt(
        this.config.regimeChangeInterval[0],
        this.config.regimeChangeInterval[1],
      );
  }

  // ---- Reset ---------------------------------------------------------------

  reset(): void {
    this.tick = 0;
    this.regimeIndex = 0;
    this.regime = createDefaultRegime();
    this.nextRegimeChange = randInt(
      this.config.regimeChangeInterval[0],
      this.config.regimeChangeInterval[1],
    );
    this.trail = [];

    // Clear grid
    for (let y = 0; y < this.config.height; y++) {
      for (let x = 0; x < this.config.width; x++) {
        this.grid[y][x] = { type: 'empty', position: [x, y], regenTimer: 0 };
      }
    }

    // Re-place items
    for (let i = 0; i < this.config.nutrientCount; i++) {
      this.placeRandom('nutrient');
    }
    for (let i = 0; i < this.config.toxinCount; i++) {
      this.placeRandom('toxin');
    }

    // Reset creature
    const cx = Math.floor(this.config.width / 2);
    const cy = Math.floor(this.config.height / 2);
    Object.assign(this.creature, {
      position: [cx, cy] as [number, number],
      heading: 0,
      energy: 0.8,
      arousal: 0.1,
      stress: 0.0,
      alive: true,
    });

    // Reset NPCs
    for (const npc of this.npcs) {
      const pos = this.findEmpty();
      npc.position = pos;
      npc.heading = Math.random() * 2 * Math.PI;
    }
  }
}
