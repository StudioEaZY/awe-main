/**
 * Baremetal Cross-Window IPC Channel (Toolkit Core)
 * 
 * Provides deterministic, low-overhead communication between main workspace host windows
 * and independent detached popout windows using BroadcastChannel with LocalStorage event fallback.
 * Written with explicit lifecycle, zero React closure coupling, and deterministic teardown (Zig style).
 */

import { ZoneType } from './types';

export type CrossWindowEvent =
  | {
      type: 'RETURN_PANEL';
      panelId: string;
      panelType?: string;
      panelTitle?: string;
      targetZone?: ZoneType;
      width?: number;
      height?: number;
      state?: any;
    }
  | {
      type: 'CLOSE_POPOUT';
      panelId: string;
    }
  | {
      type: 'CROSS_DOCK_DRAG_START';
      panelId: string;
      panelType: string;
      panelTitle: string;
      screenX: number;
      screenY: number;
      state?: any;
    }
  | {
      type: 'CROSS_DOCK_DRAG_MOVE';
      panelId: string;
      screenX: number;
      screenY: number;
    }
  | {
      type: 'CROSS_DOCK_DRAG_END';
      panelId: string;
      screenX: number;
      screenY: number;
      drop: boolean;
    }
  | {
      type: 'CROSS_DOCK_TARGET_HIGHLIGHT';
      panelId: string;
      zone: ZoneType | null;
      inwardTargetId?: string;
      inwardPosition?: 'top' | 'bottom' | 'left' | 'right' | 'center' | null;
    }
  | {
      type: 'POPOUT_RESTORE_ACK';
      panelId: string;
      success: boolean;
    }
  | {
      type: 'PING';
      timestamp: number;
    };

export interface PopoutChannel {
  publish(event: CrossWindowEvent): void;
  subscribe(handler: (event: CrossWindowEvent) => void): () => void;
  destroy(): void;
  readonly isBroadcastChannelSupported: boolean;
}

interface WireEnvelope {
  seq: number;
  time: number;
  originId: string;
  event: CrossWindowEvent;
}

const DEFAULT_CHANNEL_NAME = 'awe_popout_cross_window_channel';

export function createPopoutChannel(channelName: string = DEFAULT_CHANNEL_NAME): PopoutChannel {
  const subscribers = new Set<(event: CrossWindowEvent) => void>();
  const originId = `win_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
  let seqCounter = 0;
  let lastHandledSeq = -1;
  let isDestroyed = false;

  let broadcastChannel: BroadcastChannel | null = null;
  const isBroadcastSupported = typeof window !== 'undefined' && typeof window.BroadcastChannel !== 'undefined';

  const dispatchToSubscribers = (event: CrossWindowEvent) => {
    if (isDestroyed) return;
    for (const sub of subscribers) {
      try {
        sub(event);
      } catch (err) {
        console.error('[PopoutChannel] Subscriber error:', err);
      }
    }
  };

  // 1. Initialize BroadcastChannel if available
  if (isBroadcastSupported) {
    try {
      broadcastChannel = new BroadcastChannel(channelName);
      broadcastChannel.onmessage = (ev: MessageEvent<WireEnvelope>) => {
        if (!ev.data || ev.data.originId === originId) return;
        dispatchToSubscribers(ev.data.event);
      };
    } catch {
      broadcastChannel = null;
    }
  }

  // 2. Storage event fallback for older runtimes / multi-tab synchronization
  const handleStorageEvent = (ev: StorageEvent) => {
    if (isDestroyed) return;
    if (ev.key !== `${channelName}_event` || !ev.newValue) return;

    try {
      const envelope: WireEnvelope = JSON.parse(ev.newValue);
      if (envelope.originId === originId) return;
      if (envelope.seq <= lastHandledSeq && Date.now() - envelope.time > 1000) return;
      lastHandledSeq = envelope.seq;
      dispatchToSubscribers(envelope.event);
    } catch {
      // Ignore malformed storage payloads
    }
  };

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('storage', handleStorageEvent);
  }

  return {
    isBroadcastChannelSupported: Boolean(broadcastChannel),

    publish(event: CrossWindowEvent): void {
      if (isDestroyed) return;
      seqCounter += 1;
      const envelope: WireEnvelope = {
        seq: seqCounter,
        time: Date.now(),
        originId,
        event,
      };

      let delivered = false;

      // 1. Publish via BroadcastChannel (zero-copy memory IPC across windows)
      if (broadcastChannel) {
        try {
          broadcastChannel.postMessage(envelope);
          delivered = true;
        } catch {
          // Fall back to storage if postMessage fails
        }
      }

      // 2. Publish via LocalStorage fallback ONLY when BroadcastChannel is unsupported or failed.
      // Eliminates synchronous disk I/O on continuous mouse drag events (e.g. CROSS_DOCK_DRAG_MOVE).
      if (!delivered && typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.setItem(`${channelName}_event`, JSON.stringify(envelope));
        } catch {
          // Ignore localStorage quota / private browsing errors
        }
      }
    },

    subscribe(handler: (event: CrossWindowEvent) => void): () => void {
      if (isDestroyed) return () => {};
      subscribers.add(handler);
      return () => {
        subscribers.delete(handler);
      };
    },

    destroy(): void {
      if (isDestroyed) return;
      isDestroyed = true;
      subscribers.clear();

      if (broadcastChannel) {
        try {
          broadcastChannel.close();
        } catch {}
        broadcastChannel = null;
      }

      if (typeof window !== 'undefined' && window.removeEventListener) {
        window.removeEventListener('storage', handleStorageEvent);
      }
    },
  };
}

/**
 * Global singleton popout channel for convenient zero-allocation access
 */
let globalChannelInstance: PopoutChannel | null = null;

export function getGlobalPopoutChannel(): PopoutChannel {
  if (!globalChannelInstance) {
    globalChannelInstance = createPopoutChannel();
  }
  return globalChannelInstance;
}
