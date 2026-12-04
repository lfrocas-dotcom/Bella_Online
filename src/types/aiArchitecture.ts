import type { ClaimChannel } from './claims';
import type { AnalysisResult } from './analysis';

// Contratos alineados con server/agentes.mjs. La API recibe solo el ID;
// estos datos son construidos por el servidor al leer Firestore.
export type UrgencyLevel = AnalysisResult['clasificacion']['urgencia'];
export type SentimentTone = AnalysisResult['clasificacion']['sentimiento'];
export interface ClassifierAgentInput { description: string }
export type ClassifierAgentOutput = AnalysisResult['clasificacion'];
export interface PolicySearchAgentInput { description: string; classification: ClassifierAgentOutput }
export type PolicySearchAgentOutput = Pick<AnalysisResult, 'solicitudes' | 'cobertura' | 'versionPoliticas'>;
export interface RedactorAgentInput { description: string; classification: ClassifierAgentOutput; policyGuidance: PolicySearchAgentOutput }
export interface RedactorAgentOutput { proposedDraft: string; requiresSupervisorApproval: true; isAiGenerated: true }
export interface BatchClaimImportRecord {
  externalBatchId: string;
  datasetSplit: 'BANCO_100' | 'PRUEBA_12';
  subject: string;
  description: string;
  channel: ClaimChannel;
}
// La pauta de evaluación nunca se envía a los agentes.
export interface IsolatedEvaluationReference {
  externalBatchId: string;
  expectedCategory?: string;
  expectedUrgency?: UrgencyLevel;
  evaluationNotes?: string;
}
