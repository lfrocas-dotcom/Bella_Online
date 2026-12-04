import { auth } from '../firebase';

export async function postApi<T>(path: string, body: object): Promise<T> {
  if (!auth.currentUser) throw new Error('Debes iniciar sesión.');
  const token = await auth.currentUser.getIdToken();
  const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, { method:'POST', headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
      body:JSON.stringify(body), signal:AbortSignal.timeout(170000) });
  } catch {
    throw new Error('No se pudo contactar al servidor. Revisa Mis reclamos antes de reintentar: el caso puede haberse guardado y seguir en análisis.');
  }
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || 'No fue posible completar la solicitud.');
  return data;
}
