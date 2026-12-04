import { useEffect, useState } from 'react';
import { subscribeToClaimEvents, submitSupervisorDecision } from '../services/claimsService';
import { useClaimAnalysis } from '../services/analysisService';
import { ACTION_LABELS, FIELD_LIMITS, ROLE_LABELS, type ClaimEventRecord, type ClaimRecord, type UserProfile } from '../types/claims';
import { formatServerTimestamp } from '../utils/formatters';
import { StatusIndicator } from './StatusBadge';
import { ClaimAnalysisPanel } from './ClaimAnalysisPanel';

export function ClaimDetailPanel({claim,profile,onBack}:{claim:ClaimRecord;profile:UserProfile;onBack:()=>void}) {
  const admin=profile.role==='SUPERVISOR';
  const analysis=useClaimAnalysis(claim.caseNumber,admin);
  const [events,setEvents]=useState<ClaimEventRecord[]>([]);
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [eventsError,setEventsError]=useState('');
  const [feedback,setFeedback]=useState('');
  useEffect(()=>{
    setEvents([]);setEventsError('');setError('');setFeedback('');setReason('');
    return subscribeToClaimEvents(claim.caseNumber,profile.uid,profile.role,setEvents,()=>setEventsError('No se pudo cargar el historial.'));
  },[claim.caseNumber,profile.uid,profile.role]);
  const pending=claim.status==='PENDIENTE_APROBACION';
  const visibleEvents=events.filter(evt=>admin||evt.action!=='ANALIZADO_IA');
  const canApprove=admin&&pending&&claim.isAiGenerated&&!analysis.loading&&!analysis.error&&analysis.state?.status==='COMPLETADO';
  const decide=async(decision:'APROBADO'|'RECHAZADO')=>{
    if(busy)return;
    setError('');setFeedback('');
    if(decision==='RECHAZADO'&&reason.trim().length<FIELD_LIMITS.reasonMinOnReturn){setError('Indica un motivo de rechazo de al menos 5 caracteres.');return;}
    setBusy(true);
    try {await submitSupervisorDecision({claim,decision,reason,supervisor:profile});setFeedback(decision==='APROBADO'?'Reclamo aprobado. La respuesta ya está disponible para el usuario.':'Reclamo rechazado con su motivo registrado.');setReason('');}
    catch(err){setError(err instanceof Error?err.message:'No se pudo registrar la decisión.');}
    finally{setBusy(false);}
  };
  return <div className="max-w-5xl space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <button onClick={onBack} className="text-sm text-[#8C3B58]">{admin?'← Volver al listado':'← Volver a mis reclamos'}</button>
      <div className="flex gap-3 items-center"><span className="text-xs font-mono">{claim.caseNumber}</span><StatusIndicator status={claim.status}/></div>
    </div>
    <section className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-4">
      <h1 className="font-serif text-2xl font-semibold">{claim.subject}</h1>
      <p className="text-xs text-[#66545C]">Registrado: {formatServerTimestamp(claim.createdAt)}{admin?' · Usuario: '+claim.executiveName:''}</p>
      <h2 className="text-sm font-semibold">Relato original</h2>
      <p className="whitespace-pre-wrap text-sm bg-[#FAF8F7] rounded-lg p-4">{claim.description}</p>
      {!admin&&pending&&<p role="status" className="text-sm text-[#66545C]">{analysis.running?'Estamos analizando tu reclamo automáticamente.':analysis.state?.status==='ERROR'?'Tu reclamo está guardado. El administrador revisará una incidencia del análisis; no necesitas registrarlo otra vez.':'Tu reclamo está en revisión por el administrador.'}</p>}
      {(claim.status==='RECHAZADO'||claim.status==='DEVUELTO_CORRECCION')&&<div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm">
        <h2 className="font-semibold">{claim.status==='RECHAZADO'?'Motivo del rechazo':'Observación de un caso anterior'}</h2><p className="whitespace-pre-wrap mt-2">{claim.lastDecisionReason}</p>
      </div>}
      {claim.status==='APROBADO'&&!admin&&<div className="rounded-lg bg-green-50 p-4 space-y-2"><h2 className="font-semibold">Respuesta aprobada</h2><p className="text-sm whitespace-pre-wrap">{claim.draftResponse}</p></div>}
    </section>
    {admin&&<>
      <ClaimAnalysisPanel key={claim.caseNumber} claimId={claim.caseNumber} editable={pending} analysis={analysis}/>
      <section className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-4">
        <h2 className="font-semibold">{claim.status==='APROBADO'?'Respuesta aprobada':'Borrador de respuesta'} · Versión {claim.draftVersion}</h2>
        <p className="text-xs text-[#66545C]">{claim.isAiGenerated?'Generado con IA. Requiere decisión del administrador.':'El análisis automático aún no ha generado un borrador.'}</p>
        {claim.isAiGenerated&&<p className="text-sm whitespace-pre-wrap bg-[#FAF6F8] rounded-lg p-4">{claim.draftResponse}</p>}
        {pending&&<div className="space-y-3 border-t pt-4">
          <h3 className="font-semibold">Decisión del administrador</h3>
          <label htmlFor="decision-reason" className="block text-sm">Motivo u observación (obligatorio para rechazar)</label>
          <textarea id="decision-reason" rows={3} maxLength={FIELD_LIMITS.reasonMax} value={reason} onChange={e=>setReason(e.target.value)} className="w-full border border-[#DFD2D7] rounded-lg p-3 text-sm"/>
          <div className="flex gap-3 flex-wrap"><button disabled={busy||!canApprove} onClick={()=>decide('APROBADO')} className="bg-green-700 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50">Aprobar reclamo</button>
            <button disabled={busy} onClick={()=>decide('RECHAZADO')} className="border border-red-300 text-red-800 rounded-lg px-4 py-2 text-sm disabled:opacity-50">Rechazar reclamo</button></div>
          {!canApprove&&<p className="text-xs text-[#66545C]">Para aprobar se requiere un análisis completado y un borrador vigente. Puedes rechazar con un motivo aunque el análisis falle.</p>}
        </div>}
        {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}{feedback&&<p role="status" className="text-sm text-green-800">{feedback}</p>}
      </section>
    </>}
    <section className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-3">
      <h2 className="font-semibold">Historial del reclamo</h2>
      {eventsError&&<p role="alert" className="text-sm text-red-800">{eventsError}</p>}
      <ol className="space-y-3">{visibleEvents.map(evt=><li key={evt.eventId} className="border-t pt-3 text-sm space-y-1">
        <p className="font-medium">{ACTION_LABELS[evt.action]}</p><p className="text-xs text-[#66545C]">{formatServerTimestamp(evt.createdAt)}{admin?' · '+evt.actorName+' · '+ROLE_LABELS[evt.actorRole]:''}</p>
        {admin&&<><p className="text-xs">{evt.reason}</p><p className="text-xs">Versión {evt.draftVersion} · {evt.eventId}</p></>}
      </li>)}</ol>
    </section>
  </div>;
}
