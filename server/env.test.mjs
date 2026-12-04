import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadServerEnv } from './env.mjs';

function fixture(t, local) {
  const directory=mkdtempSync(join(tmpdir(),'bella-env-test-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  writeFileSync(join(directory,'.env.example'),'GEMINI_API_KEY=example-test-key\nGEMINI_MODEL=example-test-model\nUSE_FIREBASE_EMULATORS=true\n');
  if(local)writeFileSync(join(directory,'.env'),local);
  return directory;
}
test('lee clave y modelo desde .env.example sin .env',t=>{
  const directory=fixture(t),env={};loadServerEnv({directory,env});
  assert.equal(env.GEMINI_API_KEY,'example-test-key');assert.equal(env.GEMINI_MODEL,'example-test-model');
  assert.equal(env.USE_FIREBASE_EMULATORS,undefined);
});
test('variables del servidor prevalecen sobre ambos archivos',t=>{
  const directory=fixture(t,'GEMINI_API_KEY=local-test-key\nGEMINI_MODEL=local-test-model\n');
  const env={GEMINI_API_KEY:'server-test-key',GEMINI_MODEL:'server-test-model'};loadServerEnv({directory,env});
  assert.equal(env.GEMINI_API_KEY,'server-test-key');assert.equal(env.GEMINI_MODEL,'server-test-model');
});
test('.env prevalece y el ejemplo completa solo los valores faltantes',t=>{
  const directory=fixture(t,'GEMINI_API_KEY=local-test-key\nUSE_FIREBASE_EMULATORS=false\n');
  const env={};loadServerEnv({directory,env});
  assert.equal(env.GEMINI_API_KEY,'local-test-key');assert.equal(env.GEMINI_MODEL,'example-test-model');
  assert.equal(env.USE_FIREBASE_EMULATORS,'false');
});
