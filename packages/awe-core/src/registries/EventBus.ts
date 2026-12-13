import { WorkspaceEvent, EventHandler } from '../types';

export class EventBus {
  private listeners: Record<string, EventHandler[]> = {};

  publish(event: WorkspaceEvent) {
    const handlers = this.listeners[event.type];
    if (handlers) {
      handlers.forEach((h) => h(event));
    }
  }

  subscribe(type: string, handler: EventHandler) {
    if (!this.listeners[type]) {
      this.listeners[type] = [];
    }
    this.listeners[type].push(handler);
    return () => this.unsubscribe(type, handler);
  }

  unsubscribe(type: string, handler: EventHandler) {
    if (!this.listeners[type]) return;
    this.listeners[type] = this.listeners[type].filter((h) => h !== handler);
  }
}

export const globalEventBus = new EventBus();
