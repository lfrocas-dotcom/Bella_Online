import { auth, db, local } from '../server/firebase-admin.mjs';
import { FieldValue } from 'firebase-admin/firestore';

if (!local) throw new Error('El sembrado solo se permite en los emuladores locales.');
// Cuentas ficticias exclusivas del entorno local. No sirven en Firebase real.
for (const account of [
  { uid: 'local-executive', email: 'usuario@bella.local', displayName: 'Usuario local', role: 'EJECUTIVO' },
  { uid: 'local-supervisor', email: 'admin@bella.local', displayName: 'Administrador local', role: 'SUPERVISOR' },
  { uid: 'local-test-user-1', email: 'usuario1@bella.local', displayName: 'Usuario de prueba 1', role: 'EJECUTIVO' },
  { uid: 'local-test-user-2', email: 'usuario2@bella.local', displayName: 'Usuario de prueba 2', role: 'EJECUTIVO' },
  { uid: 'local-test-user-3', email: 'usuario3@bella.local', displayName: 'Usuario de prueba 3', role: 'EJECUTIVO' },
]) {
  const { uid, email, displayName, role } = account;
  try { await auth.getUser(uid); }
  catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    await auth.createUser({ uid, email, displayName, password: 'BellaLocal2026!', emailVerified: true });
  }
  await auth.updateUser(uid,{email,displayName});
  const ref = db.doc(`users/${uid}`);
  const existing=await ref.get();
  await ref.set({ ...account, createdAt:existing.exists?existing.data().createdAt:FieldValue.serverTimestamp(), updatedAt:FieldValue.serverTimestamp() });
  console.log(`${email} · ${role==='SUPERVISOR'?'Administrador':'Usuario'}`);
}
console.log('Contraseña de las cuentas ficticias: BellaLocal2026!');
