import type { ClientMessage, RollOutcome, RoomState, ServerMessage } from '../shared/types';

export interface PartySessionCredentials {
  code: string;
  name: string;
  clientId: string;
  hostToken?: string;
}

export interface PartyClientHandlers {
  onState: (
    state: RoomState,
    you: { clientId: string; name: string; isHost: boolean },
  ) => void;
  onRollEvent: (roll: RollOutcome, state: RoomState) => void;
  onError: (message: string) => void;
  onPartyEnded: (message: string) => void;
  onStatusChange: (status: 'connecting' | 'connected' | 'reconnecting' | 'disconnected') => void;
}

const SESSION_KEY = 'rfa_active_party_v1';

export function savePartyCredentials(creds: PartySessionCredentials): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(creds));
  } catch {
    // ignore storage errors
  }
}

export function loadPartyCredentials(): PartySessionCredentials | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PartySessionCredentials>;
    if (typeof parsed.code === 'string' && typeof parsed.name === 'string' && typeof parsed.clientId === 'string') {
      return {
        code: parsed.code,
        name: parsed.name,
        clientId: parsed.clientId,
        hostToken: typeof parsed.hostToken === 'string' ? parsed.hostToken : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearPartyCredentials(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export class PartySocketClient {
  private ws: WebSocket | null = null;
  private creds: PartySessionCredentials;
  private handlers: PartyClientHandlers;
  private intentionallyClosed = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;

  constructor(creds: PartySessionCredentials, handlers: PartyClientHandlers) {
    this.creds = creds;
    this.handlers = handlers;
  }

  connect(): void {
    this.intentionallyClosed = false;
    this.openSocket();
  }

  private openSocket(): void {
    this.cleanupTimers();
    this.handlers.onStatusChange(this.reconnectAttempts === 0 ? 'connecting' : 'reconnecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const params = new URLSearchParams({
      name: this.creds.name,
      clientId: this.creds.clientId,
    });
    if (this.creds.hostToken) {
      params.set('hostToken', this.creds.hostToken);
    }

    const wsUrl = `${protocol}//${window.location.host}/ws/rooms/${encodeURIComponent(this.creds.code)}?${params.toString()}`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.addEventListener('open', () => {
      this.reconnectAttempts = 0;
      this.handlers.onStatusChange('connected');
      this.pingTimer = window.setInterval(() => {
        this.send({ type: 'ping' });
      }, 25_000);
    });

    ws.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data) as ServerMessage;
      } catch {
        return;
      }
      switch (msg.type) {
        case 'state':
          this.handlers.onState(msg.state, msg.you);
          break;
        case 'roll_event':
          this.handlers.onRollEvent(msg.roll, msg.state);
          break;
        case 'error':
          this.handlers.onError(msg.message);
          break;
        case 'party_ended':
          this.intentionallyClosed = true;
          this.disconnect();
          this.handlers.onPartyEnded(msg.message);
          break;
        case 'pong':
          break;
      }
    });

    ws.addEventListener('close', () => {
      this.cleanupTimers();
      if (this.intentionallyClosed) {
        this.handlers.onStatusChange('disconnected');
        return;
      }
      this.reconnectAttempts += 1;
      if (this.reconnectAttempts > 8) {
        this.handlers.onStatusChange('disconnected');
        this.handlers.onError('Lost connection to the party room.');
        return;
      }
      this.handlers.onStatusChange('reconnecting');
      const delay = Math.min(8000, 600 * Math.pow(1.6, this.reconnectAttempts - 1));
      this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
    });

    ws.addEventListener('error', () => {
      // close handler triggers reconnect
    });
  }

  send(msg: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  disconnect(): void {
    this.intentionallyClosed = true;
    this.cleanupTimers();
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client left');
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  private cleanupTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
