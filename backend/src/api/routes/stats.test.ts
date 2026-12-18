import { describe, it, expect, vi, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';

vi.mock('../../db/queries', () => ({
  fetchGalaxyStats: vi.fn(),
  fetchTradeStats: vi.fn(),
}));

import { fetchGalaxyStats, fetchTradeStats } from '../../db/queries';
import { createStatsRouter } from './stats';

const db = {} as any;

function buildApp() {
  const app = express();
  app.use('/stats', createStatsRouter(db));
  app.use((err: any, _req: any, res: any, _next: any) => {
    res.status(err.statusCode ?? 500).json({ error: err.message });
  });
  return app;
}

beforeEach(() => {
  vi.mocked(fetchGalaxyStats).mockReset();
  vi.mocked(fetchTradeStats).mockReset();
});

describe('GET /stats', () => {
  it('returns aggregate galaxy counts', async () => {
    const stats = { systemsClaimed: 42, battlesFought: 17, players: 8 };
    vi.mocked(fetchGalaxyStats).mockResolvedValue(stats);

    const res = await request(buildApp()).get('/stats');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(stats);
    expect(fetchGalaxyStats).toHaveBeenCalledWith(db);
  });

  it('returns zero counts when the database has no records', async () => {
    vi.mocked(fetchGalaxyStats).mockResolvedValue({ systemsClaimed: 0, battlesFought: 0, players: 0 });

    const res = await request(buildApp()).get('/stats');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ systemsClaimed: 0, battlesFought: 0, players: 0 });
  });

  it('forwards database errors to the error handler', async () => {
    vi.mocked(fetchGalaxyStats).mockRejectedValue(new Error('db down'));

    const res = await request(buildApp()).get('/stats');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'db down' });
  });
});

describe('GET /stats/trades', () => {
  it('returns aggregate trade volume and per-resource breakdown', async () => {
    const tradeStats = {
      offersCreated: 12,
      offersAccepted: 5,
      offersOpen: 7,
      byResource: [
        {
          resource: 'Iron',
          offersCreated: 8,
          offersAccepted: 4,
          totalVolume: '1200',
          acceptedVolume: '600',
        },
      ],
    };
    vi.mocked(fetchTradeStats).mockResolvedValue(tradeStats);

    const res = await request(buildApp()).get('/stats/trades');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(tradeStats);
    expect(fetchTradeStats).toHaveBeenCalledWith(db);
  });

  it('returns zero counts when there are no trade offers', async () => {
    const empty = { offersCreated: 0, offersAccepted: 0, offersOpen: 0, byResource: [] };
    vi.mocked(fetchTradeStats).mockResolvedValue(empty);

    const res = await request(buildApp()).get('/stats/trades');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(empty);
  });

  it('forwards database errors to the error handler', async () => {
    vi.mocked(fetchTradeStats).mockRejectedValue(new Error('db down'));

    const res = await request(buildApp()).get('/stats/trades');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'db down' });
  });
});
