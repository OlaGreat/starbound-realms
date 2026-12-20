import { useEffect, useState } from 'react';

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
  total_systems_owned: number | string;
  member_count: number | string;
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
    totalSystemsOwned: Number(raw.total_systems_owned),
    memberCount: Number(raw.member_count),
  };
}

export interface UseLeaderboardResult {
  players: LeaderboardEntry[];
  alliancePlayers: AllianceLeaderboardEntry[];
  isLoading: boolean;
  error: string | null;
  allianceError: string | null;
}

const initial: UseLeaderboardResult = {
  players: [],
  alliancePlayers: [],
  isLoading: true,
  error: null,
  allianceError: null,
};

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}

export function useLeaderboard(backendUrl: string, retryKey = 0): UseLeaderboardResult {
  const [result, setResult] = useState(initial);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setResult(initial);

    async function loadPlayers() {
      const response = await fetch(backendUrl + '/leaderboard', { signal });
      if (!response.ok) throw new Error('failed to fetch leaderboard: ' + response.status);
      const data: { players: RawPlayer[] } = await response.json();
      return data.players.map(toLeaderboardEntry);
    }

    async function loadAlliances() {
      const response = await fetch(backendUrl + '/leaderboard/alliances', { signal });
      if (!response.ok) throw new Error('failed to fetch alliance leaderboard: ' + response.status);
      const data: { alliances: RawAllianceLeaderboard[] } = await response.json();
      return data.alliances.map(toAllianceLeaderboardEntry);
    }

    void Promise.allSettled([loadPlayers(), loadAlliances()]).then(([players, alliances]) => {
      if (signal.aborted) return;
      setResult({
        players: players.status === 'fulfilled' ? players.value : [],
        alliancePlayers: alliances.status === 'fulfilled' ? alliances.value : [],
        isLoading: false,
        error: players.status === 'rejected' ? errorMessage(players.reason) : null,
        allianceError: alliances.status === 'rejected' ? errorMessage(alliances.reason) : null,
      });
    });

    return () => controller.abort();
  }, [backendUrl, retryKey]);

  return result;
}
