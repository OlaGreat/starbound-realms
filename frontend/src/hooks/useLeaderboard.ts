import { useCallback, useEffect, useRef, useState } from 'react';

export interface LeaderboardEntry {
  address: string;
  systemsOwned: number;
  battlesWon: number;
  battlesLost: number;
}

export interface AllianceLeaderboardEntry {
  allianceId: number;
  name: string;
  leader: string;
  totalSystemsOwned: number;
  memberCount: number;
}

interface RawPlayer {
  address: string;
  systems_owned: number;
  battles_won: number;
  battles_lost: number;
  first_seen: string;
  last_active: string;
}

interface RawAllianceLeaderboard {
  alliance_id: number;
  name: string;
  leader: string;
  total_systems_owned: number;
  member_count: number;
}

/** Maps the backend's snake_case row to the frontend's camelCase shape. */
function toLeaderboardEntry(raw: RawPlayer): LeaderboardEntry {
  return {
    address: raw.address,
    systemsOwned: raw.systems_owned,
    battlesWon: raw.battles_won,
    battlesLost: raw.battles_lost,
  };
}

/** Maps the backend's alliance leaderboard row to the frontend shape. */
function toAllianceLeaderboardEntry(raw: RawAllianceLeaderboard): AllianceLeaderboardEntry {
  return {
    allianceId: raw.alliance_id,
    name: raw.name,
    leader: raw.leader,
    totalSystemsOwned: raw.total_systems_owned,
    memberCount: raw.member_count,
  };
}

/** The shape returned by the hook. */
export interface UseLeaderboardResult {
  players: LeaderboardEntry[];
  alliancePlayers: AllianceLeaderboardEntry[];
  isLoading: boolean;
  error: string | null;
}

/**
 * Fetches the player and alliance leaderboards from the backend's
 * `GET /leaderboard` and `GET /leaderboard/alliances`.
 *
 * Those routes sit behind a strict rate limiter (10 req/min), so this hook
 * fetches exactly once per mount — no polling, no auto-retry. A refetch only
 * happens if the component remounts.
 */
export function useLeaderboard(backendUrl: string): UseLeaderboardResult {
  const [players, setPlayers] = useState<LeaderboardEntry[]>([]);
  const [alliancePlayers, setAlliancePlayers] = useState<AllianceLeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [playersResponse, alliancesResponse] = await Promise.all([
        fetch(`${backendUrl}/leaderboard`),
        fetch(`${backendUrl}/leaderboard/alliances`),
      ]);
      if (!playersResponse.ok) {
        throw new Error(`failed to fetch leaderboard: ${playersResponse.status}`);
      }
      if (!alliancesResponse.ok) {
        throw new Error(`failed to fetch alliance leaderboard: ${alliancesResponse.status}`);
      }
      const { players: rawPlayers } = (await playersResponse.json()) as { players: RawPlayer[] };
      const { alliances: rawAlliances } = (await alliancesResponse.json()) as {
        alliances: RawAllianceLeaderboard[];
      };
      if (isMounted.current) {
        setPlayers(rawPlayers.map(toLeaderboardEntry));
        setAlliancePlayers(rawAlliances.map(toAllianceLeaderboardEntry));
      }
    } catch (err) {
      if (isMounted.current) {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
      }
    }
  }, [backendUrl]);

  useEffect(() => {
    isMounted.current = true;
    load();
    return () => {
      isMounted.current = false;
    };
  }, [load]);

  return { players, alliancePlayers, isLoading, error };
}
