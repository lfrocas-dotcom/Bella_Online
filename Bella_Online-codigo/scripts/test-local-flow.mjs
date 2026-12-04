import '../server/env.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
if (process.env.RUN_LIVE_GEMINI !== 'true' || process.env.USE_FIREBASE_EMULATORS !== 'true') {
  throw new Error('Prueba real solo local: iniciar emuladores y API, y establecer RUN_LIVE_GEMINI=true. Envía un caso ficticio a Gemini.');
}
await build({ absWorkingDir:process.cwd(), entryPoints:[resolve('tests/local-flow.ts')], outfile:'.local-tests/flow.mjs', bundle:true, platform:'node', format:'esm', packages:'external',
  define:{'import.meta.env':JSON.stringify({VITE_USE_FIREBASE_EMULATORS:'true',VITE_FIREBASE_PROJECT_ID:'demo-bella-online',VITE_FIRESTORE_DATABASE_ID:'(default)',VITE_API_BASE_URL:'http://127.0.0.1:3001',BASE_URL:'/'})},
  banner:{js:"globalThis.location={hostname:'localhost'};"},
});
await import(pathToFileURL(resolve('.local-tests/flow.mjs')).href);
