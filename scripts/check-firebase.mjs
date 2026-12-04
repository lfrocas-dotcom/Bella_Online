import { auth, db, local, projectId } from '../server/firebase-admin.mjs';

if (local) throw new Error('Esta comprobación requiere USE_FIREBASE_EMULATORS=false.');
try {
  const [users, claims] = await Promise.all([
    auth.listUsers(1),
    db.collection('claims').limit(1).get(),
  ]);
  console.log(`Firebase online: ${projectId}`);
  console.log('Authentication: acceso del servidor verificado.');
  console.log('Firestore (default): lectura verificada.');
  console.log(`Usuarios existentes: ${users.users.length ? 'sí' : 'ninguno'}. Reclamos existentes: ${claims.empty ? 'ninguno' : 'sí'}.`);
  console.log('Comprobación de solo lectura: no se crearon usuarios ni reclamos.');
} catch (error) {
  console.error(`No se pudo verificar Firebase online (${error.code || 'error de conexión'}). Revisa las credenciales, los permisos y la conectividad del servidor.`);
  process.exitCode = 1;
} finally {
  await db.terminate();
}
