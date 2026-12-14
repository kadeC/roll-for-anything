import { generateRoomCode, normalizeRoomCode } from '../shared/dice';
import type { CreateRoomRequest, CreateRoomResponse } from '../shared/types';
import { PartyRoom } from './party-room';

export { PartyRoom };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // Health check endpoint
    if (pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({ ok: true, service: 'roll-for-anything' });
    }

    // Create a new Jackbox-style party room
    if (pathname === '/api/rooms' && request.method === 'POST') {
      let body: CreateRoomRequest = {};
      try {
        const text = await request.text();
        if (text.length > 32_768) {
          return jsonResponse({ error: 'Request payload too large.' }, 413);
        }
        if (text.trim().length > 0) {
          body = JSON.parse(text) as CreateRoomRequest;
        }
      } catch {
        return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
      }

      // Find an unused 4-letter room code
      let code = '';
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = generateRoomCode();
        const stub = env.PARTY_ROOMS.getByName(candidate);
        const exists = await stub.roomExists();
        if (!exists) {
          code = candidate;
          break;
        }
      }

      if (!code) {
        return jsonResponse({ error: 'Could not allocate a room code. Please try again.' }, 503);
      }

      const stub = env.PARTY_ROOMS.getByName(code);
      const { hostToken, clientId, state } = await stub.initRoom(code, body);

      console.log(
        JSON.stringify({
          event: 'party_room_created',
          code,
          categoryCount: state.categories.length,
        }),
      );

      const response: CreateRoomResponse = { code, hostToken, clientId, state };
      return jsonResponse(response, 201);
    }

    // Lookup room summary by 4-letter code: GET /api/rooms/:code
    const roomLookupMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{1,8})$/);
    if (roomLookupMatch && request.method === 'GET') {
      const code = normalizeRoomCode(roomLookupMatch[1]);
      if (code.length !== 4) {
        return jsonResponse({ exists: false, code }, 404);
      }
      const stub = env.PARTY_ROOMS.getByName(code);
      const summary = await stub.getSummary(code);
      return jsonResponse(summary, summary.exists ? 200 : 404);
    }

    // Real-time WebSocket connection: GET /ws/rooms/:code
    const wsMatch = pathname.match(/^\/ws\/rooms\/([A-Za-z0-9]{1,8})$/);
    if (wsMatch) {
      const code = normalizeRoomCode(wsMatch[1]);
      if (code.length !== 4) {
        return jsonResponse({ error: 'Invalid room code.' }, 400);
      }
      const stub = env.PARTY_ROOMS.getByName(code);
      return stub.fetch(request);
    }

    // Serve static frontend assets (SPA fallback handled by Workers Assets)
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
