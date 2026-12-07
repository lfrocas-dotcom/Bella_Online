import { useRef, useState, type FormEvent } from 'react';
import { createClaimWithAudit, generateCaseNumber } from '../services/claimsService';
import { FIELD_LIMITS, type ClaimAttachment, type UserProfile } from '../types/claims';
import { prepareClaimImages } from '../utils/claimImages';

export function ClaimFormView({profile,onClaimCreated}:{profile:UserProfile;onClaimCreated:(caseNumber:string)=>void}) {
  const [subject,setSubject]=useState('');
  const [description,setDescription]=useState('');
  const [contact,setContact]=useState({name:profile.displayName,phone:'',email:profile.email,address:''});
  const [attachments,setAttachments]=useState<ClaimAttachment[]>([]);
  const [preparing,setPreparing]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const attempt=useRef<{fingerprint:string;caseNumber:string}|null>(null);
  const submit=async(e:FormEvent)=>{
    e.preventDefault(); if(busy||preparing)return; setError('');setBusy(true);
    const cleanedContact=Object.fromEntries(Object.entries(contact).map(([k,v])=>[k,v.trim()])) as typeof contact;
    const fingerprint=JSON.stringify([subject.trim(),description.trim(),cleanedContact,attachments]);
    if(attempt.current?.fingerprint!==fingerprint) attempt.current={fingerprint,caseNumber:generateCaseNumber()};
    try {
      const id=await createClaimWithAudit({subject,description,contact:cleanedContact,attachments,channel:'FORMULARIO_WEB',profile,caseNumber:attempt.current!.caseNumber});
      onClaimCreated(id);
    } catch(err) {setError(err instanceof Error?err.message:'No se pudo registrar el reclamo.');}
    finally {setBusy(false);}
  };
  const inputClass='w-full border border-[#DFD2D7] rounded-lg p-3 text-sm bg-white';
  return <div className="max-w-3xl space-y-6">
    <div><p className="text-xs uppercase tracking-widest text-[#8C3B58] mb-2">Estamos para ayudarte</p><h1 className="font-serif text-3xl font-semibold">Registrar mi reclamo</h1>
      <p className="text-sm text-[#66545C] mt-2">Cuéntanos lo ocurrido. Tu solicitud será derivada al área correspondiente para su revisión y seguimiento.</p></div>
    <form onSubmit={submit} className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-5">
      <p className="text-xs text-[#66545C]">Los campos marcados con * son obligatorios.</p>
      {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
      <fieldset disabled={busy} className="space-y-5 disabled:opacity-70">
        <legend className="font-semibold mb-4">Datos de contacto</legend>
        <div className="grid sm:grid-cols-2 gap-4">
          {([
            ['name','Nombre completo','text',2,100,'name'],['phone','Teléfono','tel',7,30,'tel'],
            ['email','Correo electrónico','email',5,254,'email'],['address','Dirección','text',5,300,'street-address'],
          ] as const).map(([key,label,type,min,max,autocomplete])=><div key={key}>
            <label htmlFor={'contact-'+key} className="block text-sm font-medium mb-2">{label} *</label>
            <input id={'contact-'+key} type={type} autoComplete={autocomplete} required minLength={min} maxLength={max}
              value={contact[key]} onChange={e=>setContact({...contact,[key]:e.target.value})} className={inputClass}/>
          </div>)}
        </div>
        <div><label htmlFor="claim-subject" className="block text-sm font-medium mb-2">Asunto del reclamo *</label>
          <input id="claim-subject" required minLength={FIELD_LIMITS.subjectMin} maxLength={FIELD_LIMITS.subjectMax}
            value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Ej. Mi perfume llegó dañado" className={inputClass}/></div>
        <div><label htmlFor="claim-description" className="block text-sm font-medium mb-2">¿Qué ocurrió? *</label>
          <textarea id="claim-description" required rows={7} minLength={FIELD_LIMITS.descriptionMin} maxLength={FIELD_LIMITS.descriptionMax}
            value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe el problema e incluye tu número de pedido si lo tienes." className={inputClass}/>
          <p className="text-xs text-[#66545C] mt-1">{description.length}/{FIELD_LIMITS.descriptionMax} caracteres</p></div>
        <div>
          <label htmlFor="claim-images" className="block text-sm font-medium mb-2">Imágenes del reclamo (opcional)</label>
          <input id="claim-images" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={preparing} className={inputClass} onChange={async e=>{
            const files=Array.from(e.target.files||[]);e.target.value='';setPreparing(true);setError('');
            try {const images=await prepareClaimImages(files);setAttachments(images);}
            catch(err){setError(err instanceof Error?err.message:'No se pudieron preparar las imágenes.');}
            finally{setPreparing(false);}
          }}/>
          <p className="text-xs text-[#66545C] mt-2">Hasta 3 imágenes JPG, PNG o WebP de 10 MB cada una. Se comprimen antes de enviarse. Seleccionar archivos reemplaza la selección anterior.</p>
          {preparing&&<p role="status" className="text-sm mt-2">Preparando imágenes…</p>}
          <div className="grid grid-cols-3 gap-3 mt-3">{attachments.map((file,i)=><div key={i} className="border rounded-lg p-2 min-w-0">
            <img src={file.dataUrl} alt={file.name} className="h-24 w-full object-contain rounded"/>
            <p className="text-xs truncate mt-1">{file.name}</p>
            <button type="button" onClick={()=>setAttachments(attachments.filter((_,index)=>index!==i))} className="text-xs text-red-800 mt-2">Quitar imagen</button>
          </div>)}</div>
        </div>
        <p className="text-sm bg-[#FAF6F8] rounded-lg p-4">Recibirás el seguimiento y la respuesta de nuestro equipo en el detalle de tu reclamo.</p>
        <button type="submit" disabled={preparing} className="px-5 py-3 rounded-lg bg-[#8C3B58] text-white text-sm font-medium disabled:opacity-50">{busy?'Registrando…':'Registrar reclamo'}</button>
      </fieldset>
      {busy&&<p role="status" className="text-sm text-[#66545C]">Estamos procesando tu solicitud. Puede tardar unos minutos. Si cierras esta pantalla, consulta Mis reclamos antes de volver a registrarla.</p>}
    </form>
  </div>;
}
