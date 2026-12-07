import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { AlertCircle, ArrowRight, Lock, Mail, ShieldCheck, Sparkles, User } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { ensureUserProfile } from '../services/claimsService';
import { translateFirebaseError } from '../utils/formatters';

interface AuthViewProps {
  onAuthenticated: () => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showProviderHelp, setShowProviderHelp] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setShowProviderHelp(false);

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (mode === 'register' && trimmedName.length < 2) {
      setErrorMessage('Ingresa tu nombre completo (mínimo 2 caracteres).');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: trimmedName });
        await ensureUserProfile(cred.user, trimmedName);
      } else {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        await ensureUserProfile(cred.user);
      }
      onAuthenticated();
    } catch (err) {
      const translated = translateFirebaseError(err);
      setErrorMessage(translated.message);
      if (translated.needsEmailProviderSetup) {
        setShowProviderHelp(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setShowProviderHelp(false);
    setSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfile(cred.user);
      onAuthenticated();
    } catch (err) {
      const translated = translateFirebaseError(err);
      setErrorMessage(translated.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F7] flex flex-col justify-center py-8 px-4 sm:px-8">
      <div className="max-w-5xl w-full mx-auto bg-white border border-[#E7DDE1] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-2 items-stretch">
        {/* Columna Editorial de Marca */}
        <div className="relative bg-[#F3ECEF] flex flex-col justify-between min-h-[340px] lg:min-h-[640px]">
          {!imageFailed ? (
            <img
              src={`${import.meta.env.BASE_URL}src/assets/images/bella_brand_editorial_1796170405625.jpg`}
              alt="Productos de cosmética y fragancias Bella Online sobre piedra travertino"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#F3ECEF] via-[#E9DCE2] to-[#DEC7D1] flex items-center justify-center">
              <Sparkles className="w-12 h-12 text-[#8C3B58]/40" aria-hidden="true" />
            </div>
          )}

          <div className="relative z-10 h-full flex flex-col justify-between p-8 sm:p-10 bg-gradient-to-t from-[#21171B]/85 via-[#21171B]/30 to-[#21171B]/40 text-white">
            <div>
              <p className="text-xs font-medium tracking-wide text-white/85">
                Universidad de Chile · Diplomado IA Aplicada a los Negocios
              </p>
              <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-balance">
                Bella Online
              </h1>
              <p className="mt-2 text-sm text-white/90 max-w-sm leading-relaxed">
                Gestión Inteligente de Reclamos y Postventa para cosmética, maquillaje, cuidado personal y fragancias.
              </p>
            </div>

            <div className="pt-8 border-t border-white/20 space-y-2 text-xs text-white/90">
              <p className="font-medium text-white">Tu postventa, en un solo lugar</p>
              <p className="leading-relaxed text-white/85">
                Registra tu solicitud, adjunta antecedentes y conversa con el equipo encargado de dar seguimiento a tu caso.
              </p>
            </div>
          </div>
        </div>

        {/* Columna de Acceso */}
        <div className="p-8 sm:p-12 flex flex-col justify-center">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-[#21171B] tracking-tight">
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta de usuario'}
            </h2>
            <p className="mt-1.5 text-sm text-[#66545C]">
              {mode === 'login'
                ? 'Ingresa para registrar tus reclamos o revisar su estado.'
                : 'Regístrate para ingresar y consultar tus reclamos.'}
            </p>
          </div>

          {/* Selector de Modo */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4EFF1] rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage(null);
              }}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-[#21171B] shadow-xs'
                  : 'text-[#66545C] hover:text-[#21171B]'
              }`}
            >
              Ingresar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMessage(null);
              }}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-[#21171B] shadow-xs'
                  : 'text-[#66545C] hover:text-[#21171B]'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed font-medium">{errorMessage}</span>
              </div>
              {showProviderHelp && (
                <div className="pl-6 text-[#7F1D1D] space-y-1">
                  <p>Para habilitar el acceso por correo y contraseña en Firebase:</p>
                  <ol className="list-decimal list-inside space-y-0.5">
                    <li>Abre Firebase Console en tu proyecto.</li>
                    <li>Ve a Authentication → Sign-in method.</li>
                    <li>Habilita Correo electrónico/contraseña y guarda los cambios.</li>
                  </ol>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-[#4B3A42] mb-1.5"
                >
                  Nombre completo
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-[#8E7A83] absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ej. Camila Rojas"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#DFD2D7] rounded-lg text-[#21171B] placeholder:text-[#9F8C94] focus:outline-none focus:border-[#8C3B58] focus:ring-2 focus:ring-[#8C3B58]/15"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[#4B3A42] mb-1.5"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#8E7A83] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@bellaonline.cl"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#DFD2D7] rounded-lg text-[#21171B] placeholder:text-[#9F8C94] focus:outline-none focus:border-[#8C3B58] focus:ring-2 focus:ring-[#8C3B58]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-[#4B3A42] mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#8E7A83] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#DFD2D7] rounded-lg text-[#21171B] placeholder:text-[#9F8C94] focus:outline-none focus:border-[#8C3B58] focus:ring-2 focus:ring-[#8C3B58]/15"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FAF6F8] border border-[#E7DDE1] text-xs text-[#66545C]">
                <ShieldCheck className="w-4 h-4 text-[#8C3B58] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Las cuentas nuevas son de <strong>Usuario</strong>. El acceso de <strong>Administrador</strong> se asigna por administración.
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#8C3B58] hover:bg-[#732E47] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <span>
                {submitting
                  ? 'Procesando...'
                  : mode === 'login'
                    ? 'Iniciar sesión'
                    : 'Crear cuenta de usuario'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E7DDE1]" />
            <span className="text-xs text-[#8E7A83]">o continuar con</span>
            <div className="h-px flex-1 bg-[#E7DDE1]" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-[#FAF6F8] border border-[#DFD2D7] text-[#21171B] text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continuar con Google</span>
          </button>
        </div>
      </div>
    </div>
  );
}
