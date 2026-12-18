import { Router, Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import { fetchGalaxyStats, fetchTradeStats } from '../../db/queries';

export function createStatsRouter(db: Pool): Router {
  const router = Router();

  router.get('/', handleGalaxyStats(db));
  router.get('/trades', handleTradeStats(db));

  return router;
}

/** Returns aggregate galaxy counts */
function handleGalaxyStats(db: Pool) {
  return async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await fetchGalaxyStats(db);
      res.json(stats);
    } catch (err) {
      next(err);
    }
  };
}

/** Returns aggregate trade activity and volume by resource type */
function handleTradeStats(db: Pool) {
  return async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await fetchTradeStats(db);
      res.json(stats);
    } catch (err) {
      next(err);
    }
  };
}
