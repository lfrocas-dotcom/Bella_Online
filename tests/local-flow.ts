import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {signInWithEmailAndPassword,signOut} from 'firebase/auth';
import {doc,getDoc,getDocs,collection,query,where} from 'firebase/firestore';
import {auth,db} from '../src/firebase';
import {createClaimWithAudit,submitSupervisorDecision} from '../src/services/claimsService';
import {requestAnalysis} from '../src/services/analysisService';
import type {ClaimRecord,UserProfile} from '../src/types/claims';
import type {AnalysisRun} from '../src/types/analysis';
async function login(email:string){await signInWithEmailAndPassword(auth,email,'BellaLocal2026!');return(await getDoc(doc(db,'users',auth.currentUser!.uid))).data() as UserProfile;}
async function read(id:string){return(await getDoc(doc(db,'claims',id))).data() as ClaimRecord;}
try{
 const user=await login('usuario@bella.local');
 const id=await createClaimWithAudit({subject:'Reclamo con análisis automático',description:'Recibí hoy mi perfume con el frasco roto y el contenido derramado. Ya adjunté una foto del producto y del embalaje. Mi pedido es el 45890. Necesito que revisen una solución.',channel:'FORMULARIO_WEB',profile:user,contact:{name:user.displayName,phone:'+56 912345678',email:user.email,address:'Calle prueba 123'},attachments:[]});
 console.log('Registro e inicio automático de IA:',id);
 let claim=await read(id);assert.equal(claim.isAiGenerated,true);assert.equal(claim.draftVersion,2);assert.equal(claim.status,'PENDIENTE_APROBACION');
 await assert.rejects(requestAnalysis(id),/administrador/);
 await assert.rejects(submitSupervisorDecision({claim,decision:'APROBADO',reason:'',supervisor:user}),/administrador/);
 await signOut(auth);const admin=await login('admin@bella.local');
 const run=(await getDoc(doc(db,'claims',id,'analysisRuns',claim.aiSummary!.runId))).data() as AnalysisRun;
 assert.ok(run.result);assert.equal(run.result.cobertura,'APLICABLE');assert.ok(run.result.solicitudes.some(s=>s.id==='POL-02'));
 assert.deepEqual(Object.keys(run.stages).sort(),['clasificacion','politicas','redaccion']);
 assert.ok(run.result.solicitudes.every(s=>s.id===null||s.cita?.startsWith('**Verificación:')||s.cita?.startsWith('**Respuesta y resolución:')));
 claim=await read(id);await submitSupervisorDecision({claim,decision:'APROBADO',reason:'Respuesta revisada por administración.',supervisor:admin});
 await signOut(auth);await login('usuario@bella.local');
 const persisted=await read(id);assert.equal(persisted.status,'APROBADO');assert.equal(persisted.draftResponse,run.result.borrador);
 const events=await getDocs(query(collection(db,'claims',id,'events'),where('executiveId','==',user.uid)));assert.equal(events.size,3);
 const evidence={claimId:id,model:process.env.GEMINI_MODEL,status:persisted.status,draftVersion:persisted.draftVersion,automaticAnalysis:true,stages:Object.keys(run.stages),coverage:run.result.cobertura,policies:run.result.solicitudes.map(s=>s.id),auditEvents:events.size,verifiedAt:new Date().toISOString()};
 await writeFile('.local-tests/live-result.json',JSON.stringify(evidence,null,2));
 console.log('Verificado: registro de usuario → IA automática → aprobación de administrador → consulta en nueva sesión.');console.log(JSON.stringify(evidence));
 await signOut(auth);process.exit(0);
}catch(error){console.error(error);process.exit(1);}
