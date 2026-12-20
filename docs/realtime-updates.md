# Realtime Updates: WebSocket Push vs Polling Fallback

Starbound Realms uses push notifications as an enhancement to REST reads, not
as a replacement for them. This document describes how the WebSocket push path
is designed, what the frontend currently polls, and what happens when a client
misses a push.

## WebSocket push path

The push server lives in `backend/src/ws/wsServer.ts`:

- `WsServer` wraps a `WebSocketServerLike` instance and exposes
  `broadcast(event)` as the `EventBroadcaster` callback used by the indexer.
- After the indexer successfully persists a recognized contract event,
  `processEvent` in `backend/src/indexer/processor.ts` calls the optional
  `broadcast` callback with that `ContractEvent`. Unknown events return before
  broadcasting, and failed persistence never broadcasts.
- `buildWsMessage` serialises each event as JSON with the shape
  `{ type, topic, ledgerSequence, payload }`. `type` mirrors `topic[0]`, or
  `"unknown"` when the topic is empty.
- `broadcast` sends the message only to clients whose `readyState` is `OPEN`.
  It is a single broadcast channel: clients receive every persisted event and
  filter client-side if they only care about some topics.
- There is no server-side backfill, per-client cursor, or message replay.

`startIndexer` accepts an optional `broadcast` callback and forwards it through
each poll cycle to `processEvent`. `WsServer` also runs a heartbeat on a
30-second interval (`DEFAULT_HEARTBEAT_INTERVAL_MS = 30_000`): each sweep pings
open clients and marks them as awaiting a pong; clients that have not answered
the previous ping are terminated on the next sweep, so dead connections do not
accumulate. `WsServer.close()` clears the heartbeat timer and closes the
underlying server.

## Current wiring status

As of this writing, the push server is implemented and unit-tested but is not
mounted by the default API process:

- `backend/src/index.ts` creates the Express app and calls `startIndexer`
  without passing a `broadcast` callback.
- No `ws` package is installed in `backend/package.json`; `WsServer` is written
  against the minimal `WebSocketLike` / `WebSocketServerLike` interfaces so a
  concrete server can be attached later.
- The frontend has no WebSocket client yet.

Until that wiring is added, clients receive updates through normal REST reads
and the polling hook described below.

## Polling and fallback behavior

Polling is the baseline path and remains the safety net when WebSocket push is
unavailable or a message is missed.

- `frontend/src/hooks/useNotifications.ts` polls
  `GET /player/:address/notifications` every
  `NOTIFICATIONS_POLL_INTERVAL_MS = 15_000` ms while a wallet address is set.
  It also fetches immediately on mount, skips the request when the address is
  `null`, clears its interval on unmount, and exposes `refetch()` for an
  immediate refresh. `BackendNotificationsBridge` in
  `frontend/src/components/Notifications.tsx` consumes this hook to turn new
  unread notifications into toasts.
- Other frontend data hooks (for example `useGalaxyData`, `useRecentBattles`,
  `useFleetData`, `usePlayerProfile`, and `useBattleHistory`) fetch on mount
  and expose a `refetch()` that callers invoke after local writes or explicit
  refreshes. They do not run a background polling timer.
- The intended WebSocket behavior is documented in `WsServer`: a push message
  is a hint to immediately refetch the relevant REST data. Because there is no
  message replay, a client that reconnects, closes the tab, or misses a push
  recovers on the next notifications poll (for notifications) or the next
  explicit REST fetch/remount (for other views).

## When each path is used

- **WebSocket push:** used for low-latency event notifications when a client
  is connected and the indexer persists a recognized contract event. It only
  augments refreshes; it is not a source of truth and does not replay missed
  events.
- **Polling:** used for notifications while the hook is mounted with a connected
  address, every 15 seconds as a fallback for missed or unavailable pushes.
- **On-demand REST fetch/refetch:** used for initial page loads and after a
  player action (claim, build, move, battle, trade) or remount. This path works
  regardless of WebSocket availability.

There is no automatic WebSocket-to-polling switch implemented in the frontend
yet. If WebSocket client code is added later, keep the existing polling loop
as the fallback and trigger `refetch()` on push messages rather than relying on
push alone.
