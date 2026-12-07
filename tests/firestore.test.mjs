import { readFileSync } from 'node:fs';
import test, { before, after, beforeEach } from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, writeBatch, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore';

let env;
const projectId='demo-bella-rules';
const claimId='BO-2026-TEST01';
const claim = () => ({ caseNumber:claimId, subject:'Perfume dañado', description:'El perfume llegó roto y ya adjunté una foto.', channel:'FORMULARIO_WEB', status:'PENDIENTE_APROBACION',
  executiveId:'exec', executiveName:'Ejecutivo', executiveEmail:'exec@test.local', draftResponse:'Lamentamos lo ocurrido y revisaremos los antecedentes.', draftVersion:1, isAiGenerated:true, aiSummary:{runId:'run1'},
  lastEventId:'evt_create', lastDecisionAt:null,lastDecisionByUid:null,lastDecisionByName:null,lastDecisionByEmail:null,lastDecisionReason:null,
  createdAt:Timestamp.now(),updatedAt:Timestamp.now() });
before(async()=>{ env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8080,rules:readFileSync('firestore.rules','utf8')}}); });
after(async()=>{await env?.cleanup();});
beforeEach(async()=>{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    for(const [uid,role] of [['exec','EJECUTIVO'],['other','EJECUTIVO'],['sup','SUPERVISOR']]){
      await setDoc(doc(db,'users',uid),{uid,role,email:`${uid}@test.local`,displayName:'Usuario prueba',createdAt:Timestamp.now(),updatedAt:Timestamp.now()});
    }
    await setDoc(doc(db,'claims',claimId),claim());
    await setDoc(doc(db,'claims',claimId,'analysisState','current'),{status:'COMPLETADO',runId:'run1'});
  });
});
const dbAs=uid=>env.authenticatedContext(uid,{email:`${uid}@test.local`,email_verified:true}).firestore();

for(const collection of ['messages','attachments'])test(`${collection}: privacidad del caso y escrituras solo en servidor`,async()=>{
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'claims',claimId,collection,'sample'),{text:'Privado',dataUrl:'evidencia'}));
  for(const uid of ['exec','sup'])await assertSucceeds(getDoc(doc(dbAs(uid),'claims',claimId,collection,'sample')));
  await assertFails(getDoc(doc(dbAs('other'),'claims',claimId,collection,'sample')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'claims',claimId,collection,'sample')));
  for(const uid of ['exec','sup'])await assertFails(setDoc(doc(dbAs(uid),'claims',claimId,collection,'fake'),{text:'Falsificado'}));
});

test('aprueba respuesta editada en servidor con contacto y adjuntos sin alterar esos datos',async()=>{
  const edited='Respuesta revisada y ajustada por el administrador para este cliente.';
  await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'claims',claimId),{draftResponse:edited,draftVersion:2,contact:{name:'Cliente',phone:'912345678',email:'cliente@example.com',address:'Calle 123'},attachments:[{id:'image',name:'foto.jpg',mime:'image/jpeg',size:100}]}));
  await assertSucceeds(decide(dbAs('sup'),{snapshot:edited,version:2}));
});
async function decide(db,{snapshot='Lamentamos lo ocurrido y revisaremos los antecedentes.',version=1,decision='APROBADO',reason='Revisado'}={}){
  const b=writeBatch(db), eventId='evt_decision';
  b.update(doc(db,'claims',claimId),{status:decision,lastDecisionAt:serverTimestamp(),lastDecisionByUid:'sup',lastDecisionByName:'Supervisor',lastDecisionByEmail:'sup@test.local',lastDecisionReason:reason,lastEventId:eventId,updatedAt:serverTimestamp()});
  b.set(doc(db,'claims',claimId,'events',eventId),{eventId,claimId,executiveId:'exec',action:decision,fromStatus:'PENDIENTE_APROBACION',toStatus:decision,actorId:'sup',actorName:'Supervisor',actorEmail:'sup@test.local',actorRole:'SUPERVISOR',reason,draftVersion:version,draftSnapshot:snapshot,createdAt:serverTimestamp()});
  return b.commit();
}
test('propietario y supervisor pueden leer; otro ejecutivo no',async()=>{
  await assertSucceeds(getDoc(doc(dbAs('exec'),'claims',claimId)));
  await assertSucceeds(getDoc(doc(dbAs('sup'),'claims',claimId)));
  await assertFails(getDoc(doc(dbAs('other'),'claims',claimId)));
});
test('cliente no puede falsificar análisis ni promoverse',async()=>{
  const db=dbAs('exec');
  await assertFails(setDoc(doc(db,'claims',claimId,'analysisRuns','fake'),{status:'COMPLETADO'}));
  await assertFails(setDoc(doc(db,'claims',claimId,'analysisState','current'),{status:'COMPLETADO'}));
  await assertFails(updateDoc(doc(db,'claims',claimId),{isAiGenerated:true,updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(doc(db,'users','exec'),{role:'SUPERVISOR',updatedAt:serverTimestamp()}));
});
test('supervisor aprueba con evento que refleja exactamente el borrador',async()=>{await assertSucceeds(decide(dbAs('sup')));});
test('rechaza aprobación con snapshot o versión distintos',async()=>{
  await assertFails(decide(dbAs('sup'),{snapshot:'Una respuesta distinta que no corresponde al caso.'}));
  await assertFails(decide(dbAs('sup'),{version:2}));
});
test('puede aprobar un borrador IA con metadatos escritos por servidor',async()=>{
  await env.withSecurityRulesDisabled(async ctx=>{
    await updateDoc(doc(ctx.firestore(),'claims',claimId),{isAiGenerated:true,aiSummary:{runId:'run1',categoria:'Producto dañado'}});
    await setDoc(doc(ctx.firestore(),'claims',claimId,'analysisState','current'),{status:'COMPLETADO',runId:'run1'});
  });
  await assertSucceeds(decide(dbAs('sup')));
});
for(const status of ['EN_CURSO','ERROR']) test(`no aprueba un borrador cuando análisis está ${status}`,async()=>{
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'claims',claimId,'analysisState','current'),{status}));
  await assertFails(decide(dbAs('sup')));
});
test('análisis heredan el aislamiento del expediente',async()=>{
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'claims',claimId,'analysisRuns','run1'),{status:'ERROR'}));
  await assertFails(getDoc(doc(dbAs('exec'),'claims',claimId,'analysisRuns','run1')));
  await assertSucceeds(getDoc(doc(dbAs('sup'),'claims',claimId,'analysisRuns','run1')));
  await assertFails(getDoc(doc(dbAs('other'),'claims',claimId,'analysisRuns','run1')));
});

test('usuario no puede aprobar, rechazar ni editar borradores',async()=>{
  await assertFails(decide(dbAs('exec')));
  await assertFails(decide(dbAs('exec'),{decision:'RECHAZADO',reason:'No autorizado'}));
  await assertFails(updateDoc(doc(dbAs('exec'),'claims',claimId),{draftResponse:'Un texto modificado por el usuario.',updatedAt:serverTimestamp()}));
});
test('solo se registra por API y no por escritura directa',async()=>{
  await assertFails(setDoc(doc(dbAs('exec'),'claims','BO-2026-NEW123'),{...claim(),caseNumber:'BO-2026-NEW123'}));
});
test('administrador rechaza con motivo; no permite decisiones posteriores',async()=>{
  await assertFails(decide(dbAs('sup'),{decision:'RECHAZADO',reason:''}));
  await assertSucceeds(decide(dbAs('sup'),{decision:'RECHAZADO',reason:'No corresponde a una compra verificable.'}));
  await assertFails(decide(dbAs('sup')));
});
test('se puede rechazar aunque la IA falle, pero no aprobar sin resultado',async()=>{
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'claims',claimId,'analysisState','current'),{status:'ERROR'}));
  await assertFails(decide(dbAs('sup')));
  await assertSucceeds(decide(dbAs('sup'),{decision:'RECHAZADO',reason:'Revisado manualmente por administración.'}));
});
test('no aprueba el texto inicial sin resultado de IA',async()=>{
  await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),'claims',claimId),{isAiGenerated:false}));
  await assertFails(decide(dbAs('sup')));
});
