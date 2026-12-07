import { useRef, useState, type FormEvent } from 'react';
import { createClaimWithAudit, generateCaseNumber } from '../services/claimsService';
import { FIELD_LIMITS, type ClaimAttachment, type UserProfile } from '../types/claims';
import { prepareClaimImages } from '../utils/claimImages';
import { ImagePlus, LoaderCircle, Trash2, UploadCloud } from 'lucide-react';

export function ClaimFormView({profile,onClaimCreated}:{profile:UserProfile;onClaimCreated:(caseNumber:string)=>void}) {
  const [subject,setSubject]=useState('');
  const [description,setDescription]=useState('');
  const [contact,setContact]=useState({name:profile.displayName,phone:'',email:profile.email,address:''});
  const [attachments,setAttachments]=useState<ClaimAttachment[]>([]);
  const [preparing,setPreparing]=useState(false);
  const [dragging,setDragging]=useState(false);
  const [imageError,setImageError]=useState('');
  const fileInput=useRef<HTMLInputElement>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const attempt=useRef<{fingerprint:string;caseNumber:string}|null>(null);
  const chooseImages=async(files:File[])=>{
    if(busy||preparing||!files.length)return;
    setImageError('');setDragging(false);
    if(attachments.length+files.length>3){setImageError('Puedes adjuntar hasta 3 imágenes. Quita alguna antes de agregar más.');return;}
    setPreparing(true);
    try {const images=await prepareClaimImages(files);setAttachments(previous=>[...previous,...images]);}
    catch(err){setImageError(err instanceof Error?err.message:'No se pudieron preparar las imágenes.');}
    finally{setPreparing(false);}
  };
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
          <h2 id="claim-images-label" className="block text-sm font-medium mb-2">Imágenes del reclamo (opcional)</h2>
          <div className="image-dropzone text-center" role="group" aria-labelledby="claim-images-label" aria-busy={preparing} data-dragging={dragging}
            onDragOver={e=>{e.preventDefault();if(!busy&&!preparing)setDragging(true);}}
            onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setDragging(false);}}
            onDrop={e=>{e.preventDefault();setDragging(false);void chooseImages(Array.from(e.dataTransfer.files));}}>
            <UploadCloud aria-hidden="true" className="w-9 h-9 text-[#8C3B58] mx-auto mb-3"/>
            <p className="font-medium text-sm mb-1">{dragging?'Suelta tus imágenes aquí':'Adjunta fotos para acompañar tu reclamo'}</p>
            <p id="claim-images-help" className="text-xs text-[#66545C] mb-4">Arrástralas a este recuadro o usa el botón.</p>
            <input ref={fileInput} id="claim-images" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={preparing||attachments.length>=3} className="hidden" aria-labelledby="claim-images-label" onChange={e=>{
              const files=Array.from(e.target.files||[]);e.target.value='';void chooseImages(files);
            }}/>
            <button type="button" onClick={()=>fileInput.current?.click()} disabled={preparing||attachments.length>=3} className="upload-button" aria-describedby="claim-images-help">
              {preparing?<LoaderCircle className="w-4 h-4 ui-spinner" aria-hidden="true"/>:<ImagePlus className="w-4 h-4" aria-hidden="true"/>}
              {preparing?'Preparando imágenes…':attachments.length>=3?'Máximo de imágenes alcanzado':attachments.length?'Agregar más imágenes':'Adjuntar imágenes'}
            </button>
            <p role="status" className="text-xs text-[#66545C] mt-3">{attachments.length} de 3 imágenes seleccionadas</p>
          </div>
          <p className="text-xs text-[#66545C] mt-2">JPG, PNG o WebP de hasta 10 MB cada una. Se comprimen antes de enviarse.</p>
          {imageError&&<p role="alert" className="text-sm text-red-800 mt-2">{imageError}</p>}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3">{attachments.map((file,i)=><div key={file.name+i} className="ui-enter border border-[#E7DDE1] rounded-xl p-3 min-w-0 bg-white">
            <img src={file.dataUrl} alt={file.name} className="h-24 w-full object-contain rounded"/>
            <p className="text-xs truncate mt-1">{file.name}</p>
            <button type="button" disabled={preparing} onClick={()=>{setAttachments(attachments.filter((_,index)=>index!==i));setImageError('');}} className="danger-button danger-button--small mt-2" aria-label={'Quitar imagen '+file.name}><Trash2 className="w-3.5 h-3.5" aria-hidden="true"/>Quitar</button>
          </div>)}</div>
        </div>
        <p className="text-sm bg-[#FAF6F8] rounded-lg p-4">Recibirás el seguimiento y la respuesta de nuestro equipo en el detalle de tu reclamo.</p>
        <button type="submit" disabled={preparing} aria-busy={busy} className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#8C3B58] text-white text-sm font-medium disabled:opacity-50">{busy&&<LoaderCircle className="w-4 h-4 ui-spinner" aria-hidden="true"/>}{busy?'Registrando…':'Registrar reclamo'}</button>
      </fieldset>
      {busy&&<p role="status" className="text-sm text-[#66545C]">Estamos procesando tu solicitud. Puede tardar unos minutos. Si cierras esta pantalla, consulta Mis reclamos antes de volver a registrarla.</p>}
    </form>
  </div>;
}
