import type { Timestamp } from 'firebase/firestore';

export function formatServerTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Sincronizando hora del servidor...';
  const date = ts.toDate();
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatShortDate(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Pendiente';
  const date = ts.toDate();
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function translateFirebaseError(err: unknown): {
  message: string;
  needsEmailProviderSetup?: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);

  if (raw.includes('auth/operation-not-allowed')) {
    return {
      message:
        'El proveedor de correo electrónico y contraseña aún no está habilitado en Firebase Console.',
      needsEmailProviderSetup: true,
    };
  }
  if (raw.includes('auth/email-already-in-use')) {
    return {
      message: 'Este correo electrónico ya se encuentra registrado en Bella Online.',
    };
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return {
      message: 'Correo electrónico o contraseña incorrectos. Verifica tus credenciales.',
    };
  }
  if (raw.includes('auth/weak-password')) {
    return {
      message: 'La contraseña debe tener al menos 6 caracteres.',
    };
  }
  if (raw.includes('auth/invalid-email')) {
    return {
      message: 'El formato del correo electrónico no es válido.',
    };
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return {
      message: 'Se cerró la ventana de autenticación con Google antes de completar el ingreso.',
    };
  }
  if (raw.includes('Missing or insufficient permissions') || raw.includes('PERMISSION_DENIED')) {
    return {
      message:
        'Acceso denegado por las reglas de seguridad de Firestore. No tienes permisos para esta operación.',
    };
  }

  return { message: raw };
}
