import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { Pool } from 'pg';
import { createTradeRouter } from './trade';
import { fetchOpenTradeOffers } from '../../db/queries';

const MAKER = 'GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA';
const TAKER_A = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN';
const TAKER_B = 'GAKTLPC4ZV37SSCITQ5IS5AQ4WPF4CF4VZJQPPAROSGXMYOATF5U6XPR';

/**
 * In-memory pg.Pool double implementing atomic conditional UPDATE
 * (WHERE offer_id = $1 AND status = 'open') and open-offer SELECT.
 */
function createInMemoryTradePool() {
  const offers = new Map<number, any>([
    [
      1,
      {
        offer_id: 1,
        maker: MAKER,
        taker: null,
        offer_resource: 'Iron',
        offer_amount: '100',
        want_resource: 'Energy',
        want_amount: '50',
        status: 'open',
        created_at: new Date().toISOString(),
      },
    ],
  ]);

  let fetchCalls = 0;
  let releaseBothFetches!: () => void;
  const bothFetched = new Promise<void>((resolve) => {
    releaseBothFetches = resolve;
  });

  const db = {
    query: async (sql: string, params: any[] = []) => {
      if (sql.includes("FROM trade_offers WHERE status = 'open'")) {
        const rows = Array.from(offers.values()).filter((o) => o.status === 'open');
        return { rows };
      }
      if (sql.includes('FROM trade_offers WHERE offer_id = $1')) {
        const offer = offers.get(Number(params[0]));
        const snapshot = offer ? { ...offer } : null;
        // Synchronize two concurrent requests so both observe status='open' before either updates.
        fetchCalls += 1;
        if (fetchCalls === 2) releaseBothFetches();
        if (fetchCalls <= 2) await bothFetched;
        return { rows: snapshot ? [snapshot] : [] };
      }
      if (sql.includes("UPDATE trade_offers") && sql.includes("AND status = 'open'")) {
        const offerId = Number(params[0]);
        const taker = String(params[1]);
        const offer = offers.get(offerId);
        if (!offer || offer.status !== 'open') {
          return { rows: [] };
        }
        offer.status = 'accepted';
        offer.taker = taker;
        return { rows: [{ ...offer }] };
      }
      throw new Error('Unexpected SQL in test pool: ' + sql);
    },
  } as unknown as Pool;

  return { db, offers };
}

describe('trade accept race condition', () => {
  it('allows only one concurrent accept to succeed, returns 409 for the loser, and excludes the offer from fetchOpenTradeOffers', async () => {
    const { db } = createInMemoryTradePool();
    const app = express();
    app.use(express.json());
    app.use('/trades', createTradeRouter(db));

    const [resA, resB] = await Promise.all([
      request(app).post('/trades/1/accept').send({ taker: TAKER_A }),
      request(app).post('/trades/1/accept').send({ taker: TAKER_B }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const winner = resA.status === 200 ? resA : resB;
    const loser = resA.status === 409 ? resA : resB;

    expect(winner.body.trade).toBeTruthy();
    expect(winner.body.trade.status).toBe('accepted');
    expect([TAKER_A, TAKER_B]).toContain(winner.body.trade.taker);
    expect(loser.body.error).toMatch(/no longer open/i);

    const openOffers = await fetchOpenTradeOffers(db);
    expect(openOffers).toHaveLength(0);
  });
});
