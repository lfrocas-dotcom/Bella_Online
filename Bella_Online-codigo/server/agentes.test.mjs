import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analizarReclamo } from './agentes.mjs';
const policies=JSON.parse(readFileSync(new URL('./politicas.json',import.meta.url),'utf8'));
const clause=policies.find(p=>p.id==='POL-02').contenido;
const relato='El perfume llegó roto. Ya adjunté foto del producto.';
const classification={categoria:'Producto dañado',urgencia:'Media',sentimiento:'Molesto',evidencia:'llegó roto'};
const covered={motivo:'Producto roto',id:'POL-02',cita:clause,faltantes:[],condiciones:[]};
const uncovered={motivo:'Solicitud sin política',id:null,cita:null,faltantes:[],condiciones:[]};
async function analyze(solicitudes, overrides={}) {
  const outputs=[overrides.classification??classification,{solicitudes}, {respuesta:'Lamentamos lo ocurrido. Revisaremos la fotografía que ya aportaste.'}];
  const stages=[];
  const result=await analizarReclamo(relato, async()=>outputs.shift(),async stage=>stages.push(stage));
  return {result,stages};
}
test('tres etapas y citas verificables, cobertura aplicable',async()=>{
  const {result,stages}=await analyze([covered]); assert.equal(result.cobertura,'APLICABLE');
  assert.deepEqual(stages,['clasificacion','politicas','redaccion']); assert.equal(result.versionPoliticas,'1.2');
});
test('cobertura parcial y sin criterio calculadas por código',async()=>{
  assert.equal((await analyze([covered,uncovered])).result.cobertura,'PARCIAL');
  assert.equal((await analyze([uncovered])).result.cobertura,'SIN_CRITERIO');
});
test('rechaza evidencia inventada, referencias falsas y salida malformada',async()=>{
  await assert.rejects(analyze([covered],{classification:{...classification,evidencia:'no existe en relato'}}),/Clasificación inválida/);
  await assert.rejects(analyze([{...covered,cita:'Una política inventada'}]),/Referencia de política inválida/);
  await assert.rejects(analyze([{...covered,id:42}]),/Referencia de política inválida/);
  await assert.rejects(analyze([{...covered,condiciones:[{id:'CC-01',cita:'texto inventado'}]}]),/Condición comercial inválida/);
});
test('conserva seguimiento parcial cuando falla el servicio',async()=>{
  let calls=0;const stages=[];
  await assert.rejects(analizarReclamo(relato,async()=>{if(++calls===1)return classification;throw new Error('503');},async stage=>stages.push(stage)),/503/);
  assert.deepEqual(stages,['clasificacion']);
});
test('recupera la cita literal por índice y rechaza índices fuera del catálogo',async()=>{
  const parts=clause.split(/\n\n+/).filter(s=>/^\*\*(Verificación|Respuesta y resolución):/.test(s));
  const withIndex={motivo:'Producto roto',id:'POL-02',fragmento:0,faltantes:[],condiciones:[]};
  assert.equal((await analyze([withIndex])).result.solicitudes[0].cita,parts[0]);
  await assert.rejects(analyze([{...withIndex,fragmento:999}]),/Referencia de política inválida/);
});
