import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Cpu,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCog,
  X,
} from 'lucide-react';
import { AuthView } from './components/AuthView';
import { ClaimDetailPanel } from './components/ClaimDetailPanel';
import { ClaimFormView } from './components/ClaimFormView';
import { ClaimsListView } from './components/ClaimsListView';
import { DashboardSummary } from './components/DashboardSummary';
import { RoleAdminView } from './components/RoleAdminView';
import { Stage2ArchitectureView } from './components/Stage2ArchitectureView';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { ensureUserProfile, subscribeToClaims } from './services/claimsService';
import {
  ROLE_LABELS,
  type ClaimRecord,
  type DashboardIndicators,
  type UserProfile,
} from './types/claims';
import { translateFirebaseError } from './utils/formatters';

type NavSection =
  | 'dashboard'
  | 'new-claim'
  | 'claims'
  | 'roles'
  | 'stage2';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [claimsLoading, setClaimsLoading] = useState(true);
  const [claimsError, setClaimsError] = useState<string | null>(null);

  const [selectedCaseNumber, setSelectedCaseNumber] = useState<string | null>(null);

  // 1. Escucha de autenticación Firebase
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setProfileError(null);
      if (!user) {
        setProfile(null);
        setClaims([]);
        setSelectedCaseNumber(null);
        setActiveSection('dashboard');
        setAuthReady(true);
        return;
      }

      try {
        const ensured = await ensureUserProfile(user);
        setProfile(ensured);
      } catch (err) {
        setProfileError(translateFirebaseError(err).message);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // 2. Sincronización en tiempo real del perfil (/users/{uid}) cuando está autenticado
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const userPath = `users/${firebaseUser.uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, userPath);
        } catch (wrapped) {
          setProfileError(translateFirebaseError(wrapped).message);
        }
      },
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  // 3. Suscripción en tiempo real a reclamos (estrictamente filtrada por rol en servidor y cliente)
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;
    setClaimsLoading(true);
    setClaimsError(null);

    const unsub = subscribeToClaims(
      profile.uid,
      profile.role,
      (list) => {
        setClaims(list);
        setClaimsLoading(false);
      },
      (err) => {
        setClaimsError(translateFirebaseError(err).message);
        setClaimsLoading(false);
      },
    );

    return () => unsub();
  }, [authReady, firebaseUser, profile]);

  const indicators = useMemo<DashboardIndicators>(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const c of claims) {
      if (c.status === 'PENDIENTE_APROBACION') pending += 1;
      else if (c.status === 'APROBADO') approved += 1;
      else if (c.status === 'RECHAZADO') rejected += 1;
    }
    return {
      total: claims.length,
      pending,
      approved,
      rejected,
    };
  }, [claims]);

  const selectedClaim = useMemo(() => {
    if (!selectedCaseNumber) return null;
    return claims.find((c) => c.caseNumber === selectedCaseNumber) ?? null;
  }, [claims, selectedCaseNumber]);

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const navigateTo = (section: NavSection) => {
    setActiveSection(section);
    setSelectedCaseNumber(null);
    setMobileMenuOpen(false);
  };

  // Pantalla de carga inicial mientras verifica sesión
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F7] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-serif text-3xl font-semibold text-[#21171B]">
            Bella Online
          </p>
          <p className="text-xs text-[#66545C]">
            Verificando sesión y conexión con Cloud Firestore...
          </p>
        </div>
      </div>
    );
  }

  // Puerta de autenticación
  if (!firebaseUser) {
    return <AuthView onAuthenticated={() => setActiveSection('dashboard')} />;
  }

  // Error de perfil o espera de carga de perfil
  if (!profile) {
    return (
      <div className="min-h-screen bg-[#FAF8F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E7DDE1] rounded-xl p-8 space-y-4">
          <h1 className="text-lg font-semibold text-[#21171B]">
            {profileError ? 'No pudimos cargar tu perfil' : 'Cargando perfil...'}
          </h1>
          {profileError && (
            <p className="text-xs text-[#991B1B] leading-relaxed">{profileError}</p>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="px-4 py-2 bg-[#8C3B58] hover:bg-[#732E47] text-white text-xs font-medium rounded-lg whitespace-nowrap"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  const isSupervisor = profile.role === 'SUPERVISOR';

  const navItems: {
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
    visible: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: isSupervisor ? 'Indicadores' : 'Resumen de mis reclamos',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      id: 'new-claim',
      label: 'Registrar reclamo',
      icon: FilePlus2,
      visible: !isSupervisor,
    },
    {
      id: 'claims',
      label: isSupervisor ? 'Administración de reclamos' : 'Mis reclamos',
      icon: FolderKanban,
      visible: true,
    },
    {
      id: 'roles',
      label: 'Gestión de roles',
      icon: UserCog,
      visible: isSupervisor,
    },
    {
      id: 'stage2',
      label: 'Arquitectura IA',
      icon: Cpu,
      visible: isSupervisor,
    },
  ];

  const sectionTitle = selectedClaim
    ? `Caso ${selectedClaim.caseNumber}`
    : navItems.find((n) => n.id === activeSection)?.label ?? 'Indicadores';

  return (
    <div className="min-h-screen bg-[#FAF8F7] flex flex-col lg:flex-row">
      {/* Menú Lateral Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#E7DDE1] justify-between">
        <div>
          <div className="px-6 py-6 border-b border-[#EFE7EA]">
            <span className="block font-serif text-2xl font-semibold text-[#21171B] tracking-tight whitespace-nowrap">
              Bella Online
            </span>
            <span className="block text-xs text-[#66545C] mt-0.5">
              Gestión Inteligente de Reclamos
            </span>
          </div>

          <nav className="p-4 space-y-1" aria-label="Navegación principal">
            {navItems
              .filter((item) => item.visible)
              .map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeSection === item.id && !selectedClaim;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#FAF3F6] text-[#8C3B58]'
                        : 'text-[#4B3A42] hover:bg-[#FAF8F7] hover:text-[#21171B]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#EFE7EA] space-y-3">
          <div className="px-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8C3B58]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{ROLE_LABELS[profile.role]}</span>
            </div>
            <p className="mt-1 text-sm font-medium text-[#21171B] truncate">
              {profile.displayName}
            </p>
            <p className="text-xs text-[#66545C] truncate">{profile.email}</p>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#4B3A42] hover:text-[#21171B] bg-[#FAF8F7] hover:bg-[#F3ECEF] border border-[#E7DDE1] rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Menú Móvil */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#21171B]/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 w-72 max-w-[85vw] bg-white h-full flex flex-col justify-between border-r border-[#E7DDE1]">
            <div>
              <div className="px-6 py-5 border-b border-[#EFE7EA] flex items-center justify-between">
                <span className="font-serif text-2xl font-semibold text-[#21171B]">
                  Bella Online
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Cerrar menú"
                  className="p-1.5 text-[#66545C] hover:text-[#21171B]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="p-4 space-y-1">
                {navItems
                  .filter((item) => item.visible)
                  .map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      activeSection === item.id && !selectedClaim;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#FAF3F6] text-[#8C3B58]'
                            : 'text-[#4B3A42] hover:bg-[#FAF8F7]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
              </nav>
            </div>
            <div className="p-4 border-t border-[#EFE7EA] space-y-3">
              <div className="px-2">
                <p className="text-xs font-semibold text-[#8C3B58]">
                  {ROLE_LABELS[profile.role]}
                </p>
                <p className="text-sm font-medium text-[#21171B] truncate">
                  {profile.displayName}
                </p>
                <p className="text-xs text-[#66545C] truncate">{profile.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#4B3A42] bg-[#FAF8F7] border border-[#E7DDE1] rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E7DDE1] px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              className="lg:hidden p-2 -ml-2 text-[#4B3A42] hover:text-[#21171B]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#66545C] truncate">
              <span className="font-medium text-[#21171B]">Bella Online</span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{sectionTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#66545C]">
              <span className="font-medium text-[#21171B]">{profile.displayName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#8C3B58]">
                {ROLE_LABELS[profile.role]}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium text-[#66545C] hover:text-[#21171B] whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Salir</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {claimsError && (
            <div className="mb-6 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {claimsError}
            </div>
          )}

          {selectedClaim ? (
            <ClaimDetailPanel
              key={selectedClaim.caseNumber}
              claim={selectedClaim}
              profile={profile}
              onBack={() => setSelectedCaseNumber(null)}
            />
          ) : activeSection === 'dashboard' ? (
            <DashboardSummary
              profile={profile}
              claims={claims}
              indicators={indicators}
              loading={claimsLoading}
              onCreateNew={() => navigateTo('new-claim')}
              onOpenClaim={(claim) => setSelectedCaseNumber(claim.caseNumber)}
              onGoToQueue={() => navigateTo('claims')}
            />
          ) : activeSection === 'new-claim' && !isSupervisor ? (
            <ClaimFormView
              profile={profile}
              onClaimCreated={(caseNumber) => {
                setActiveSection('claims');
                setSelectedCaseNumber(caseNumber);
              }}
            />
          ) : activeSection === 'claims' ? (
            <ClaimsListView
              profile={profile}
              claims={claims}
              loading={claimsLoading}
              onSelectClaim={(claim) => setSelectedCaseNumber(claim.caseNumber)}
              onCreateNew={() => navigateTo('new-claim')}
            />
          ) : activeSection === 'roles' && isSupervisor ? (
            <RoleAdminView profile={profile} />
          ) : (
            <Stage2ArchitectureView />
          )}
        </main>
      </div>
    </div>
  );
}
