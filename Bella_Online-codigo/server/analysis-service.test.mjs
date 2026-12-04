import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnalysisService } from './analysis-service.mjs';

const actor = { uid: 'exec', role: 'EJECUTIVO', displayName: 'Ejecutivo', email: 'exec@test.local' };
const baseline = { description: 'Mi perfume llegó roto y ya adjunté una foto.', executiveId: 'exec', draftVersion: 1, draftResponse: 'Borrador anterior', lastEventId: 'evt_old', status: 'PENDIENTE_APROBACION' };
const result = { clasificacion: {categoria: 'Producto dañado', urgencia: 'Media', sentimiento: 'Molesto', evidencia: 'llegó roto'}, solicitudes: [], cobertura: 'APLICABLE', borrador: 'Lamentamos el daño en tu perfume. Revisaremos la foto aportada.', versionPoliticas: '1.2' };

// Transacciones serializables en memoria, con escrituras atómicas y lectura previa.
function database() {
  const docs = new Map([['claims/case', structuredClone(baseline)]]);
  let queue = Promise.resolve();
  const ref = path => ({ path, collection: name => ({ doc: id => ref(`${path}/${name}/${id}`) }) });
  return { docs, doc: ref, runTransaction(fn) {
    const work = queue.then(async () => {
      const writes = [];
      const tx = {
        async get(r) { assert.equal(writes.length, 0, 'Firestore exige leer antes de escribir'); return { exists: docs.has(r.path), data: () => structuredClone(docs.get(r.path)) }; },
        set(r, data) { writes.push(['set', r.path, structuredClone(data)]); },
        update(r, data) { writes.push(['update', r.path, structuredClone(data)]); },
      };
      const answer = await fn(tx);
      for (const [kind, path, payload] of writes) {
        if (kind === 'set') docs.set(path, payload);
        else {
          assert.ok(docs.has(path), `Documento inexistente: ${path}`);
          const doc = structuredClone(docs.get(path));
          for (const [key, value] of Object.entries(payload)) {
            const parts = key.split('.'); let target = doc;
            for (const part of parts.slice(0, -1)) target = target[part] ||= {};
            target[parts.at(-1)] = value;
          }
          docs.set(path, doc);
        }
      }
      return answer;
    });
    queue = work.catch(() => {});
    return work;
  } };
}
const setup = (analyze, now) => { const db = database(); return { db, run: createAnalysisService({ db, timestamp: () => 1234, analyze, now }) }; };

test('guarda borrador, versión, auditoría y resultados; nunca aprueba', async () => {
  const { db, run } = setup(async (relato, _, follow) => { assert.equal(relato, baseline.description); await follow('clasificacion', result.clasificacion); return result; });
  const response = await run('case', actor);
  const claim = db.docs.get('claims/case');
  assert.equal(response.status, 'COMPLETADO');
  assert.equal(claim.status, 'PENDIENTE_APROBACION');
  assert.equal(claim.draftVersion, 2);
  assert.equal(claim.isAiGenerated, true);
  assert.equal(db.docs.get(`claims/case/analysisRuns/${response.runId}`).stages.clasificacion.output.categoria, 'Producto dañado');
  assert.equal(db.docs.get(`claims/case/events/${claim.lastEventId}`).draftSnapshot, result.borrador);
});
test('reutiliza resultado completado sin cambiar una corrección manual', async () => {
  let calls = 0;
  const { db, run } = setup(async () => { calls++; return result; });
  const first = await run('case', actor);
  db.docs.get('claims/case').draftResponse = 'Corrección manual posterior';
  const second = await run('case', actor);
  assert.equal(second.runId, first.runId); assert.equal(second.cached, true); assert.equal(calls, 1);
  assert.equal(db.docs.get('claims/case').draftResponse, 'Corrección manual posterior');
});
test('rechaza acceso de otro ejecutivo y casos inexistentes', async () => {
  const { run } = setup(async () => assert.fail('No debe llamar a Gemini'));
  await assert.rejects(run('case', {...actor, uid:'otro'}), {status:403});
  await assert.rejects(run('missing', actor), {status:404});
});
test('rechaza casos ya aprobados', async () => {
  const { db, run } = setup(async () => assert.fail()); db.docs.get('claims/case').status = 'APROBADO';
  await assert.rejects(run('case', actor), {status:409});
});
test('dos solicitudes simultáneas producen una sola invocación', async () => {
  let release, entered; const start = new Promise(r => entered = r); const wait = new Promise(r => release = r);
  let calls = 0;
  const { run } = setup(async () => { calls++; entered(); await wait; return result; });
  const first = run('case', actor); await start;
  await assert.rejects(run('case', actor), {status:409}); release(); await first; assert.equal(calls,1);
});
for (const [label, change] of [
  ['relato editado', c => c.description += ' Otro antecedente.'],
  ['supervisor aprobó', c => {c.status='APROBADO'; c.lastEventId='evt_approved';}],
  ['supervisor devolvió', c => {c.status='DEVUELTO_CORRECCION'; c.lastEventId='evt_returned';}],
  ['administrador rechazó', c => {c.status='RECHAZADO'; c.lastEventId='evt_rejected';}],
  ['borrador corregido', c => {c.draftVersion++; c.draftResponse='Corrección humana';}],
]) test(`conserva resultado anterior sin sobrescribir cuando hay ${label}`, async () => {
  let db;
  const setupResult = setup(async () => {change(db.docs.get('claims/case')); return result;}); db=setupResult.db;
  const response = await setupResult.run('case', actor);
  assert.equal(response.status, 'DESACTUALIZADO');
  assert.notEqual(db.docs.get('claims/case').draftResponse, result.borrador);
  assert.deepEqual(db.docs.get(`claims/case/analysisRuns/${response.runId}`).result, result);
});
test('error técnico conserva etapas y permite reintentar sin duplicar el caso', async () => {
  let calls=0;
  const { db, run } = setup(async (_, __, follow) => { await follow('clasificacion', result.clasificacion); if (++calls===1) throw new Error('Servicio no disponible (503)'); return result; });
  await assert.rejects(run('case',actor), {status:502});
  const failed = [...db.docs].find(([p])=>p.includes('/analysisRuns/'))[1];
  assert.equal(failed.status,'ERROR'); assert.ok(failed.stages.clasificacion); assert.equal(failed.result,undefined);
  assert.equal(db.docs.get('claims/case').draftVersion,1);
  assert.equal((await run('case',actor)).status,'COMPLETADO');
  assert.equal([...db.docs.keys()].filter(p=>/^claims\/[^/]+$/.test(p)).length,1);
});
test('SIN_CRITERIO se guarda como resultado válido', async () => {
  const {db,run}=setup(async()=>({...result,cobertura:'SIN_CRITERIO'})); await run('case',actor);
  assert.equal(db.docs.get('claims/case').aiSummary.cobertura,'SIN_CRITERIO');
});
test('una reserva vencida puede recuperarse; el proceso viejo no publica', async () => {
  let time=1000, release, entered, calls=0;
  const start=new Promise(r=>entered=r), wait=new Promise(r=>release=r);
  const {db,run}=setup(async()=>{if(++calls===1){entered(); await wait;} return result;},()=>time);
  const old=run('case',actor); await start; time+=181000;
  const fresh=await run('case',actor); release(); await assert.rejects(old,{status:409});
  assert.equal(db.docs.get('claims/case').aiSummary.runId,fresh.runId);
  assert.equal(db.docs.get('claims/case').draftVersion,2);
});
