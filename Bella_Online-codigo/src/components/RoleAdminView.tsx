import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Shield, ShieldAlert, UserCog } from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import {
  isVerifiedBootstrappedAdmin,
  subscribeToAllUsers,
  updateUserRoleByAdmin,
} from '../services/claimsService';
import { ROLE_LABELS, type UserProfile, type UserRole } from '../types/claims';
import { translateFirebaseError } from '../utils/formatters';

interface RoleAdminViewProps {
  profile: UserProfile;
}

export function RoleAdminView({ profile }: RoleAdminViewProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isBootstrappedAdmin = isVerifiedBootstrappedAdmin(auth.currentUser);

  useEffect(() => {
    if (!isBootstrappedAdmin) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToAllUsers(
      (list) => {
        setUsers(list);
        setLoading(false);
      },
      (err) => {
        setErrorMessage(translateFirebaseError(err).message);
        setLoading(false);
      },
    );
    return () => unsub();
  }, [isBootstrappedAdmin]);

  const handleToggleRole = async (target: UserProfile, newRole: UserRole) => {
    setErrorMessage(null);
    setFeedback(null);
    setUpdatingUid(target.uid);
    try {
      await updateUserRoleByAdmin(target.uid, newRole);
      setFeedback(
        `Rol de ${target.displayName} (${target.email}) actualizado a ${ROLE_LABELS[newRole]} en Cloud Firestore.`,
      );
    } catch (err) {
      setErrorMessage(translateFirebaseError(err).message);
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <p className="text-xs font-medium text-[#66545C]">
          Control de acceso basado en roles · Reglas de seguridad Firestore
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#21171B] tracking-tight">
          Administración Segura de Roles
        </h1>
      </div>

      {/* Explicación del procedimiento seguro */}
      <div className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#21171B]">
          <Shield className="w-4 h-4 text-[#8C3B58]" aria-hidden="true" />
          <span>Asignación de administradores</span>
        </div>
        <p className="text-xs text-[#66545C] leading-relaxed">
          Las cuentas nuevas tienen acceso de Usuario. Solo la cuenta administradora principal puede asignar el acceso de Administrador desde esta pantalla.
        </p>
        <ol className="list-decimal list-inside text-xs text-[#4B3A42] space-y-1.5 leading-relaxed">
          <li>
            <strong>Desde esta consola interna:</strong> iniciando sesión con Google mediante la cuenta administradora verificada (<code className="font-mono text-[#21171B]">{BOOTSTRAPPED_ADMIN_EMAIL}</code>) y promoviendo al usuario registrado en la tabla inferior.
          </li>
          <li>
            <strong>Desde la administración del sistema:</strong> el responsable del proyecto también puede gestionar los accesos autorizados.
          </li>
        </ol>
      </div>

      {!isBootstrappedAdmin ? (
        <div className="bg-white border border-[#E7DDE1] rounded-xl p-6 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-[#4B3A42] space-y-1">
            <p className="font-semibold text-[#21171B]">
              Acceso de listado y cambio de roles restringido al administrador principal
            </p>
            <p className="leading-relaxed">
              Tu sesión actual ({profile.email} · {ROLE_LABELS[profile.role]}) puede administrar reclamos, pero las reglas de Firestore restringen la modificación de roles en la colección <code className="font-mono">users</code> únicamente a la cuenta administradora verificada o directamente desde Firebase Console.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E7DDE1] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7DDE1] flex items-center gap-2">
            <UserCog className="w-4 h-4 text-[#8C3B58]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#21171B]">
              Usuarios registrados en Bella Online
            </h2>
          </div>

          {errorMessage && (
            <div className="m-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2 text-xs text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {feedback && (
            <div className="m-4 p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex items-start gap-2 text-xs text-[#166534]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-[#F7F3F4] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7DDE1] bg-[#FAF6F8] text-xs font-medium text-[#66545C]">
                    <th className="py-3 px-6">Usuario</th>
                    <th className="py-3 px-4">Correo</th>
                    <th className="py-3 px-4">Rol actual</th>
                    <th className="py-3 px-6 text-right">Acción administrativa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7EA] text-sm">
                  {users.map((u) => {
                    const isSelf = u.uid === profile.uid;
                    const busy = updatingUid === u.uid;
                    return (
                      <tr key={u.uid}>
                        <td className="py-3.5 px-6 font-medium text-[#21171B]">
                          {u.displayName}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#66545C]">
                          {u.email}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#21171B]">
                          {ROLE_LABELS[u.role]}
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          {isSelf ? (
                            <span className="text-xs text-[#8E7A83]">
                              Administrador activo
                            </span>
                          ) : u.role === 'EJECUTIVO' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleRole(u, 'SUPERVISOR')}
                              className="px-3 py-1.5 bg-[#8C3B58] hover:bg-[#732E47] disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                            >
                              {busy ? 'Actualizando...' : 'Asignar Administrador'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleRole(u, 'EJECUTIVO')}
                              className="px-3 py-1.5 bg-white hover:bg-[#FAF6F8] border border-[#DFD2D7] text-[#4B3A42] disabled:opacity-60 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                            >
                              {busy ? 'Actualizando...' : 'Cambiar a Usuario'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
