import './env.mjs';
import { readFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const config = JSON.parse(readFileSync(new URL('../firebase-applet-config.json', import.meta.url), 'utf8'));
export const local = process.env.USE_FIREBASE_EMULATORS === 'true';
export const projectId = process.env.FIREBASE_PROJECT_ID || (local ? 'demo-bella-online' : config.projectId);
if (local) {
  if (process.env.NODE_ENV === 'production' || !projectId.startsWith('demo-')) {
    throw new Error('Los emuladores requieren un proyecto demo- y un entorno de desarrollo.');
  }
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
} else if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error('Variables de emulador activas fuera del modo local.');
}
const app = initializeApp({ projectId, ...(local ? {} : { credential: applicationDefault() }) });
export const auth = getAuth(app);
export const db = getFirestore(app, process.env.FIRESTORE_DATABASE_ID || (local ? '(default)' : config.firestoreDatabaseId));
