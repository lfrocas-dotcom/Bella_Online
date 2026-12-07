import express from 'express';
import { HttpError } from './analysis-service.mjs';

export function createApp({ verifyToken, getActor, analyzeClaim, submitClaim, followup, allowedOrigins = [] }) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) return res.status(403).json({ error: 'Origen no autorizado.' });
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: '800kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  const authenticate = async req => {
    const bearer = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    if (!bearer) throw new HttpError(401, 'Debes iniciar sesión.');
    let identity;
    try { identity = await verifyToken(bearer); } catch { throw new HttpError(401, 'La sesión no es válida. Vuelve a ingresar.'); }
    const actor = await getActor(identity.uid);
    if (!actor || !['EJECUTIVO','SUPERVISOR'].includes(actor.role)) throw new HttpError(403, 'Perfil sin permisos.');
    return { ...actor, uid:identity.uid };
  };
  app.post('/api/claims', async (req,res,next) => {
    try {
      const actor = await authenticate(req);
      if (!submitClaim) throw new HttpError(503, 'El registro de reclamos no está disponible.');
      res.setHeader('Cache-Control','no-store');
      res.status(201).json(await submitClaim(req.body,actor));
    } catch(error) { next(error); }
  });
  app.post('/api/claims/:claimId/analyze', async (req, res, next) => {
    try {
      const { claimId } = req.params;
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(claimId) || Object.keys(req.body || {}).length) {
        throw new HttpError(400, 'Envía únicamente el ID del caso en la ruta.');
      }
      const actor = await authenticate(req);
      if (actor.role !== 'SUPERVISOR') throw new HttpError(403, 'Solo el administrador puede reintentar un análisis.');
      res.setHeader('Cache-Control', 'no-store');
      res.json(await analyzeClaim(claimId, actor));
    } catch (error) { next(error); }
  });
  for (const [route,action] of [['messages','message'],['draft','draft'],['delete','remove']]) {
    app.post(`/api/claims/:claimId/${route}`, async (req,res,next) => {
      try {
        const actor = await authenticate(req);
        if (!followup) throw new HttpError(503,'Servicio no disponible.');
        res.setHeader('Cache-Control','no-store');
        res.json(await followup[action](req.params.claimId,req.body,actor));
      } catch (error) { next(error); }
    });
  }
  app.use((error, _req, res, _next) => {
    const status = error instanceof HttpError ? error.status : error.type === 'entity.too.large' ? 413 : error instanceof SyntaxError ? 400 : 500;
    res.status(status).json({ error: error instanceof HttpError ? error.message : 'No fue posible procesar la solicitud.' });
  });
  return app;
}
