/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import express, { type Express } from 'express';
import { attachAuth } from './auth';
import { authRouter } from './routes/auth';
import { coreRouter, publicHooksRouter } from './routes/core';
import { callsRouter } from './routes/calls';
import { opsRouter } from './routes/ops';
import { CREDIT } from '../../shared/credits';

export function mountKiviApi(app: Express): void {
  // Capture raw body on /hooks/* for HMAC-SHA256 verification
  app.use(
    '/hooks',
    express.json({
      limit: '10mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf.toString('utf-8');
      },
    }),
  );

  // Built-by header on all API responses (Section 14.2)
  app.use('/api/v1', (_req, res, next) => {
    res.setHeader('X-Built-By', CREDIT.name);
    next();
  });

  // Attach session auth context
  app.use('/api/v1', attachAuth);

  // Mount REST resource groups
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', coreRouter);
  app.use('/api/v1', callsRouter);
  app.use('/api/v1', opsRouter);

  // Public signed webhook ingestion
  app.use('/hooks', publicHooksRouter);

  console.info(`[Kivi] ${CREDIT.line}`);
}
