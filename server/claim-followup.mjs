import { randomUUID } from 'node:crypto';
import { HttpError, canAccess } from './analysis-service.mjs';

export function createClaimFollowupService({db, timestamp}) {
  const reference = id => {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw new HttpError(400, 'Caso inválido.');
    return db.doc(`claims/${id}`);
  };
  const check = (snapshot, actor) => {
    if (!snapshot.exists || snapshot.data().deleting) throw new HttpError(404, 'El reclamo no está disponible.');
    const claim = snapshot.data();
    if (!canAccess(claim, actor)) throw new HttpError(403, 'No tienes acceso a este reclamo.');
    return claim;
  };
  const requireAdmin = actor => {
    if (actor.role !== 'SUPERVISOR') throw new HttpError(403, 'Solo el administrador puede realizar esta acción.');
  };
  return {
    async message(id, input, actor) {
      const text = typeof input?.text === 'string' ? input.text.trim() : '';
      if (text.length < 1 || text.length > 2000 || !/^[a-zA-Z0-9_-]{1,128}$/.test(input?.messageId || '')
        || Object.keys(input).some(k=>!['text','messageId'].includes(k))) throw new HttpError(400, 'Escribe un mensaje de hasta 2000 caracteres.');
      const ref = reference(id);
      return db.runTransaction(async tx => {
        check(await tx.get(ref), actor);
        const msgRef = ref.collection('messages').doc(input.messageId);
        const previous = await tx.get(msgRef);
        if (previous.exists) {
          if (previous.data().senderId !== actor.uid || previous.data().text !== text) throw new HttpError(409, 'El mensaje cambió.');
          return {messageId:input.messageId};
        }
        tx.set(msgRef, {messageId:input.messageId, text, senderId:actor.uid, senderName:actor.displayName, senderRole:actor.role, createdAt:timestamp()});
        return {messageId:input.messageId};
      });
    },
    async draft(id, input, actor) {
      requireAdmin(actor);
      const text = typeof input?.text === 'string' ? input.text.trim() : '';
      if (text.length < 20 || text.length > 8000 || !Number.isInteger(input?.draftVersion)
        || Object.keys(input).some(k=>!['text','draftVersion','lastEventId'].includes(k))) throw new HttpError(400, 'La respuesta debe tener entre 20 y 8000 caracteres.');
      const ref = reference(id);
      return db.runTransaction(async tx => {
        const claim = check(await tx.get(ref), actor);
        const state = (await tx.get(ref.collection('analysisState').doc('current'))).data();
        if (claim.status !== 'PENDIENTE_APROBACION' || state?.status !== 'COMPLETADO' || !claim.isAiGenerated
          || state.runId !== claim.aiSummary?.runId || claim.draftVersion !== input.draftVersion || claim.lastEventId !== input.lastEventId) {
          throw new HttpError(409, 'El caso cambió o el análisis aún no terminó. Revisa la versión actual.');
        }
        if (claim.draftVersion >= 1000) throw new HttpError(409, 'Se alcanzó el límite de versiones.');
        if (text === claim.draftResponse) return {draftVersion:claim.draftVersion};
        const eventId = `evt_edit_${randomUUID()}`, draftVersion = claim.draftVersion + 1;
        tx.update(ref, {draftResponse:text, draftVersion, lastEventId:eventId, updatedAt:timestamp()});
        tx.set(ref.collection('events').doc(eventId), {
          eventId,claimId:id,executiveId:claim.executiveId,action:'BORRADOR_EDITADO',fromStatus:claim.status,toStatus:claim.status,
          actorId:actor.uid,actorName:actor.displayName,actorEmail:actor.email,actorRole:actor.role,
          reason:'Respuesta revisada y editada por administración.',draftVersion,draftSnapshot:text,createdAt:timestamp(),
        });
        return {draftVersion};
      });
    },
    async remove(id, _input, actor) {
      const ref = reference(id);
      await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new HttpError(404, 'El reclamo ya no existe.');
        // Permite reintentar una eliminación interrumpida; bloquea nuevos mensajes y análisis.
        if (!canAccess(snap.data(),actor)) throw new HttpError(403, 'Sin acceso.');
        tx.update(ref,{deleting:true});
      });
      await db.recursiveDelete(ref);
      return {deleted:true};
    },
  };
}
