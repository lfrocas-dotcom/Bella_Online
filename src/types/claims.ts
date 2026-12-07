import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'EJECUTIVO' | 'SUPERVISOR';
// Se conservan los identificadores para poder abrir los perfiles ya registrados.
export const ROLE_LABELS: Record<UserRole, string> = { EJECUTIVO:'Usuario', SUPERVISOR:'Administrador' };

export type ClaimChannel = 'CORREO_ELECTRONICO' | 'FORMULARIO_WEB';

export type ClaimStatus =
  | 'PENDIENTE_APROBACION'
  | 'APROBADO'
  | 'RECHAZADO'
  | 'DEVUELTO_CORRECCION';

export type ClaimAction =
  | 'BORRADOR_EDITADO'
  | 'ANALIZADO_IA'
  | 'CREADO'
  | 'RECHAZADO'
  | 'APROBADO'
  | 'DEVUELTO_CORRECCION'
  | 'REENVIADO_CORRECCION';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ClaimRecord {
  contact?: ClaimContact;
  attachments?: Omit<ClaimAttachment,'dataUrl'>[];
  deleting?: boolean;
  caseNumber: string;
  subject: string;
  description: string;
  channel: ClaimChannel;
  status: ClaimStatus;
  executiveId: string;
  executiveName: string;
  executiveEmail: string;
  draftResponse: string;
  draftVersion: number;
  isAiGenerated: boolean;
  aiSummary?: {
    runId: string;
    sourceVersion: string;
    categoria: string;
    urgencia: 'Alta' | 'Media' | 'Baja';
    cobertura: 'APLICABLE' | 'PARCIAL' | 'SIN_CRITERIO';
    versionPoliticas: string;
  };
  lastEventId: string;
  lastDecisionAt: Timestamp | null;
  lastDecisionByUid: string | null;
  lastDecisionByName: string | null;
  lastDecisionByEmail: string | null;
  lastDecisionReason: string | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ClaimEventRecord {
  eventId: string;
  claimId: string;
  executiveId: string;
  action: ClaimAction;
  fromStatus: ClaimStatus | null;
  toStatus: ClaimStatus;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: UserRole;
  reason: string;
  draftVersion: number;
  draftSnapshot: string;
  createdAt: Timestamp | null;
}

export interface DashboardIndicators {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

/**
 * Constantes de validación sincronizadas con firebase-blueprint.json y firestore.rules.
 */
export const FIELD_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  displayNameMin: 2,
  displayNameMax: 100,
  subjectMin: 5,
  subjectMax: 160,
  descriptionMin: 15,
  descriptionMax: 5000,
  draftMin: 20,
  draftMax: 8000,
  reasonMinOnReturn: 5,
  reasonMax: 2000,
} as const;

export const CHANNEL_LABELS: Record<ClaimChannel, string> = {
  CORREO_ELECTRONICO: 'Correo electrónico',
  FORMULARIO_WEB: 'Formulario web',
};

export const STATUS_LABELS: Record<ClaimStatus, string> = {
  PENDIENTE_APROBACION: 'Pendiente de aprobación',
  APROBADO: 'Aprobado',
  RECHAZADO: 'Rechazado',
  DEVUELTO_CORRECCION: 'Devuelto para corrección',
};

export const ACTION_LABELS: Record<ClaimAction, string> = {
  BORRADOR_EDITADO: 'Respuesta editada por administración',
  ANALIZADO_IA: 'Borrador generado por IA',
  CREADO: 'Reclamo registrado',
  APROBADO: 'Borrador aprobado',
  RECHAZADO: 'Reclamo rechazado',
  DEVUELTO_CORRECCION: 'Devuelto para corrección',
  REENVIADO_CORRECCION: 'Borrador corregido y reenviado',
};

export interface ClaimContact { name:string; phone:string; email:string; address:string }
export interface ClaimAttachment { id?:string; name:string; dataUrl:string; mime?:string; size?:number }
export interface ClaimMessage { messageId:string; text:string; senderId:string; senderName:string; senderRole:UserRole; createdAt:Timestamp|null }
