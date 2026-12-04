import type { Timestamp } from 'firebase/firestore';

export type AnalysisStatus = 'EN_CURSO' | 'COMPLETADO' | 'ERROR' | 'DESACTUALIZADO';
export interface AnalysisResult {
  clasificacion: {
    categoria: string;
    urgencia: 'Alta' | 'Media' | 'Baja';
    sentimiento: 'Neutro' | 'Molesto' | 'Muy enojado';
    evidencia: string;
  };
  solicitudes: { motivo: string; id: string | null; cita: string | null; faltantes: string[]; condiciones: {id: string; cita: string}[] }[];
  cobertura: 'APLICABLE' | 'PARCIAL' | 'SIN_CRITERIO';
  borrador: string;
  versionPoliticas: string;
}
export interface AnalysisState {
  runId: string;
  status: AnalysisStatus;
  stage?: 'clasificacion' | 'politicas' | 'redaccion';
  leaseUntil: number;
  startedAt: Timestamp | null;
  completedAt?: Timestamp | null;
}
export interface AnalysisRun extends AnalysisState {
  actorName: string;
  versionPoliticas: string;
  sourceVersion: string;
  result?: AnalysisResult;
  error?: {code: string; message: string};
  stages: Partial<Record<'clasificacion' | 'politicas' | 'redaccion', {output: unknown; completedAt: Timestamp}>>;
}
