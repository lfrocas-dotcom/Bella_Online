import { useRef, useState, type FormEvent } from 'react';
import { createClaimWithAudit, generateCaseNumber } from '../services/claimsService';
import { FIELD_LIMITS, type UserProfile } from '../types/claims';

export function ClaimFormView({profile,onClaimCreated}:{profile:UserProfile;onClaimCreated:(caseNumber:string)=>void}) {
  const [subject,setSubject]=useState('');
  const [description,setDescription]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const attempt=useRef<{fingerprint:string;caseNumber:string}|null>(null);
  const submit=async(e:FormEvent)=>{
    e.preventDefault(); if(busy)return; setError(''); setBusy(true);
    const fingerprint=JSON.stringify([subject.trim(),description.trim()]);
    if(attempt.current?.fingerprint!==fingerprint) attempt.current={fingerprint,caseNumber:generateCaseNumber()};
    try {
      const id=await createClaimWithAudit({subject,description,channel:'FORMULARIO_WEB',profile,caseNumber:attempt.current!.caseNumber});
      onClaimCreated(id);
    } catch(err) {setError(err instanceof Error?err.message:'No se pudo registrar el reclamo.');}
    finally {setBusy(false);}
  };
  return <div className="max-w-3xl space-y-6">
    <div><h1 className="font-serif text-3xl font-semibold">Registrar mi reclamo</h1>
      <p className="text-sm text-[#66545C] mt-2">Cuéntanos lo ocurrido. Analizaremos tu solicitud automáticamente y un administrador revisará la respuesta.</p></div>
    <form onSubmit={submit} className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-5">
      <p className="text-sm">Registrado por <strong>{profile.displayName}</strong> · {profile.email}</p>
      {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
      <fieldset disabled={busy} className="space-y-5 disabled:opacity-70">
        <div><label htmlFor="claim-subject" className="block text-sm font-medium mb-2">Asunto del reclamo</label>
          <input id="claim-subject" required minLength={FIELD_LIMITS.subjectMin} maxLength={FIELD_LIMITS.subjectMax}
            value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Ej. Mi perfume llegó dañado"
            className="w-full border border-[#DFD2D7] rounded-lg p-3 text-sm"/></div>
        <div><label htmlFor="claim-description" className="block text-sm font-medium mb-2">¿Qué ocurrió?</label>
          <textarea id="claim-description" required rows={7} minLength={FIELD_LIMITS.descriptionMin} maxLength={FIELD_LIMITS.descriptionMax}
            value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe el problema e incluye tu número de pedido si lo tienes."
            className="w-full border border-[#DFD2D7] rounded-lg p-3 text-sm"/>
          <p className="text-xs text-[#66545C] mt-1">{description.length}/{FIELD_LIMITS.descriptionMax} caracteres</p></div>
        <p className="text-sm bg-[#FAF6F8] rounded-lg p-4">Al registrar tu reclamo se iniciará el análisis con IA. La decisión final será del administrador.</p>
        <button type="submit" className="px-5 py-3 rounded-lg bg-[#8C3B58] text-white text-sm font-medium">
          {busy?'Registrando y analizando…':'Registrar reclamo'}
        </button>
      </fieldset>
      {busy&&<p role="status" className="text-sm text-[#66545C]">Estamos procesando tu solicitud. Puede tardar hasta unos minutos. Si cierras esta pantalla, consulta Mis reclamos antes de volver a registrarla.</p>}
    </form>
  </div>;
}
