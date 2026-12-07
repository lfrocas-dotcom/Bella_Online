import { createHash, randomUUID } from 'node:crypto';
import { analizarReclamo, versionPoliticas } from './agentes.mjs';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const sourceVersion = relato => createHash('sha256').update(relato).digest('hex');
export const canAccess = (claim, actor) => claim.executiveId === actor.uid || actor.role === 'SUPERVISOR';
export function unchanged(claim, baseline) {
  return claim.description === baseline.description && claim.draftVersion === baseline.draftVersion
    && claim.lastEventId === baseline.lastEventId && claim.status === baseline.status;
}

// Todo bloqueo se adquiere por transacción; nunca se llama al modelo dentro de ella.
export function createAnalysisService({ db, timestamp, analyze = analizarReclamo, now = Date.now }) {
  return async function analyzeClaim(claimId, actor) {
    const ref = db.doc(`claims/${claimId}`);
    const stateRef = ref.collection('analysisState').doc('current');
    const runId = randomUUID();
    const runRef = ref.collection('analysisRuns').doc(runId);
    const acquired = await db.runTransaction(async tx => {
      const [claimSnap, stateSnap] = await Promise.all([tx.get(ref), tx.get(stateRef)]);
      if (!claimSnap.exists || claimSnap.data().deleting) throw new HttpError(404, 'Caso no encontrado.');
      const claim = claimSnap.data();
      if (!canAccess(claim, actor)) throw new HttpError(403, 'No tienes acceso a este caso.');
      if (!['PENDIENTE_APROBACION', 'DEVUELTO_CORRECCION'].includes(claim.status)) {
        throw new HttpError(409, 'El caso ya tiene una decisión final.');
      }
      const state = stateSnap.data();
      const hash = sourceVersion(claim.description);
      if (state?.status === 'EN_CURSO' && state.leaseUntil > now()) {
        throw new HttpError(409, 'Ya existe un análisis en curso. Espera su resultado.');
      }
      if (state?.status === 'COMPLETADO' && state.sourceVersion === hash && state.versionPoliticas === versionPoliticas) {
        return { cached: true, runId: state.runId };
      }
      if (state?.status === 'EN_CURSO') {
        tx.update(ref.collection('analysisRuns').doc(state.runId), {
          status: 'ERROR', error: { code: 'INTERRUMPIDO', message: 'La ejecución no terminó antes de vencer su reserva.' }, completedAt: timestamp(),
        });
      }
      const metadata = {
        runId, sourceVersion: hash, versionPoliticas, status: 'EN_CURSO',
        actorId: actor.uid, actorName: actor.displayName, executiveId: claim.executiveId,
        leaseUntil: now() + 180_000, startedAt: timestamp(),
      };
      tx.set(stateRef, metadata);
      tx.set(runRef, { ...metadata, sourceDescription: claim.description, baselineEventId: claim.lastEventId, stages: {} });
      return { claim, hash };
    });
    if (acquired.cached) return { runId: acquired.runId, status: 'COMPLETADO', cached: true };

    const follow = async (stage, output) => {
      await db.runTransaction(async tx => {
        const state = (await tx.get(stateRef)).data();
        if (state?.runId !== runId || state.status !== 'EN_CURSO') throw new HttpError(409, 'La ejecución fue reemplazada por un reintento.');
        tx.update(runRef, { [`stages.${stage}`]: { output, completedAt: timestamp() } });
        tx.update(stateRef, { stage, leaseUntil: now() + 180_000 });
      });
    };
    try {
      const result = await analyze(acquired.claim.description, undefined, follow);
      return await db.runTransaction(async tx => {
        const [currentSnap, stateSnap] = await Promise.all([tx.get(ref), tx.get(stateRef)]);
        const claim = currentSnap.data();
        if (stateSnap.data()?.runId !== runId) throw new HttpError(409, 'La ejecución fue reemplazada por un reintento.');
        const stale = !claim || claim.deleting || !unchanged(claim, acquired.claim);
        const status = stale ? 'DESACTUALIZADO' : 'COMPLETADO';
        tx.update(runRef, { status, result, completedAt: timestamp(), leaseUntil: 0 });
        tx.update(stateRef, { status, completedAt: timestamp(), leaseUntil: 0 });
        if (!stale) {
          const eventId = `evt_ai_${runId}`;
          const draftVersion = claim.draftVersion + 1;
          tx.update(ref, {
            draftResponse: result.borrador, draftVersion, isAiGenerated: true,
            status: 'PENDIENTE_APROBACION', lastEventId: eventId, updatedAt: timestamp(),
            aiSummary: { runId, sourceVersion: acquired.hash, categoria: result.clasificacion.categoria,
              urgencia: result.clasificacion.urgencia, cobertura: result.cobertura, versionPoliticas },
          });
          tx.set(ref.collection('events').doc(eventId), {
            eventId, claimId, executiveId: claim.executiveId, action: 'ANALIZADO_IA',
            fromStatus: claim.status, toStatus: 'PENDIENTE_APROBACION', actorId: actor.uid,
            actorName: actor.displayName, actorEmail: actor.email, actorRole: actor.role,
            reason: `Análisis IA con políticas ${versionPoliticas}. Requiere aprobación humana.`,
            draftVersion, draftSnapshot: result.borrador, createdAt: timestamp(),
          });
        }
        return { runId, status, cached: false };
      });
    } catch (error) {
      // SIN_CRITERIO es cobertura de negocio, nunca un error de servicio.
      await db.runTransaction(async tx => {
        const state = (await tx.get(stateRef)).data();
        const detail = String(error.message || error.name || 'Error técnico').replaceAll(process.env.GEMINI_API_KEY || '\0', '[secreto]').slice(0, 1000);
        tx.update(runRef, { status: 'ERROR', error: { code: 'ANALISIS_FALLIDO', message: 'No se pudo completar el análisis. Puedes reintentar.', detail }, completedAt: timestamp() });
        if (state?.runId === runId) tx.update(stateRef, { status: 'ERROR', leaseUntil: 0, completedAt: timestamp() });
      });
      throw new HttpError(error.status || 502, error.status ? error.message : 'No se pudo completar el análisis. Revisa la configuración de Gemini o reintenta.');
    }
  };
}
