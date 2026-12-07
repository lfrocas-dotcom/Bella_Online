import { useEffect, useRef, useState, type FormEvent } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { generateEventId, sendClaimMessage, subscribeToClaimMessages } from '../services/claimsService';
import type { ClaimAttachment, ClaimMessage, ClaimRecord, UserProfile } from '../types/claims';
import { formatServerTimestamp } from '../utils/formatters';
import { Images, LoaderCircle, Send } from 'lucide-react';

export function ClaimImages({claim}:{claim:ClaimRecord}) {
  const [images,setImages]=useState<ClaimAttachment[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [expanded,setExpanded]=useState<ClaimAttachment|null>(null);
  const imageDialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=imageDialog.current;
    if(!expanded||!dialog)return;
    dialog.showModal();
    return ()=>dialog.close();
  },[expanded]);
  const load=async()=>{
    setLoading(true);setError('');
    try {
      const snapshot=await getDocs(collection(db,'claims',claim.caseNumber,'attachments'));
      setImages(snapshot.docs.map(item=>item.data() as ClaimAttachment));
    } catch {setError('No se pudieron cargar las imágenes. Vuelve a intentarlo.');}
    finally{setLoading(false);}
  };
  if(!claim.attachments?.length)return null;
  return <section className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-4">
    <div className="flex flex-wrap justify-between gap-3 items-center"><h2 className="font-semibold">Imágenes adjuntas ({claim.attachments.length})</h2>
      {!images.length&&<button disabled={loading} onClick={load} className="upload-button" aria-busy={loading}>{loading?<LoaderCircle className="w-4 h-4 ui-spinner" aria-hidden="true"/>:<Images className="w-4 h-4" aria-hidden="true"/>}{loading?'Cargando…':'Ver imágenes'}</button>}</div>
    {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{images.map((image,i)=><button key={image.id||i} title="Ampliar imagen" onClick={()=>setExpanded(image)} className="border rounded-lg p-2 text-left hover:bg-[#FAF6F8]">
      <img src={image.dataUrl} alt={image.name} className="h-36 w-full object-contain"/><span className="block truncate text-xs mt-2">{image.name}</span>
    </button>)}</div>
    {expanded&&<dialog ref={imageDialog} aria-label="Vista ampliada de imagen" onCancel={e=>{e.preventDefault();setExpanded(null);}}
      onClick={e=>{if(e.target===e.currentTarget){const rect=e.currentTarget.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)setExpanded(null);}}}
      className="ui-enter fixed inset-0 z-50 m-auto w-[min(94vw,900px)] max-h-[90vh] overflow-auto rounded-xl border p-4 shadow-2xl bg-white">
      <button autoFocus onClick={()=>setExpanded(null)} className="block ml-auto text-sm text-[#8C3B58] mb-3">Cerrar imagen</button>
      <img src={expanded.dataUrl} alt={expanded.name} className="max-h-[72vh] object-contain mx-auto"/>
    </dialog>}
  </section>;
}

export function ClaimConversation({claimId,profile}:{claimId:string;profile:UserProfile}) {
  const [messages,setMessages]=useState<ClaimMessage[]>([]);
  const [text,setText]=useState('');
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [readError,setReadError]=useState('');
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  const attempt=useRef<{text:string;id:string}|null>(null);
  useEffect(()=>subscribeToClaimMessages(claimId,items=>{setMessages(items);setLoading(false);setReadError('');},()=>{
    setReadError('No se pudo cargar el seguimiento.');setLoading(false);
  }),[claimId]);
  const submit=async(e:FormEvent)=>{
    e.preventDefault();if(busy||!text.trim())return;
    const clean=text.trim();setBusy(true);setError('');setFeedback('');
    if(attempt.current?.text!==clean)attempt.current={text:clean,id:generateEventId('msg')};
    try {await sendClaimMessage(claimId,clean,attempt.current!.id);setText('');attempt.current=null;setFeedback('Mensaje enviado.');}
    catch(err){setError(err instanceof Error?err.message:'No se pudo enviar el mensaje.');}
    finally{setBusy(false);}
  };
  return <section className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-4">
    <div><h2 className="font-semibold">Seguimiento del reclamo</h2><p className="text-xs text-[#66545C] mt-1">Conversa con {profile.role==='SUPERVISOR'?'el cliente':'el equipo de atención'} sobre este caso. Los mensajes se guardan aquí.</p></div>
    {readError&&<p role="alert" className="text-sm text-red-800">{readError}</p>}
    {loading?<p className="text-sm text-[#66545C]">Cargando mensajes…</p>:!messages.length&&!readError?<p className="text-sm text-[#66545C]">Aún no hay mensajes. Puedes enviar antecedentes o consultar el estado de tu reclamo.</p>:null}
    <ol aria-label="Mensajes del reclamo" className="space-y-3 max-h-96 overflow-y-auto pr-1">{messages.map(message=><li key={message.messageId}
      className={`rounded-xl p-4 max-w-[94%] ${message.senderId===profile.uid?'ml-auto bg-[#FAF0F4]':'mr-auto bg-[#F5F5F4]'}`}>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-[#66545C]"><strong>{message.senderRole==='SUPERVISOR'?'Equipo de atención':message.senderName}</strong><span>{formatServerTimestamp(message.createdAt)}</span></div>
      <p className="text-sm whitespace-pre-wrap break-words mt-2">{message.text}</p>
    </li>)}</ol>
    <form onSubmit={submit} className="space-y-3 border-t pt-4">
      <label htmlFor="claim-message" className="block text-sm font-medium">Nuevo mensaje</label>
      <textarea id="claim-message" required maxLength={2000} rows={3} disabled={busy} value={text} onChange={e=>setText(e.target.value)}
        onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!busy&&text.trim()&&!readError){e.preventDefault();e.currentTarget.form?.requestSubmit();}}}
        className="w-full border border-[#DFD2D7] rounded-lg p-3 text-sm" placeholder="Escribe tu mensaje sobre este reclamo…" aria-describedby="message-shortcut"/>
      <div className="flex flex-wrap items-center justify-between gap-3"><span id="message-shortcut" className="text-xs text-[#66545C]">{text.length}/2000 · Ctrl + Enter para enviar</span><button disabled={busy||!text.trim()||!!readError} aria-busy={busy} className="inline-flex items-center gap-2 bg-[#8C3B58] text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50">{busy?<LoaderCircle className="w-4 h-4 ui-spinner" aria-hidden="true"/>:<Send className="w-4 h-4" aria-hidden="true"/>}{busy?'Enviando…':'Enviar mensaje'}</button></div>
      {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}{feedback&&<p role="status" className="text-sm text-green-800">{feedback}</p>}
    </form>
  </section>;
}
