import test from 'node:test';
import assert from 'node:assert/strict';
import { createClaimFollowupService } from './claim-followup.mjs';

const owner={uid:'owner',displayName:'Cliente',email:'cliente@example.com',role:'EJECUTIVO'};
const admin={uid:'admin',displayName:'Administrador',email:'admin@example.com',role:'SUPERVISOR'};
function setup() {
  const docs=new Map([
    ['claims/case',{executiveId:'owner',status:'PENDIENTE_APROBACION',draftResponse:'Esta es una respuesta inicial para el cliente.',draftVersion:2,lastEventId:'evt_ai',isAiGenerated:true,aiSummary:{runId:'run'}}],
    ['claims/case/analysisState/current',{status:'COMPLETADO',runId:'run'}],
  ]);
  const ref=path=>({path,collection:name=>({doc:id=>ref(`${path}/${name}/${id}`)})});
  let queue=Promise.resolve();
  const db={doc:ref,async recursiveDelete(r){for(const path of docs.keys())if(path===r.path||path.startsWith(r.path+'/'))docs.delete(path);},runTransaction(fn){
    const job=queue.then(async()=>{
      const writes=[];
      const result=await fn({get:async r=>{assert.equal(writes.length,0);return{exists:docs.has(r.path),data:()=>structuredClone(docs.get(r.path))};},set:(r,d)=>writes.push(['set',r.path,d]),update:(r,d)=>writes.push(['update',r.path,d])});
      for(const [kind,path,data] of writes)docs.set(path,kind==='set'?data:{...docs.get(path),...data});
      return result;
    });queue=job.catch(()=>{});return job;
  }};
  return {docs,service:createClaimFollowupService({db,timestamp:()=>123})};
}

test('conversación privada, autor calculado en servidor y reintentos sin duplicados',async()=>{
  const {service,docs}=setup();
  const input={messageId:'msg_one',text:'Adjunto antecedentes del pedido.'};
  await service.message('case',input,owner);await service.message('case',input,owner);
  await service.message('case',{messageId:'msg_two',text:'Gracias, estamos revisando su caso.'},admin);
  assert.equal([...docs.keys()].filter(k=>k.includes('/messages/')).length,2);
  assert.equal(docs.get('claims/case/messages/msg_one').senderId,'owner');
  await assert.rejects(service.message('case',{...input,messageId:'msg_3'},{...owner,uid:'other'}),{status:403});
  await assert.rejects(service.message('case',{...input,senderId:'admin'},owner),{status:400});
  await assert.rejects(service.message('case',{...input,text:'Otro contenido'},owner),{status:409});
});

test('edición solo administrativa, conserva IA y auditoría y rechaza versiones concurrentes',async()=>{
  const {service,docs}=setup();
  const input={text:'Respuesta ajustada por administración para resolver este reclamo.',draftVersion:2,lastEventId:'evt_ai'};
  await assert.rejects(service.draft('case',input,owner),{status:403});
  await service.draft('case',input,admin);
  const claim=docs.get('claims/case');assert.equal(claim.draftResponse,input.text);assert.equal(claim.draftVersion,3);assert.equal(claim.status,'PENDIENTE_APROBACION');assert.equal(claim.aiSummary.runId,'run');
  assert.equal(docs.get('claims/case/events/'+claim.lastEventId).draftSnapshot,input.text);
  await assert.rejects(service.draft('case',input,admin),{status:409});
});

test('no edita respuestas finales ni análisis incompletos',async()=>{
  const {service,docs}=setup();const input={text:'Respuesta de prueba con suficientes caracteres.',draftVersion:2,lastEventId:'evt_ai'};
  docs.get('claims/case/analysisState/current').status='EN_CURSO';await assert.rejects(service.draft('case',input,admin),{status:409});
  docs.get('claims/case/analysisState/current').status='COMPLETADO';docs.get('claims/case').status='APROBADO';
  await assert.rejects(service.draft('case',input,admin),{status:409});
});

for(const actor of [owner,admin])test(`eliminación por ${actor.role} borra caso y todas las subcolecciones`,async()=>{
  const {service,docs}=setup();docs.set('claims/case/attachments/image',{dataUrl:'evidencia'});docs.set('claims/case/messages/msg',{text:'mensaje'});
  await assert.rejects(service.remove('case',{}, {...owner,uid:'other'}),{status:403});
  assert.equal(docs.get('claims/case').deleting,undefined);
  await service.remove('case',{},actor);assert.equal(docs.size,0);
});

test('eliminación bloquea mensajes y edición durante el borrado',async()=>{
  const {service,docs}=setup();docs.get('claims/case').deleting=true;
  await assert.rejects(service.message('case',{text:'Nuevo antecedente',messageId:'msg_one'},owner),{status:404});
  await assert.rejects(service.draft('case',{text:'Respuesta suficiente para el cliente.',draftVersion:2,lastEventId:'evt_ai'},admin),{status:404});
});
