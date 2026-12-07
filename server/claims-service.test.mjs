import test from 'node:test';
import assert from 'node:assert/strict';
import { createClaimSubmissionService } from './claims-service.mjs';

const input={caseNumber:'BO-2026-ABC123',subject:'Perfume dañado',description:'Mi perfume llegó roto. Ya adjunté una foto.',channel:'FORMULARIO_WEB',contact:{name:'Cliente prueba',phone:'+56 912345678',email:'cliente@example.com',address:'Calle de prueba 123'}};
const actor={uid:'user1',role:'EJECUTIVO',displayName:'Usuario',email:'usuario@test.local'};
function setup(analyze) {
  const docs=new Map();const ref=path=>({path,collection:name=>({doc:id=>ref(path+'/'+name+'/'+id)})});
  const db={doc:ref,async runTransaction(fn){const pending=[];const response=await fn({get:async r=>({exists:docs.has(r.path),data:()=>docs.get(r.path)}),set:(r,d)=>pending.push([r.path,d])});for(const [p,d]of pending)docs.set(p,d);return response;}};
  const submit=createClaimSubmissionService({db,timestamp:()=>1234,analyzeClaim:(id,who)=>analyze(id,who,docs)});
  return {submit,docs};
}
test('registrar un reclamo inicia la IA en servidor después de persistirlo',async()=>{
  let called=0;
  const {submit,docs}=setup(async(id,who,saved)=>{called++;assert.equal(who.uid,'user1');assert.equal(saved.get('claims/'+id).description,input.description);return{status:'COMPLETADO'};});
  const answer=await submit(input,actor);assert.equal(answer.caseNumber,input.caseNumber);assert.equal(answer.analysisStatus,'COMPLETADO');assert.equal(called,1);
  assert.equal(docs.get('claims/'+input.caseNumber).executiveId,actor.uid);
  assert.equal([...docs.keys()].filter(p=>p.includes('/events/')).length,1);
});
test('fallo de Gemini conserva el reclamo; un reintento no duplica el caso',async()=>{
  const {submit,docs}=setup(async()=>{throw new Error('503');});
  assert.equal((await submit(input,actor)).analysisStatus,'ERROR');
  assert.equal((await submit(input,actor)).caseNumber,input.caseNumber);
  assert.equal([...docs.keys()].filter(p=>/^claims\/[^/]+$/.test(p)).length,1);
});
test('solo usuario puede crear; no acepta datos inválidos ni campos administrativos',async()=>{
  const {submit}=setup(async()=>assert.fail());
  await assert.rejects(submit(input,{...actor,role:'SUPERVISOR'}),{status:403});
  await assert.rejects(submit({...input,description:'corto'},actor),{status:400});
  await assert.rejects(submit({...input,status:'APROBADO'},actor),{status:400});
});
test('el mismo ID no permite cambiar relato o propietario, ni reabrir decisiones finales',async()=>{
  let calls=0;const{submit,docs}=setup(async()=>{calls++;return{status:'COMPLETADO'};});
  await submit(input,actor);
  await assert.rejects(submit({...input,description:'Otro relato completamente distinto.'},actor),{status:409});
  await assert.rejects(submit(input,{...actor,uid:'other'}),{status:409});
  docs.get('claims/'+input.caseNumber).status='RECHAZADO';
  assert.equal((await submit(input,actor)).analysisStatus,'RECHAZADO');assert.equal(calls,1);
});

test('contacto obligatorio validado en servidor, sin guardar casos incompletos',async()=>{
  const {submit,docs}=setup(async()=>({status:'COMPLETADO'}));
  for(const contact of [undefined,{...input.contact,name:' '},{...input.contact,email:'sin-correo'},{...input.contact,phone:'abcdefghi'},{...input.contact,address:' '}]) {
    await assert.rejects(submit({...input,contact},actor),{status:400});
  }
  assert.equal(docs.size,0);
});

test('evidencias privadas persisten por separado y no aceptan HTML, exceso de tamaño ni más de 3',async()=>{
  const {submit,docs}=setup(async()=>({status:'COMPLETADO'}));
  const image={name:'foto.png',dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII='};
  for(const attachments of [[{name:'script.svg',dataUrl:'data:image/svg+xml;base64,PHN2Zz4='}],Array(4).fill(image),[{name:'grande.png',dataUrl:'data:image/png;base64,'+Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(181*1024)]).toString('base64')}]]) {
    await assert.rejects(submit({...input,attachments},actor),{status:400});
  }
  await submit({...input,attachments:[image]},actor);
  const claim=docs.get('claims/'+input.caseNumber);
  assert.equal(claim.attachments.length,1);assert.equal(claim.attachments[0].dataUrl,undefined);
  assert.equal(docs.get(`claims/${input.caseNumber}/attachments/${claim.attachments[0].id}`).dataUrl,image.dataUrl);
  const previousContact=claim.contact;claim.contact={address:previousContact.address,email:previousContact.email,phone:previousContact.phone,name:previousContact.name};
  await submit({...input,attachments:[image]},actor);
  await assert.rejects(submit({...input,attachments:[image],contact:{...input.contact,address:'Otra calle 456'}},actor),{status:409});
});
