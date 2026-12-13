import { HeaderVariant, PanelVariant, ZoneType } from './types';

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
      panel?: any;
      children?: any[];
    }
  | {
      type: 'TRANSFER_PANEL';
      panel: any;
      children?: any[];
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
      sourceWindowId?: string;
      panel?: any;
      children?: any[];
      state?: any;
    }
  | {
      type: 'CROSS_DOCK_DRAG_MOVE';
      panelId: string;
      screenX: number;
      screenY: number;
      sourceWindowId?: string;
      targetWindowId?: string;
      panel?: any;
      children?: any[];
    }
  | {
      type: 'CROSS_DOCK_DRAG_END';
      panelId: string;
      screenX: number;
      screenY: number;
      drop: boolean;
      sourceWindowId?: string;
      targetWindowId?: string;
    }
  | {
      type: 'CROSS_DOCK_COMMIT_ACK';
      panelId: string;
      sourceWindowId: string;
      targetWindowId: string;
      accepted: boolean;
    }
  | {
      type: 'CROSS_DOCK_TARGET_HIGHLIGHT';
      panelId: string;
      zone: ZoneType | null;
      targetWindowId?: string;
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

export interface PopoutParams {
  readonly isPopout: boolean;
  readonly panelId: string;
  readonly panelType: string;
  readonly title: string;
  readonly variant: PanelVariant;
  readonly headerVariant: HeaderVariant;
  readonly theme: 'light' | 'dark' | null;
}

export function isPopoutWindow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('popout') === 'true' && Boolean(params.get('panelType') || params.get('panelId'));
  } catch {
    return false;
  }
}

export function getPopoutParams(): PopoutParams {
  if (typeof window === 'undefined') {
    return {
      isPopout: false,
      panelId: 'popout-panel',
      panelType: 'standard',
      title: 'Popout Panel',
      variant: 'standard',
      headerVariant: 'default',
      theme: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawTheme = params.get('theme');
  return {
    isPopout: params.get('popout') === 'true',
    panelId: params.get('panelId') || `popout-${Date.now()}`,
    panelType: params.get('panelType') || 'standard',
    title: params.get('title') || 'AWE Panel',
    variant: (params.get('variant') as PanelVariant) || 'standard',
    headerVariant: (params.get('headerVariant') as HeaderVariant) || 'default',
    theme: rawTheme === 'light' || rawTheme === 'dark' ? rawTheme : null,
  };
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

      if (broadcastChannel) {
        try {
          broadcastChannel.postMessage(envelope);
          delivered = true;
        } catch {
          // Fall back to storage if postMessage fails
        }
      }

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

let globalChannelInstance: PopoutChannel | null = null;

export function getGlobalPopoutChannel(): PopoutChannel {
  if (!globalChannelInstance) {
    globalChannelInstance = createPopoutChannel();
  }
  return globalChannelInstance;
}
