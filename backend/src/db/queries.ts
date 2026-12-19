import { Pool } from 'pg';

// ── Star Systems ──────────────────────────────────────────────────────────────

export async function fetchAllStarSystems(db: Pool, limit?: number, offset = 0) {
  const pagination = limit == null ? '' : ' LIMIT $1 OFFSET $2';
  const result = await db.query(
    `SELECT * FROM star_systems ORDER BY system_id ASC${pagination}`,
    limit == null ? [] : [limit, offset]
  );
  return result.rows;
}

export async function fetchStarSystemById(db: Pool, systemId: number) {
  const result = await db.query(
    'SELECT * FROM star_systems WHERE system_id = $1',
    [systemId]
  );
  return result.rows[0] ?? null;
}

export async function upsertStarSystem(
  db: Pool,
  systemId: number,
  owner: string | null,
  lastClaimed: number
) {
  await db.query(
    `UPDATE star_systems
     SET owner = $2, last_claimed = $3, updated_at = NOW()
     WHERE system_id = $1`,
    [systemId, owner, lastClaimed]
  );
}

// ── Players ───────────────────────────────────────────────────────────────────

/** Stores a system's upgrade level from the galaxy-map `upgraded` event (#296). */
export async function setStarSystemUpgradeLevel(db: Pool, systemId: number, level: number) {
  await db.query(
    `UPDATE star_systems
     SET upgrade_level = $2, updated_at = NOW()
     WHERE system_id = $1`,
    [systemId, level]
  );
}

export async function fetchPlayerByAddress(db: Pool, address: string) {
  const result = await db.query(
    'SELECT * FROM players WHERE address = $1',
    [address]
  );
  return result.rows[0] ?? null;
}

export async function fetchLeaderboard(db: Pool, limit = 20) {
  const result = await db.query(
    'SELECT * FROM players WHERE systems_owned > 0 ORDER BY systems_owned DESC LIMIT $1',
    [limit]
  );
  return result.rows;
}

/**
 * Returns the players with the most recent activity (claims, transfers),
 * newest first. Backs the frontend's "recently active players" widget (#311).
 */
export async function fetchRecentlyActivePlayers(db: Pool, limit = 10) {
  const result = await db.query(
    'SELECT * FROM players ORDER BY last_active DESC LIMIT $1',
    [limit]
  );
  return result.rows;
}

export async function incrementPlayerSystemsOwned(db: Pool, address: string) {
  await db.query(
    `INSERT INTO players (address, systems_owned)
     VALUES ($1, 1)
     ON CONFLICT (address)
     DO UPDATE SET systems_owned = players.systems_owned + 1, last_active = NOW()`,
    [address]
  );
}

export async function decrementPlayerSystemsOwned(db: Pool, address: string) {
  await db.query(
    `UPDATE players
     SET systems_owned = GREATEST(systems_owned - 1, 0), last_active = NOW()
     WHERE address = $1`,
    [address]
  );
}

// ── Battles ───────────────────────────────────────────────────────────────────

export async function fetchRecentBattles(db: Pool, limit = 20, offset = 0) {
  const result = await db.query(
    'SELECT * FROM battles ORDER BY created_at DESC LIMIT $1 OFFSET $2',
    [limit, offset]
  );
  return result.rows;
}

export async function fetchBattleById(db: Pool, battleId: number) {
  const result = await db.query(
    'SELECT * FROM battles WHERE battle_id = $1',
    [battleId]
  );
  return result.rows[0] ?? null;
}

export async function fetchBattlesByPlayer(db: Pool, address: string) {
  const result = await db.query(
    `SELECT * FROM battles
     WHERE attacker = $1 OR defender = $1
     ORDER BY created_at DESC`,
    [address]
  );
  return result.rows;
}

// ── Resource Events ───────────────────────────────────────────────────────────

export async function saveResourceEvent(
  db: Pool,
  player: string,
  resourceType: string,
  eventType: 'mint' | 'burn' | 'mine',
  amount: bigint,
  ledgerSequence: number
) {
  await db.query(
    `INSERT INTO resource_events
       (player, resource_type, event_type, amount, ledger_sequence)
     VALUES ($1, $2, $3, $4, $5)`,
    [player, resourceType, eventType, amount.toString(), ledgerSequence]
  );
}

// ── Fleet Snapshots ───────────────────────────────────────────────────────────

export async function fetchFleetSnapshot(db: Pool, address: string) {
  const result = await db.query(
    'SELECT * FROM fleet_snapshots WHERE address = $1',
    [address]
  );
  return result.rows[0] ?? null;
}

export async function upsertFleetSnapshot(
  db: Pool,
  address: string,
  unitType: string,
  count: number
) {
  const col = unitTypeToColumn(unitType);
  await db.query(
    `INSERT INTO fleet_snapshots (address, ${col})
     VALUES ($1, $2)
     ON CONFLICT (address)
     DO UPDATE SET ${col} = fleet_snapshots.${col} + $2, updated_at = NOW()`,
    [address, count]
  );
}

export async function applyFleetLosses(
  db: Pool,
  address: string,
  scouts: number,
  fighters: number,
  cruisers: number,
  dreadnoughts: number
) {
  await db.query(
    `UPDATE fleet_snapshots
     SET
       scouts       = GREATEST(scouts       - $2, 0),
       fighters     = GREATEST(fighters     - $3, 0),
       cruisers     = GREATEST(cruisers     - $4, 0),
       dreadnoughts = GREATEST(dreadnoughts - $5, 0),
       updated_at   = NOW()
     WHERE address = $1`,
    [address, scouts, fighters, cruisers, dreadnoughts]
  );
}

function unitTypeToColumn(unitType: string): string {
  switch (unitType) {
    case 'Scout':       return 'scouts';
    case 'Fighter':     return 'fighters';
    case 'Cruiser':     return 'cruisers';
    case 'Dreadnought': return 'dreadnoughts';
    default:
      throw new Error(`Unknown unit type: ${unitType}`);
  }
}

// ── Indexer State ─────────────────────────────────────────────────────────────

export async function fetchIndexerCursor(db: Pool): Promise<number> {
  const result = await db.query(
    'SELECT last_ledger FROM indexer_state WHERE id = 1'
  );
  return result.rows[0] ? Number(result.rows[0].last_ledger) : 0;
}

export async function saveIndexerCursor(db: Pool, ledger: number) {
  await db.query(
    `INSERT INTO indexer_state (id, last_ledger, updated_at)
     VALUES (1, $1, NOW())
     ON CONFLICT (id)
     DO UPDATE SET last_ledger = EXCLUDED.last_ledger, updated_at = NOW()`,
    [ledger]
  );
}

export async function saveBattle(
  db: Pool,
  battleId: number,
  attacker: string,
  defender: string,
  systemId: number,
  winner: string,
  rounds: number,
  ledgerSequence: number
) {
  await db.query(
    `INSERT INTO battles
       (battle_id, attacker, defender, system_id, winner, rounds, ledger_sequence)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (battle_id) DO NOTHING`,
    [battleId, attacker, defender, systemId, winner, rounds, ledgerSequence]
  );
}

// ── Battle Rounds (replay) ────────────────────────────────────────────────────

export interface FleetSnapshot {
  scouts: number;
  fighters: number;
  cruisers: number;
  dreadnoughts: number;
}

export async function saveBattleRound(
  db: Pool,
  battleId: number,
  roundNumber: number,
  attacker: FleetSnapshot,
  defender: FleetSnapshot
) {
  await db.query(
    `INSERT INTO battle_rounds
       (battle_id, round_number,
        attacker_scouts, attacker_fighters, attacker_cruisers, attacker_dreadnoughts,
        defender_scouts, defender_fighters, defender_cruisers, defender_dreadnoughts)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (battle_id, round_number) DO NOTHING`,
    [
      battleId, roundNumber,
      attacker.scouts, attacker.fighters, attacker.cruisers, attacker.dreadnoughts,
      defender.scouts, defender.fighters, defender.cruisers, defender.dreadnoughts,
    ]
  );
}

export async function fetchBattleReplay(db: Pool, battleId: number) {
  const battle = await db.query(
    'SELECT * FROM battles WHERE battle_id = $1',
    [battleId]
  );
  if (!battle.rows[0]) return null;

  const rounds = await db.query(
    `SELECT
       round_number,
       attacker_scouts, attacker_fighters, attacker_cruisers, attacker_dreadnoughts,
       defender_scouts, defender_fighters, defender_cruisers, defender_dreadnoughts
     FROM battle_rounds
     WHERE battle_id = $1
     ORDER BY round_number ASC`,
    [battleId]
  );

  return { battle: battle.rows[0], rounds: rounds.rows };
}

// ── Trade Offers (#204) ───────────────────────────────────────────────────────

export async function fetchOpenTradeOffers(db: Pool, limit = 20, offset = 0) {
  const result = await db.query(
    `SELECT * FROM trade_offers WHERE status = 'open' ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return result.rows;
}

export async function fetchTradeOfferById(db: Pool, offerId: number) {
  const result = await db.query('SELECT * FROM trade_offers WHERE offer_id = $1', [offerId]);
  return result.rows[0] ?? null;
}

export async function insertTradeOffer(
  db: Pool,
  maker: string,
  offerResource: string,
  offerAmount: bigint,
  wantResource: string,
  wantAmount: bigint,
  ledgerSequence?: number
) {
  const result = await db.query(
    `INSERT INTO trade_offers
       (maker, offer_resource, offer_amount, want_resource, want_amount, ledger_sequence)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [maker, offerResource, offerAmount.toString(), wantResource, wantAmount.toString(), ledgerSequence ?? null]
  );
  return result.rows[0];
}

export async function acceptTradeOffer(db: Pool, offerId: number, taker: string) {
  const result = await db.query(
    `UPDATE trade_offers
     SET status = 'accepted', taker = $2, updated_at = NOW()
     WHERE offer_id = $1 AND status = 'open'
     RETURNING *`,
    [offerId, taker]
  );
  return result.rows[0] ?? null;
}

export async function saveTradeOffer(db: Pool, offerId: string, offer: any, ledgerSequence: number) {
  const result = await db.query(
    `INSERT INTO trade_offers (offer_id, offer, ledger_sequence, status)
     VALUES ($1, $2, $3, 'open')
     ON CONFLICT (offer_id) DO UPDATE SET offer = $2, ledger_sequence = $3, updated_at = NOW()
     RETURNING *`,
    [offerId, typeof offer === 'string' ? offer : JSON.stringify(offer), ledgerSequence]
  );
  return result.rows[0];
}

export async function updateTradeOfferStatus(db: Pool, offerId: string, status: string) {
  const result = await db.query(
    `UPDATE trade_offers SET status = $2, updated_at = NOW() WHERE offer_id = $1 RETURNING *`,
    [offerId, status]
  );
  return result.rows[0] ?? null;
}

/**
 * Closes trade offers that are still 'open' but were created more than
 * `maxAgeDays` days ago (#415). There's no on-chain/off-chain expiry field on
 * a trade offer, so "expired" here means "stale": nobody accepted or
 * cancelled it within the age threshold. Offers are cancelled rather than
 * deleted so the history remains available for auditing/leaderboard-style
 * queries. Returns the offer_ids that were closed.
 */
export async function pruneStaleTradeOffers(db: Pool, maxAgeDays: number): Promise<string[]> {
  const result = await db.query(
    `UPDATE trade_offers
     SET status = 'cancelled', updated_at = NOW()
     WHERE status = 'open' AND created_at < NOW() - ($1 || ' days')::INTERVAL
     RETURNING offer_id`,
    [maxAgeDays]
  );
  return result.rows.map((row) => row.offer_id);
}

// ── Galaxy Events (#207) ──────────────────────────────────────────────────────

export async function saveGalaxyEvent(
  db: Pool,
  eventType: string,
  systemId: number,
  magnitude: number,
  ledgerSequence: number,
  affectedPlayer?: string
) {
  const result = await db.query(
    `INSERT INTO galaxy_events
       (event_type, system_id, magnitude, ledger_sequence, affected_player)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [eventType, systemId, magnitude, ledgerSequence, affectedPlayer ?? null]
  );
  return result.rows[0];
}

export async function fetchRecentGalaxyEvents(db: Pool, limit = 20, offset = 0) {
  const result = await db.query(
    `SELECT * FROM galaxy_events ORDER BY ledger_sequence DESC, id DESC LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return result.rows;
}

// ── Alliances (#82) ───────────────────────────────────────────────────────────

export async function createAlliance(
  db: Pool,
  allianceId: number,
  name: string,
  leader: string,
  ledgerSequence: number
) {
  await db.query(
    `INSERT INTO alliances (alliance_id, name, leader, member_count, ledger_sequence)
     VALUES ($1, $2, $3, 1, $4)
     ON CONFLICT (alliance_id) DO NOTHING`,
    [allianceId, name, leader, ledgerSequence]
  );
  await addAllianceMember(db, allianceId, leader, 'leader');
}

export async function addAllianceMember(
  db: Pool,
  allianceId: number,
  player: string,
  role: 'leader' | 'member' = 'member'
) {
  await db.query(
    `INSERT INTO alliance_members (alliance_id, player, role)
     VALUES ($1, $2, $3)
     ON CONFLICT (player) DO UPDATE
       SET alliance_id = EXCLUDED.alliance_id,
           role = EXCLUDED.role,
           joined_at = NOW()`,
    [allianceId, player, role]
  );
  await db.query(
    `UPDATE alliances
     SET member_count = (
       SELECT COUNT(*) FROM alliance_members WHERE alliance_id = $1
     ), updated_at = NOW()
     WHERE alliance_id = $1`,
    [allianceId]
  );
}

export async function removeAllianceMember(db: Pool, player: string) {
  const existing = await db.query(
    `SELECT alliance_id FROM alliance_members WHERE player = $1`,
    [player]
  );
  const allianceId = existing.rows[0]?.alliance_id;
  if (allianceId === undefined) return;

  await db.query(`DELETE FROM alliance_members WHERE player = $1`, [player]);
  await db.query(
    `UPDATE alliances
     SET member_count = (
       SELECT COUNT(*) FROM alliance_members WHERE alliance_id = $1
     ), updated_at = NOW()
     WHERE alliance_id = $1`,
    [allianceId]
  );
}

/** The alliance a player currently belongs to, with its member list, or null. */
export async function fetchAllianceByPlayer(db: Pool, address: string) {
  const membership = await db.query(
    `SELECT alliance_id FROM alliance_members WHERE player = $1`,
    [address]
  );
  const allianceId = membership.rows[0]?.alliance_id;
  if (allianceId === undefined) return null;

  const alliance = await db.query(
    `SELECT * FROM alliances WHERE alliance_id = $1`,
    [allianceId]
  );
  if (!alliance.rows[0]) return null;

  const members = await db.query(
    `SELECT player, role, joined_at
     FROM alliance_members
     WHERE alliance_id = $1
     ORDER BY role = 'leader' DESC, joined_at ASC`,
    [allianceId]
  );

  return { ...alliance.rows[0], members: members.rows };
}

export async function fetchAllianceById(db: Pool, allianceId: number) {
  const alliance = await db.query(
    `SELECT * FROM alliances WHERE alliance_id = $1`,
    [allianceId]
  );
  if (!alliance.rows[0]) return null;

  const members = await db.query(
    `SELECT player, role, joined_at
     FROM alliance_members
     WHERE alliance_id = $1
     ORDER BY role = 'leader' DESC, joined_at ASC`,
    [allianceId]
  );

  return { ...alliance.rows[0], members: members.rows };
}

// ── Notifications (#217) ──────────────────────────────────────────────────────

export type NotificationType =
  | 'battle_won'
  | 'battle_lost'
  | 'system_lost'
  | 'alliance_joined'
  | 'alliance_left';

export async function createNotification(
  db: Pool,
  player: string,
  type: NotificationType,
  message: string,
  payload: Record<string, unknown> | null = null
) {
  await db.query(
    `INSERT INTO notifications (player, type, message, payload)
     VALUES ($1, $2, $3, $4)`,
    [player, type, message, payload ? JSON.stringify(payload) : null]
  );
}

export async function fetchNotificationsByPlayer(db: Pool, address: string, limit = 50) {
  const result = await db.query(
    `SELECT id, player, type, message, payload, read, created_at
     FROM notifications
     WHERE player = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [address, limit]
  );
  return result.rows;
}

// ── Alliance Leaderboard ──────────────────────────────────────────────────────

export async function fetchAllianceLeaderboard(db: Pool, limit = 20) {
  const result = await db.query(
    `SELECT
       a.alliance_id,
       a.name,
       a.leader,
       COALESCE(SUM(p.systems_owned), 0) AS total_systems_owned,
       COUNT(DISTINCT am.player) AS member_count
     FROM alliances a
     JOIN alliance_members am ON a.alliance_id = am.alliance_id
     LEFT JOIN players p ON am.player = p.address
     GROUP BY a.alliance_id, a.name, a.leader
     ORDER BY total_systems_owned DESC
     LIMIT $1`,
    [limit]
  );
  return result.rows;
}

// ── Stats ─────────────────────────────────────────────────────────────────────

export async function fetchGalaxyStats(db: Pool) {
  const result = await db.query(
    `SELECT
       (SELECT COUNT(*)::int FROM star_systems WHERE owner IS NOT NULL) AS "systemsClaimed",
       (SELECT COUNT(*)::int FROM battle_history) AS "battlesFought",
       (SELECT COUNT(*)::int FROM players) AS "players"`
  );
  return result.rows[0] ?? { systemsClaimed: 0, battlesFought: 0, players: 0 };
}

export async function fetchTradeStats(db: Pool) {
  const [totalsResult, byResourceResult] = await Promise.all([
    db.query(
      `SELECT
         COUNT(*)::int AS "offersCreated",
         COUNT(*) FILTER (WHERE status = 'accepted')::int AS "offersAccepted",
         COUNT(*) FILTER (WHERE status = 'open')::int AS "offersOpen"
       FROM trade_offers`
    ),
    db.query(
      `SELECT
         offer_resource AS resource,
         COUNT(*)::int AS "offersCreated",
         COUNT(*) FILTER (WHERE status = 'accepted')::int AS "offersAccepted",
         COALESCE(SUM(offer_amount), 0)::text AS "totalVolume",
         COALESCE(SUM(offer_amount) FILTER (WHERE status = 'accepted'), 0)::text AS "acceptedVolume"
       FROM trade_offers
       WHERE offer_resource IS NOT NULL
       GROUP BY offer_resource
       ORDER BY offer_resource`
    ),
  ]);

  const totals = totalsResult.rows[0] ?? {
    offersCreated: 0,
    offersAccepted: 0,
    offersOpen: 0,
  };

  return {
    ...totals,
    byResource: byResourceResult.rows,
  };
}
