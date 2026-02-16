import type { NotificationEvent } from '../domain/types';
import { ALL_TEMPLATES, type EventTemplate } from './event-templates';

let nextId = 0;

function generateId(): string {
  return `evt-${Date.now()}-${nextId++}`;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function fromTemplate(template: EventTemplate): NotificationEvent {
  return {
    id: generateId(),
    channel: template.channel,
    title: template.title,
    body: template.body,
    sender: template.sender,
    rawUrgency: template.rawUrgency,
    timestamp: Date.now(),
  };
}

export interface EventGenerator {
  /** Generate a single random notification event. */
  next(): NotificationEvent;
  /** Reset the internal ID counter (for testing). */
  reset(): void;
}

export function createEventGenerator(
  templates: readonly EventTemplate[] = ALL_TEMPLATES
): EventGenerator {
  return {
    next(): NotificationEvent {
      return fromTemplate(pickRandom(templates));
    },
    reset(): void {
      nextId = 0;
    },
  };
}
