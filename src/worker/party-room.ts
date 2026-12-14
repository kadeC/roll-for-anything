import { DurableObject } from 'cloudflare:workers';
import { evaluateRoll, rollSecureInt, selectDieForCount } from '../shared/dice';
import type {
  CategoryStep,
  ClientMessage,
  CreateRoomRequest,
  ExtraFaceRule,
  OptionItem,
  Participant,
  RoomLookupResponse,
  RoomState,
  ServerMessage,
} from '../shared/types';

interface SocketAttachment {
  clientId: string;
  name: string;
  isHost: boolean;
}

const MAX_OPTIONS_PER_CATEGORY = 100;
const MAX_CATEGORIES = 12;
const MAX_OPTION_LENGTH = 120;
const MAX_TITLE_LENGTH = 80;
const MAX_NAME_LENGTH = 24;
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

async function timingSafeEquals(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(hashA, hashB);
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export class PartyRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_meta (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          state_json TEXT NOT NULL,
          host_token TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        )
      `);
    });
  }

  private loadRecord(): { state: RoomState; hostToken: string } | null {
    const rows = this.ctx.storage.sql
      .exec<{ state_json: string; host_token: string }>(
        'SELECT state_json, host_token FROM room_meta WHERE id = 1',
      )
      .toArray();
    if (rows.length === 0) return null;
    try {
      const state = JSON.parse(rows[0].state_json) as RoomState;
      return { state, hostToken: rows[0].host_token };
    } catch {
      return null;
    }
  }

  private saveRecord(state: RoomState, hostToken: string): void {
    const now = Date.now();
    state.updatedAt = now;
    this.ctx.storage.sql.exec(
      `INSERT INTO room_meta (id, state_json, host_token, updated_at)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         state_json = excluded.state_json,
         host_token = excluded.host_token,
         updated_at = excluded.updated_at`,
      JSON.stringify(state),
      hostToken,
      now,
    );
  }

  private scheduleCleanupAlarm(): void {
    this.ctx.waitUntil(this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS));
  }

  private collectParticipants(): Participant[] {
    const byId = new Map<string, Participant>();
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (!att) continue;
      byId.set(att.clientId, {
        clientId: att.clientId,
        name: att.name,
        isHost: att.isHost,
        connected: true,
      });
    }
    return Array.from(byId.values()).sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }

  private withLiveParticipants(state: RoomState): RoomState {
    return {
      ...state,
      participants: this.collectParticipants(),
    };
  }

  private sendTo(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket already closing/closed
    }
  }

  private broadcastState(state: RoomState, rollEvent?: RoomState['latestRoll']): void {
    const liveState = this.withLiveParticipants(state);
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (!att) continue;
      if (rollEvent) {
        this.sendTo(ws, { type: 'roll_event', roll: rollEvent, state: liveState });
      } else {
        this.sendTo(ws, {
          type: 'state',
          state: liveState,
          you: { clientId: att.clientId, name: att.name, isHost: att.isHost },
        });
      }
    }
  }

  // --- RPC Methods ---

  async roomExists(): Promise<boolean> {
    return this.loadRecord() !== null;
  }

  async getSummary(code: string): Promise<RoomLookupResponse> {
    const rec = this.loadRecord();
    if (!rec) {
      return { exists: false, code };
    }
    return {
      exists: true,
      code: rec.state.code,
      title: rec.state.title,
      participantCount: this.collectParticipants().length,
      submissionsOpen: rec.state.submissionsOpen,
    };
  }

  async initRoom(
    code: string,
    payload: CreateRoomRequest,
  ): Promise<{ hostToken: string; clientId: string; state: RoomState }> {
    const hostToken = crypto.randomUUID();
    const clientId = crypto.randomUUID();
    const hostName = sanitizeText(payload.hostName, MAX_NAME_LENGTH) || 'Host';
    const title = sanitizeText(payload.title, MAX_TITLE_LENGTH) || 'Where to Go to Dinner';
    const now = Date.now();

    const rawCategories =
      Array.isArray(payload.categories) && payload.categories.length > 0
        ? payload.categories.slice(0, MAX_CATEGORIES)
        : [{ name: 'Options', options: [] }];

    const categories: CategoryStep[] = rawCategories.map((cat, idx) => {
      const catName = sanitizeText(cat.name, MAX_TITLE_LENGTH) || `Round ${idx + 1}`;
      const options: OptionItem[] = Array.isArray(cat.options)
        ? cat.options
            .map((opt) => sanitizeText(opt, MAX_OPTION_LENGTH))
            .filter(Boolean)
            .slice(0, MAX_OPTIONS_PER_CATEGORY)
            .map((text) => ({
              id: crypto.randomUUID(),
              text,
              addedBy: hostName,
              addedByClientId: clientId,
              createdAt: now,
            }))
        : [];
      return {
        id: crypto.randomUUID(),
        name: catName,
        options,
        result: null,
      };
    });

    const state: RoomState = {
      code,
      title,
      categories,
      activeCategoryId: categories[0].id,
      rollMode: payload.rollMode === 'physical' ? 'physical' : 'virtual',
      extraFaceRule: payload.extraFaceRule === 'wild' ? 'wild' : 'reroll',
      submissionsOpen: true,
      participants: [{ clientId, name: hostName, isHost: true, connected: true }],
      latestRoll: null,
      createdAt: now,
      updatedAt: now,
    };

    this.saveRecord(state, hostToken);
    this.scheduleCleanupAlarm();
    return { hostToken, clientId, state };
  }

  // --- WebSocket Upgrade Handler ---

  async fetch(request: Request): Promise<Response> {
    const upgradeHeader = request.headers.get('Upgrade');
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const rec = this.loadRecord();
    if (!rec) {
      return Response.json({ error: 'Party room not found or expired' }, { status: 404 });
    }

    const url = new URL(request.url);
    const requestedName = sanitizeText(url.searchParams.get('name'), MAX_NAME_LENGTH);
    const providedToken = url.searchParams.get('hostToken') ?? '';
    const providedClientId = sanitizeText(url.searchParams.get('clientId'), 64);

    const isHost =
      providedToken.length > 0 && (await timingSafeEquals(providedToken, rec.hostToken));

    const name = requestedName || (isHost ? 'Host' : `Player ${rollSecureInt(10, 99)}`);
    const clientId = providedClientId || crypto.randomUUID();

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    const attachment: SocketAttachment = { clientId, name, isHost };
    server.serializeAttachment(attachment);

    // Notify everyone (including the newly connected socket) with live participant roster
    this.broadcastState(rec.state);
    this.scheduleCleanupAlarm();

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, rawMessage: string | ArrayBuffer): Promise<void> {
    const att = ws.deserializeAttachment() as SocketAttachment | null;
    if (!att) {
      ws.close(1008, 'Missing session attachment');
      return;
    }

    if (typeof rawMessage !== 'string') {
      this.sendTo(ws, { type: 'error', message: 'Text JSON messages only.' });
      return;
    }

    let msg: ClientMessage;
    try {
      msg = JSON.parse(rawMessage) as ClientMessage;
    } catch {
      this.sendTo(ws, { type: 'error', message: 'Invalid JSON payload.' });
      return;
    }

    if (msg.type === 'ping') {
      this.sendTo(ws, { type: 'pong' });
      return;
    }

    const rec = this.loadRecord();
    if (!rec) {
      this.sendTo(ws, { type: 'party_ended', message: 'This party session has ended.' });
      ws.close(1000, 'Room expired');
      return;
    }

    const { state, hostToken } = rec;

    const requireHost = (): boolean => {
      if (!att.isHost) {
        this.sendTo(ws, { type: 'error', message: 'Only the party host can do that.' });
        return false;
      }
      return true;
    };

    switch (msg.type) {
      case 'add_option': {
        if (!att.isHost && !state.submissionsOpen) {
          this.sendTo(ws, {
            type: 'error',
            message: 'Submissions are currently locked by the host.',
          });
          return;
        }
        const category = state.categories.find((c) => c.id === msg.categoryId);
        if (!category) {
          this.sendTo(ws, { type: 'error', message: 'Category not found.' });
          return;
        }
        const text = sanitizeText(msg.text, MAX_OPTION_LENGTH);
        if (!text) {
          this.sendTo(ws, { type: 'error', message: 'Option text cannot be empty.' });
          return;
        }
        if (category.options.length >= MAX_OPTIONS_PER_CATEGORY) {
          this.sendTo(ws, {
            type: 'error',
            message: `Maximum of ${MAX_OPTIONS_PER_CATEGORY} options per category reached.`,
          });
          return;
        }
        category.options.push({
          id: crypto.randomUUID(),
          text,
          addedBy: att.name,
          addedByClientId: att.clientId,
          createdAt: Date.now(),
        });
        this.saveRecord(state, hostToken);
        this.scheduleCleanupAlarm();
        this.broadcastState(state);
        return;
      }

      case 'delete_option': {
        const category = state.categories.find((c) => c.id === msg.categoryId);
        if (!category) return;
        const idx = category.options.findIndex((o) => o.id === msg.optionId);
        if (idx === -1) return;
        const target = category.options[idx];
        const canDelete =
          att.isHost || (state.submissionsOpen && target.addedByClientId === att.clientId);
        if (!canDelete) {
          this.sendTo(ws, {
            type: 'error',
            message: 'You can only remove your own options while submissions are open.',
          });
          return;
        }
        category.options.splice(idx, 1);
        if (category.result?.winningOptionId === target.id) {
          category.result = null;
        }
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'update_title': {
        if (!requireHost()) return;
        const title = sanitizeText(msg.title, MAX_TITLE_LENGTH);
        if (!title) return;
        state.title = title;
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'set_submissions_open': {
        if (!requireHost()) return;
        state.submissionsOpen = Boolean(msg.open);
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'set_roll_mode': {
        if (!requireHost()) return;
        state.rollMode = msg.mode === 'physical' ? 'physical' : 'virtual';
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'set_extra_face_rule': {
        if (!requireHost()) return;
        const rule: ExtraFaceRule = msg.rule === 'wild' ? 'wild' : 'reroll';
        state.extraFaceRule = rule;
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'add_category': {
        if (!requireHost()) return;
        if (state.categories.length >= MAX_CATEGORIES) {
          this.sendTo(ws, {
            type: 'error',
            message: `Maximum of ${MAX_CATEGORIES} categories per session.`,
          });
          return;
        }
        const name =
          sanitizeText(msg.name, MAX_TITLE_LENGTH) || `Step ${state.categories.length + 1}`;
        const newCat: CategoryStep = {
          id: crypto.randomUUID(),
          name,
          options: [],
          result: null,
        };
        state.categories.push(newCat);
        state.activeCategoryId = newCat.id;
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'rename_category': {
        if (!requireHost()) return;
        const category = state.categories.find((c) => c.id === msg.categoryId);
        const name = sanitizeText(msg.name, MAX_TITLE_LENGTH);
        if (!category || !name) return;
        category.name = name;
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'remove_category': {
        if (!requireHost()) return;
        if (state.categories.length <= 1) {
          this.sendTo(ws, { type: 'error', message: 'Keep at least one category.' });
          return;
        }
        const idx = state.categories.findIndex((c) => c.id === msg.categoryId);
        if (idx === -1) return;
        state.categories.splice(idx, 1);
        if (state.activeCategoryId === msg.categoryId) {
          state.activeCategoryId = state.categories[Math.max(0, idx - 1)].id;
        }
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'select_category': {
        if (!requireHost()) return;
        if (!state.categories.some((c) => c.id === msg.categoryId)) return;
        state.activeCategoryId = msg.categoryId;
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'roll_virtual': {
        if (!requireHost()) return;
        const category = state.categories.find((c) => c.id === msg.categoryId);
        if (!category) return;
        if (category.options.length < 2) {
          this.sendTo(ws, {
            type: 'error',
            message: 'Add at least 2 options before rolling the die.',
          });
          return;
        }
        const die = selectDieForCount(category.options.length);
        const rolledNumber = rollSecureInt(1, die.sides);
        const outcome = evaluateRoll(
          category,
          rolledNumber,
          'virtual',
          state.extraFaceRule,
          att.name,
        );
        category.result = outcome;
        state.latestRoll = outcome;
        state.activeCategoryId = category.id;
        this.saveRecord(state, hostToken);
        this.scheduleCleanupAlarm();
        this.broadcastState(state, outcome);
        return;
      }

      case 'submit_physical_roll': {
        if (!requireHost()) return;
        const category = state.categories.find((c) => c.id === msg.categoryId);
        if (!category) return;
        if (category.options.length < 2) {
          this.sendTo(ws, {
            type: 'error',
            message: 'Add at least 2 options before recording a roll.',
          });
          return;
        }
        const die = selectDieForCount(category.options.length);
        const num = Number(msg.rolledNumber);
        if (!Number.isInteger(num) || num < 1 || num > die.sides) {
          this.sendTo(ws, {
            type: 'error',
            message: `Enter a whole number between 1 and ${die.sides} for your ${die.name}.`,
          });
          return;
        }
        const outcome = evaluateRoll(category, num, 'physical', state.extraFaceRule, att.name);
        category.result = outcome;
        state.latestRoll = outcome;
        state.activeCategoryId = category.id;
        this.saveRecord(state, hostToken);
        this.scheduleCleanupAlarm();
        this.broadcastState(state, outcome);
        return;
      }

      case 'clear_category_roll': {
        if (!requireHost()) return;
        const category = state.categories.find((c) => c.id === msg.categoryId);
        if (!category) return;
        category.result = null;
        if (state.latestRoll?.categoryId === category.id) {
          state.latestRoll = null;
        }
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'reset_all_rolls': {
        if (!requireHost()) return;
        for (const cat of state.categories) {
          cat.result = null;
        }
        state.latestRoll = null;
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'load_template': {
        if (!requireHost()) return;
        const title = sanitizeText(msg.title, MAX_TITLE_LENGTH) || 'Roll For Anything';
        const now = Date.now();
        const rawCats = Array.isArray(msg.categories) ? msg.categories.slice(0, MAX_CATEGORIES) : [];
        if (rawCats.length === 0) return;

        const categories: CategoryStep[] = rawCats.map((cat, idx) => ({
          id: crypto.randomUUID(),
          name: sanitizeText(cat.name, MAX_TITLE_LENGTH) || `Round ${idx + 1}`,
          options: (Array.isArray(cat.options) ? cat.options : [])
            .map((text) => sanitizeText(text, MAX_OPTION_LENGTH))
            .filter(Boolean)
            .slice(0, MAX_OPTIONS_PER_CATEGORY)
            .map((text) => ({
              id: crypto.randomUUID(),
              text,
              addedBy: att.name,
              addedByClientId: att.clientId,
              createdAt: now,
            })),
          result: null,
        }));

        state.title = title;
        state.categories = categories;
        state.activeCategoryId = categories[0].id;
        state.latestRoll = null;
        this.saveRecord(state, hostToken);
        this.broadcastState(state);
        return;
      }

      case 'end_party': {
        if (!requireHost()) return;
        for (const socket of this.ctx.getWebSockets()) {
          this.sendTo(socket, {
            type: 'party_ended',
            message: 'The host ended this party session.',
          });
          try {
            socket.close(1000, 'Party ended by host');
          } catch {
            // ignore
          }
        }
        this.ctx.storage.sql.exec('DELETE FROM room_meta');
        await this.ctx.storage.deleteAlarm();
        return;
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try {
      ws.close(1000, 'Closed');
    } catch {
      // already closed
    }
    const rec = this.loadRecord();
    if (rec) {
      this.broadcastState(rec.state);
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011, 'Socket error');
    } catch {
      // ignore
    }
    const rec = this.loadRecord();
    if (rec) {
      this.broadcastState(rec.state);
    }
  }

  async alarm(): Promise<void> {
    const sockets = this.ctx.getWebSockets();
    if (sockets.length > 0) {
      // Still active sockets; postpone expiration
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
      return;
    }
    this.ctx.storage.sql.exec('DELETE FROM room_meta');
  }
}
