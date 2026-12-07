import { postApi } from './apiClient';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  CHANNEL_LABELS,
  FIELD_LIMITS,
  type ClaimChannel,
  type ClaimContact,
  type ClaimAttachment,
  type ClaimMessage,
  type ClaimEventRecord,
  type ClaimRecord,
  type UserProfile,
  type UserRole,
} from '../types/claims';

export function generateCaseNumber(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `BO-${year}-${suffix}`;
}

export function generateEventId(prefix = 'evt'): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}_${Date.now()}_${suffix}`;
}

export function buildDemoDraftResponse(
  caseNumber: string,
  subject: string,
  channel: ClaimChannel,
): string {
  const channelLabel = CHANNEL_LABELS[channel];
  return [
    '[BORRADOR ESTÁNDAR DE DEMOSTRACIÓN — TEXTO DE PRUEBA NO GENERADO POR IA]',
    '',
    'Estimado/a cliente,',
    '',
    `Confirmamos la recepción de su reclamo ingresado bajo el número de caso ${caseNumber} a través de nuestro canal ${channelLabel}, respecto a "${subject.trim()}".`,
    '',
    'Nuestro equipo de Postventa de Bella Online se encuentra revisando los antecedentes de su solicitud conforme a nuestras políticas vigentes de calidad, cambios, garantías y despachos. Una vez validada la resolución por supervisión, le enviaremos la respuesta definitiva a la brevedad.',
    '',
    'Atentamente,',
    'Equipo de Postventa · Bella Online Chile',
  ].join('\n');
}

export function isVerifiedBootstrappedAdmin(user: User | null): boolean {
  if (!user) return false;
  return user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL;
}

export async function ensureUserProfile(
  user: User,
  displayNameOverride?: string,
): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const rawName =
      displayNameOverride?.trim() ||
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      'Usuario Bella Online';

    const safeName = rawName.slice(0, FIELD_LIMITS.displayNameMax);
    const finalName =
      safeName.length >= FIELD_LIMITS.displayNameMin
        ? safeName
        : 'Usuario Bella Online';

    const assignedRole: UserRole = isVerifiedBootstrappedAdmin(user)
      ? 'SUPERVISOR'
      : 'EJECUTIVO';

    const payload = {
      uid: user.uid,
      email: user.email || '',
      displayName: finalName,
      role: assignedRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, payload);
    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeToClaims(
  userId: string,
  role: UserRole,
  onData: (claims: ClaimRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'claims';
  const claimsRef = collection(db, 'claims');
  const q =
    role === 'SUPERVISOR'
      ? claimsRef
      : query(claimsRef, where('executiveId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as ClaimRecord);
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? Date.now();
        const tb = b.createdAt?.toMillis() ?? Date.now();
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeToClaimEvents(
  claimId: string,
  userId: string,
  role: UserRole,
  onData: (events: ClaimEventRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `claims/${claimId}/events`;
  const eventsRef = collection(db, 'claims', claimId, 'events');
  const q =
    role === 'SUPERVISOR'
      ? eventsRef
      : query(eventsRef, where('executiveId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as ClaimEventRecord);
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? Date.now();
        const tb = b.createdAt?.toMillis() ?? Date.now();
        return ta - tb;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createClaimWithAudit(params: {
  subject: string; description: string; channel: ClaimChannel; profile: UserProfile; caseNumber?: string;
  contact:ClaimContact; attachments:ClaimAttachment[];
}): Promise<string> {
  const response = await postApi<{caseNumber:string; analysisStatus:string}>('/api/claims', {
    caseNumber: params.caseNumber || generateCaseNumber(), subject:params.subject.trim(),
    description:params.description.trim(), channel:params.channel, contact:params.contact, attachments:params.attachments,
  });
  return response.caseNumber;
}

export function subscribeToClaimMessages(claimId:string,onData:(messages:ClaimMessage[])=>void,onError:(error:Error)=>void):Unsubscribe {
  return onSnapshot(collection(db,'claims',claimId,'messages'),snapshot=>{
    const messages=snapshot.docs.map(item=>item.data() as ClaimMessage);
    messages.sort((a,b)=>(a.createdAt?.toMillis()??0)-(b.createdAt?.toMillis()??0)||a.messageId.localeCompare(b.messageId));
    onData(messages);
  },onError);
}

export const sendClaimMessage=(claimId:string,text:string,messageId:string)=>postApi(`/api/claims/${claimId}/messages`,{text,messageId});
export const saveClaimDraft=(claim:ClaimRecord,text:string)=>postApi(`/api/claims/${claim.caseNumber}/draft`,{text,draftVersion:claim.draftVersion,lastEventId:claim.lastEventId});
export const deleteClaim=(claimId:string)=>postApi(`/api/claims/${claimId}/delete`,{});

export async function submitSupervisorDecision(params: {
  claim: ClaimRecord;
  decision: 'APROBADO' | 'RECHAZADO';
  reason: string;
  supervisor: UserProfile;
}): Promise<void> {
  if (params.supervisor.role !== 'SUPERVISOR') throw new Error('Solo el administrador puede aprobar o rechazar reclamos.');
  const cleanReason = params.reason.trim();
  if (
    params.decision === 'RECHAZADO' &&
    cleanReason.length < FIELD_LIMITS.reasonMinOnReturn
  ) {
    throw new Error(
      `Para rechazar un reclamo debes indicar un motivo de al menos ${FIELD_LIMITS.reasonMinOnReturn} caracteres.`,
    );
  }
  if (cleanReason.length > FIELD_LIMITS.reasonMax) {
    throw new Error(
      `La observación no puede superar los ${FIELD_LIMITS.reasonMax} caracteres.`,
    );
  }

  const eventId = generateEventId('evt_dec');
  const claimPath = `claims/${params.claim.caseNumber}`;
  const claimRef = doc(db, 'claims', params.claim.caseNumber);
  const eventRef = doc(db, 'claims', params.claim.caseNumber, 'events', eventId);

  const commit = () => runTransaction(db, async batch => {
    const snapshot = await batch.get(claimRef);
    const current = snapshot.data() as ClaimRecord | undefined;
    if (!current || current.status !== 'PENDIENTE_APROBACION' || current.draftVersion !== params.claim.draftVersion
      || current.lastEventId !== params.claim.lastEventId || current.draftResponse !== params.claim.draftResponse) {
      throw new Error('El caso cambió. Revisa la versión actual antes de continuar.');
    }

  batch.update(claimRef, {
    status: params.decision,
    lastDecisionAt: serverTimestamp(),
    lastDecisionByUid: params.supervisor.uid,
    lastDecisionByName: params.supervisor.displayName,
    lastDecisionByEmail: params.supervisor.email,
    lastDecisionReason:
      cleanReason || 'Respuesta aprobada por administración sin observaciones adicionales.',
    lastEventId: eventId,
    updatedAt: serverTimestamp(),
  });

  batch.set(eventRef, {
    eventId,
    claimId: params.claim.caseNumber,
    executiveId: params.claim.executiveId,
    action: params.decision,
    fromStatus: params.claim.status,
    toStatus: params.decision,
    actorId: params.supervisor.uid,
    actorName: params.supervisor.displayName,
    actorEmail: params.supervisor.email,
    actorRole: params.supervisor.role,
    reason:
      cleanReason || 'Respuesta aprobada por administración sin observaciones adicionales.',
    draftVersion: params.claim.draftVersion,
    draftSnapshot: params.claim.draftResponse,
    createdAt: serverTimestamp(),
  });

  });

  try {
    await commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, claimPath);
  }
}

export function subscribeToAllUsers(
  onData: (users: UserProfile[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'users';
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as UserProfile);
      items.sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function updateUserRoleByAdmin(
  targetUid: string,
  newRole: UserRole,
): Promise<void> {
  const userPath = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}
