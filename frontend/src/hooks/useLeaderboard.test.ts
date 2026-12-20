import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useLeaderboard } from './useLeaderboard';

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

// Shape exactly as the backend's `SELECT * FROM players` returns it: raw
// Postgres column names (snake_case) plus TIMESTAMP columns as ISO strings.
function rawPlayer(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    address: 'GTOPPLAYER',
    systems_owned: 7,
    battles_won: 4,
    battles_lost: 1,
    first_seen: '2026-10-01T12:00:00.000Z',
    last_active: '2026-10-02T12:00:00.000Z',
    ...overrides,
  };
}

function rawAlliance(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    alliance_id: 1,
    name: 'Nova Pact',
    leader: 'GLEADER',
    total_systems_owned: '12',
    member_count: '4',
    ...overrides,
  };
}

function mockLeaderboardResponse(players: unknown[], alliances: unknown[] = []) {
  vi.mocked(fetch).mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.endsWith('/leaderboard/alliances') ? { alliances } : { players };
    return { ok: true, json: async () => body } as Response;
  });
}

describe('useLeaderboard', () => {
  it('fetches both leaderboards and maps snake_case fields to the camelCase shape', async () => {
    mockLeaderboardResponse([rawPlayer()], [rawAlliance()]);

    const { result } = renderHook(() => useLeaderboard('http://backend.example'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
      'http://backend.example/leaderboard',
      'http://backend.example/leaderboard/alliances',
    ]);
    expect(result.current.players).toEqual([
      {
        address: 'GTOPPLAYER',
        systemsOwned: 7,
        battlesWon: 4,
        battlesLost: 1,
      },
    ]);
    expect(result.current.alliancePlayers).toEqual([
      {
        allianceId: 1,
        name: 'Nova Pact',
        leader: 'GLEADER',
        totalSystemsOwned: 12,
        memberCount: 4,
      },
    ]);
  });

  it('keeps the players available when the alliance route fails', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ players: [rawPlayer()] }) } as Response)
      .mockResolvedValueOnce({ ok: false, status: 503 } as Response);

    const { result } = renderHook(() => useLeaderboard('http://backend.example'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.players[0].address).toBe('GTOPPLAYER');
    expect(result.current.allianceError).toMatch(/503/);
  });

  it('cancels both requests when the section closes', () => {
    vi.mocked(fetch).mockReturnValue(new Promise(() => {}));
    const { unmount } = renderHook(() => useLeaderboard('http://backend.example'));

    unmount();

    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [, options] of vi.mocked(fetch).mock.calls) {
      expect(options?.signal?.aborted).toBe(true);
    }
  });

  it('keeps the players in the backend order (systems owned, descending)', async () => {
    mockLeaderboardResponse([
      rawPlayer({ address: 'GSECOND', systems_owned: 3 }),
      rawPlayer({ address: 'GTOP', systems_owned: 9 }),
      rawPlayer({ address: 'GTHIRD', systems_owned: 1 }),
    ]);

    const { result } = renderHook(() => useLeaderboard('http://backend.example'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.players.map((p) => p.address)).toEqual(['GSECOND', 'GTOP', 'GTHIRD']);
    expect(result.current.players.map((p) => p.systemsOwned)).toEqual([3, 9, 1]);
  });

  it('starts with isLoading true and no error', () => {
    vi.mocked(fetch).mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useLeaderboard('http://backend.example'));

    expect(result.current.isLoading).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.players).toEqual([]);
    expect(result.current.alliancePlayers).toEqual([]);
  });

  it('sets an error and stops loading when the backend responds with a non-OK status', async () => {
    // e.g. the strict rate limiter answering 429 on the leaderboard route
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 429 } as Response);

    const { result } = renderHook(() => useLeaderboard('http://backend.example'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toMatch(/429/);
    expect(result.current.players).toEqual([]);
  });

  it('sets an error instead of throwing when the network request fails', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('network down'));

    const { result } = renderHook(() => useLeaderboard('http://backend.example'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toMatch(/network down/);
  });

  it('fetches each endpoint once — no retry storm against the rate-limited routes', async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 429 } as Response);

    const { result } = renderHook(() => useLeaderboard('http://backend.example'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    // Give any (buggy) retry timer a chance to fire before asserting.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.current.error).toMatch(/429/);
  });
});
