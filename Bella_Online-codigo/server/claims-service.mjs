import { HttpError } from './analysis-service.mjs';

export function createClaimSubmissionService({ db, timestamp, analyzeClaim }) {
  return async function submitClaim(input, actor) {
    if (actor.role !== 'EJECUTIVO') throw new HttpError(403, 'Solo los usuarios pueden registrar reclamos.');
    const { caseNumber, subject: rawSubject, description: rawDescription, channel } = input || {};
    const subject = typeof rawSubject === 'string' ? rawSubject.trim() : '';
    const description = typeof rawDescription === 'string' ? rawDescription.trim() : '';
    if (!/^BO-\d{4}-[A-Z0-9]{6}$/.test(caseNumber || '') || subject.length < 5 || subject.length > 160
      || description.length < 15 || description.length > 5000 || !['FORMULARIO_WEB','CORREO_ELECTRONICO'].includes(channel)
      || Object.keys(input).some(k => !['caseNumber','subject','description','channel'].includes(k))) {
      throw new HttpError(400, 'Los datos del reclamo no son válidos.');
    }
    const ref = db.doc(`claims/${caseNumber}`);
    const eventId = `evt_create_${caseNumber}`;
    const draft = 'Reclamo recibido. El análisis automático está pendiente; este texto no es una respuesta aprobada.';
    const saved = await db.runTransaction(async tx => {
      const existing = await tx.get(ref);
      if (existing.exists) {
        const current = existing.data();
        if (current.executiveId !== actor.uid || current.subject !== subject || current.description !== description || current.channel !== channel) {
          throw new HttpError(409, 'El identificador ya corresponde a otro reclamo.');
        }
        return current;
      }
      const claim = {
        caseNumber, subject, description, channel, status:'PENDIENTE_APROBACION',
        executiveId:actor.uid, executiveName:actor.displayName, executiveEmail:actor.email,
        draftResponse:draft, draftVersion:1, isAiGenerated:false, lastEventId:eventId,
        lastDecisionAt:null, lastDecisionByUid:null, lastDecisionByName:null, lastDecisionByEmail:null, lastDecisionReason:null,
        createdAt:timestamp(), updatedAt:timestamp(),
      };
      tx.set(ref, claim);
      tx.set(ref.collection('events').doc(eventId), {
        eventId, claimId:caseNumber, executiveId:actor.uid, action:'CREADO', fromStatus:null, toStatus:'PENDIENTE_APROBACION',
        actorId:actor.uid, actorName:actor.displayName, actorEmail:actor.email, actorRole:actor.role,
        reason:'Reclamo registrado por el usuario. Análisis automático solicitado.', draftVersion:1, draftSnapshot:draft, createdAt:timestamp(),
      });
      return claim;
    });
    if (saved.status !== 'PENDIENTE_APROBACION') return { caseNumber, analysisStatus:saved.status };
    try {
      const analysis = await analyzeClaim(caseNumber, actor);
      return { caseNumber, analysisStatus:analysis.status };
    } catch (error) {
      // El reclamo ya está persistido. Un fallo de IA nunca pide registrarlo otra vez.
      return { caseNumber, analysisStatus:error.status === 409 ? 'EN_CURSO' : 'ERROR' };
    }
  };
}
