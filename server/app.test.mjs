import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.mjs';

test('API exige sesión, origen permitido y solo ID; verifica perfil',async t=>{
  let calls=0;
  const app=createApp({ allowedOrigins:['http://localhost:3000'],
    verifyToken:async token=>{if(token!=='valid')throw new Error();return {uid:'exec'};},
    getActor:async()=>({role:'SUPERVISOR',displayName:'Administrador',email:'admin@test.local'}),
    analyzeClaim:async(id,actor)=>{calls++;assert.equal(id,'case');assert.equal(actor.uid,'exec');return {status:'COMPLETADO'};},
  });
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>server.close());
  const url=`http://127.0.0.1:${server.address().port}/api/claims/case/analyze`;
  const send=(headers={},body={})=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  assert.equal((await send()).status,401);
  assert.equal((await send({Authorization:'Bearer invalid'})).status,401);
  assert.equal((await send({Authorization:'Bearer valid',Origin:'https://evil.test'})).status,403);
  assert.equal((await send({Authorization:'Bearer valid'},{relato:'No aceptar contenido del cliente'})).status,400);
  const success=await send({Authorization:'Bearer valid',Origin:'http://localhost:3000'});
  assert.equal(success.status,200);assert.equal(success.headers.get('access-control-allow-origin'),'http://localhost:3000');
  assert.equal(calls,1);
});
