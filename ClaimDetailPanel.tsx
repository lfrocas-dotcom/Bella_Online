import { useEffect, useState } from 'react';
import { deleteClaim, saveClaimDraft, subscribeToClaimEvents, submitSupervisorDecision } from '../services/claimsService';
import { ClaimConversation, ClaimImages } from './ClaimFollowup';
import { useClaimAnalysis } from '../services/analysisService';
import { ACTION_LABELS, FIELD_LIMITS, ROLE_LABELS, type ClaimEventRecord, type ClaimRecord, type UserProfile } from '../types/claims';
import { formatServerTimestamp } from '../utils/formatters';
import { StatusIndicator } from './StatusBadge';
import { ClaimAnalysisPanel } from './ClaimAnalysisPanel';
import { LoaderCircle, Trash2, TriangleAlert } from 'lucide-react';

export function ClaimDetailPanel({claim,profile,onBack}:{claim:ClaimRecord;profile:UserProfile;onBack:()=>void}) {
  const admin=profile.role==='SUPERVISOR';
  const analysis=useClaimAnalysis(claim.caseNumber,admin);
  const [events,setEvents]=useState<ClaimEventRecord[]>([]);
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [eventsError,setEventsError]=useState('');
  const [feedback,setFeedback]=useState('');
  const [draft,setDraft]=useState(claim.draftResponse);
  const [editing,setEditing]=useState(false);
  const [editBaseline,setEditBaseline]=useState(claim);
  const [confirmDelete,setConfirmDelete]=useState(false);
  useEffect(()=>{if(!editing)setDraft(claim.draftResponse);},[claim.draftResponse,editing]);
  useEffect(()=>{
    setEvents([]);setEventsError('');setError('');setFeedback('');setReason('');
    return subscribeToClaimEvents(claim.caseNumber,profile.uid,profile.role,setEvents,()=>setEventsError('No se pudo cargar el historial.'));
  },[claim.caseNumber,profile.uid,profile.role]);
  const pending=claim.status==='PENDIENTE_APROBACION';
  const visibleEvents=events.filter(evt=>admin||!['ANALIZADO_IA','BORRADOR_EDITADO'].includes(evt.action));
  const canApprove=admin&&pending&&claim.isAiGenerated&&!analysis.loading&&!analysis.error&&analysis.state?.status==='COMPLETADO';
  const decide=async(decision:'APROBADO'|'RECHAZADO')=>{
    if(busy)return;
    if(editing){setError('Guarda o cancela los cambios de la respuesta antes de decidir.');return;}
    setError('');setFeedback('');
    if(decision==='RECHAZADO'&&reason.trim().length<FIELD_LIMITS.reasonMinOnReturn){setError('Indica un motivo de rechazo de al menos 5 caracteres.');return;}
    setBusy(true);
    try {await submitSupervisorDecision({claim,decision,reason,supervisor:profile});setFeedback(decision==='APROBADO'?'Reclamo aprobado. La respuesta ya está disponible para el usuario.':'Reclamo rechazado con su motivo registrado.');setReason('');}
    catch(err){setError(err instanceof Error?err.message:'No se pudo registrar la decisión.');}
    finally{setBusy(false);}
  };
  const saveDraft=async()=>{
    if(busy)return;setBusy(true);setError('');setFeedback('');
    try{await saveClaimDraft(editBaseline,draft);setEditing(false);setFeedback('Respuesta guardada. Revísala y aprueba el reclamo para enviarla al cliente.');}
    catch(err){setError(err instanceof Error?err.message:'No se pudo guardar la respuesta.');}
    finally{setBusy(false);}
  };
  const remove=async()=>{
    if(busy)return;setBusy(true);setError('');
    try{await deleteClaim(claim.caseNumber);onBack();}
    catch(err){setError(err instanceof Error?err.message:'No se pudo eliminar el reclamo.');setBusy(false);}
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
      {!admin&&pending&&<p role="status" className="text-sm text-[#66545C]">Tu reclamo fue derivado al área correspondiente para su revisión. Puedes consultar y aportar antecedentes en el seguimiento.</p>}
      {claim.contact&&<div className="border-t pt-4"><h2 className="text-sm font-semibold mb-3">Datos de contacto</h2><dl className="grid sm:grid-cols-2 gap-3 text-sm">
        {Object.entries({'Nombre':claim.contact.name,'Teléfono':claim.contact.phone,'Correo electrónico':claim.contact.email,'Dirección':claim.contact.address}).map(([label,value])=><div key={label}><dt className="text-xs text-[#66545C]">{label}</dt><dd className="break-words">{value}</dd></div>)}
      </dl></div>}
      {(claim.status==='RECHAZADO'||claim.status==='DEVUELTO_CORRECCION')&&<div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm">
        <h2 className="font-semibold">{claim.status==='RECHAZADO'?'Motivo del rechazo':'Observación de un caso anterior'}</h2><p className="whitespace-pre-wrap mt-2">{claim.lastDecisionReason}</p>
      </div>}
      {claim.status==='APROBADO'&&!admin&&<div className="rounded-lg bg-green-50 p-4 space-y-2"><h2 className="font-semibold">Respuesta aprobada</h2><p className="text-sm whitespace-pre-wrap">{claim.draftResponse}</p></div>}
    </section>
    <ClaimImages key={'images-'+claim.caseNumber} claim={claim}/>
    {admin&&<>
      <ClaimAnalysisPanel key={claim.caseNumber} claimId={claim.caseNumber} editable={pending} analysis={analysis}/>
      <section className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-4">
        <h2 className="font-semibold">{claim.status==='APROBADO'?'Respuesta aprobada':'Borrador de respuesta'} · Versión {claim.draftVersion}</h2>
        <p className="text-xs text-[#66545C]">{claim.isAiGenerated?'Generado con IA. Requiere decisión del administrador.':'El análisis automático aún no ha generado un borrador.'}</p>
        {claim.isAiGenerated&&(editing?<div className="space-y-3">
          <label htmlFor="draft-response" className="block text-sm font-medium">Editar respuesta al cliente</label>
          <textarea id="draft-response" value={draft} onChange={e=>setDraft(e.target.value)} disabled={busy} rows={12} maxLength={FIELD_LIMITS.draftMax} className="w-full border border-[#DFD2D7] rounded-lg p-3 text-sm"/>
          <p className="text-xs text-[#66545C]">{draft.trim().length}/{FIELD_LIMITS.draftMax} caracteres. Guardar no envía la respuesta: luego debes aprobarla.</p>
          <div className="flex gap-3"><button disabled={busy||draft.trim().length<FIELD_LIMITS.draftMin} onClick={saveDraft} className="bg-[#8C3B58] text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50">{busy?'Guardando…':'Guardar respuesta'}</button>
            <button disabled={busy} onClick={()=>{setEditing(false);setError('');}} className="border rounded-lg px-4 py-2 text-sm">Cancelar edición</button></div>
        </div>:<><p className="text-sm whitespace-pre-wrap bg-[#FAF6F8] rounded-lg p-4">{claim.draftResponse}</p>
          {pending&&<button disabled={busy||!canApprove} onClick={()=>{setDraft(claim.draftResponse);setEditBaseline(claim);setEditing(true);setFeedback('');}} className="border border-[#8C3B58] text-[#8C3B58] rounded-lg px-4 py-2 text-sm disabled:opacity-50">Editar respuesta antes de aprobar</button>}</>)}
        {pending&&<div className="space-y-3 border-t pt-4">
          <h3 className="font-semibold">Decisión del administrador</h3>
          <label htmlFor="decision-reason" className="block text-sm">Motivo u observación (obligatorio para rechazar)</label>
          <textarea id="decision-reason" rows={3} maxLength={FIELD_LIMITS.reasonMax} value={reason} onChange={e=>setReason(e.target.value)} className="w-full border border-[#DFD2D7] rounded-lg p-3 text-sm"/>
          <div className="flex gap-3 flex-wrap"><button disabled={busy||!canApprove||editing} onClick={()=>decide('APROBADO')} className="bg-green-700 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50">Aprobar y enviar respuesta</button>
            <button disabled={busy||editing} onClick={()=>decide('RECHAZADO')} className="border border-red-300 text-red-800 rounded-lg px-4 py-2 text-sm disabled:opacity-50">Rechazar reclamo</button></div>
          {!canApprove&&<p className="text-xs text-[#66545C]">Para aprobar se requiere un análisis completado y un borrador vigente. Puedes rechazar con un motivo aunque el análisis falle.</p>}
        </div>}
        {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}{feedback&&<p role="status" className="text-sm text-green-800">{feedback}</p>}
      </section>
    </>}
    <ClaimConversation key={'conversation-'+claim.caseNumber} claimId={claim.caseNumber} profile={profile}/>
    <section className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-3">
      <h2 className="font-semibold">Historial del reclamo</h2>
      {eventsError&&<p role="alert" className="text-sm text-red-800">{eventsError}</p>}
      <ol className="space-y-3">{visibleEvents.map(evt=><li key={evt.eventId} className="border-t pt-3 text-sm space-y-1">
        <p className="font-medium">{!admin&&evt.action==='APROBADO'?'Respuesta enviada':ACTION_LABELS[evt.action]}</p><p className="text-xs text-[#66545C]">{formatServerTimestamp(evt.createdAt)}{admin?' · '+evt.actorName+' · '+ROLE_LABELS[evt.actorRole]:''}</p>
        {admin&&<><p className="text-xs">{evt.reason}</p><p className="text-xs">Versión {evt.draftVersion} · {evt.eventId}</p></>}
      </li>)}</ol>
    </section>
    <section className="border border-red-200 bg-white rounded-xl p-6 space-y-3">
      {confirmDelete?<div className="ui-enter space-y-3"><h2 className="font-semibold text-red-900 flex items-center gap-2"><TriangleAlert className="w-5 h-5" aria-hidden="true"/>¿Eliminar este reclamo definitivamente?</h2>
        <p className="text-sm text-[#66545C]">Se eliminarán el reclamo, sus imágenes, mensajes e historial. Esta acción no se puede deshacer.</p>
        <div className="flex flex-wrap gap-3"><button disabled={busy} onClick={remove} aria-busy={busy} className="inline-flex items-center gap-2 bg-red-700 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50">{busy?<LoaderCircle className="w-4 h-4 ui-spinner" aria-hidden="true"/>:<Trash2 className="w-4 h-4" aria-hidden="true"/>}{busy?'Eliminando…':'Sí, eliminar reclamo'}</button>
          <button disabled={busy} onClick={()=>setConfirmDelete(false)} className="border rounded-lg px-4 py-2 text-sm">Cancelar</button></div></div>
        :<div className="flex flex-wrap items-center gap-3"><button disabled={busy||editing} title="Eliminar definitivamente este reclamo y su seguimiento" onClick={()=>{setConfirmDelete(true);setError('');}} className="danger-button"><Trash2 className="w-4 h-4" aria-hidden="true"/>Eliminar reclamo</button>
          <p className="text-xs text-[#66545C]">Se pedirá confirmación antes de eliminarlo.</p></div>}
      {!admin&&error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
    </section>
  </div>;
}
