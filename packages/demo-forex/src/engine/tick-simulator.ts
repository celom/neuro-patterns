import type { Tick } from './types';

export interface TickSimulatorConfig {
  basePrice: number;
  minRegimeTicks: number;
  maxRegimeTicks: number;
}

const REGIMES = ['range', 'trend-up', 'trend-down', 'volatile'] as const;
type SimRegime = (typeof REGIMES)[number];

export function createTickSimulator(config: TickSimulatorConfig) {
  let price = config.basePrice;
  let time = 0;
  let regime: SimRegime = 'range';
  let ticksInRegime = 0;
  let regimeDuration = randomInt(config.minRegimeTicks, config.maxRegimeTicks);
  let rangeMid = price;

  function nextTick(): Tick {
    ticksInRegime++;
    if (ticksInRegime > regimeDuration) {
      const others = REGIMES.filter((r) => r !== regime);
      regime = others[Math.floor(Math.random() * others.length)];
      ticksInRegime = 0;
      regimeDuration = randomInt(config.minRegimeTicks, config.maxRegimeTicks);
      rangeMid = price;
    }

    switch (regime) {
      case 'range':
        price += (Math.random() - 0.5) * 0.0003;
        price += (rangeMid - price) * 0.05; // mean-revert
        break;
      case 'trend-up':
        price += Math.random() * 0.0002 + 0.0001;
        break;
      case 'trend-down':
        price -= Math.random() * 0.0002 + 0.0001;
        break;
      case 'volatile':
        price += (Math.random() - 0.5) * 0.0012;
        break;
    }

    return { price, time: time++ };
  }

  function reset() {
    price = config.basePrice;
    time = 0;
    regime = 'range';
    ticksInRegime = 0;
    regimeDuration = randomInt(config.minRegimeTicks, config.maxRegimeTicks);
    rangeMid = price;
  }

  return { nextTick, reset };
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
