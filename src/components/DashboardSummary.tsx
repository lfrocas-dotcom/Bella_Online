import { ArrowRight, CheckCircle2, Clock, FilePlus2, FolderKanban, RotateCcw } from 'lucide-react';
import {
  CHANNEL_LABELS,
  type ClaimRecord,
  type DashboardIndicators,
  type UserProfile,
} from '../types/claims';
import { formatShortDate } from '../utils/formatters';
import { StatusIndicator } from './StatusBadge';
import { AdminCharts } from './AdminCharts';

interface DashboardSummaryProps {
  profile: UserProfile;
  claims: ClaimRecord[];
  indicators: DashboardIndicators;
  loading: boolean;
  onCreateNew: () => void;
  onOpenClaim: (claim: ClaimRecord) => void;
  onGoToQueue: () => void;
}

export function DashboardSummary({
  profile,
  claims,
  indicators,
  loading,
  onCreateNew,
  onOpenClaim,
  onGoToQueue,
}: DashboardSummaryProps) {
  const recentClaims = claims.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Encabezado contextual */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#66545C]">
            {profile.role === 'SUPERVISOR'
              ? 'Vista global de postventa · Todos los usuarios'
              : 'Seguimiento de mis solicitudes · Mis reclamos'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#21171B] tracking-tight">
            {profile.role === 'SUPERVISOR' ? 'Panel de indicadores' : 'Resumen de mis reclamos'}
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {profile.role !== 'SUPERVISOR' && <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8C3B58] hover:bg-[#732E47] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            <span>Registrar reclamo</span>
          </button>}
        </div>
      </div>

      {/* Grilla de Indicadores reales de Firestore */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E7DDE1] rounded-xl p-5">
          <div className="flex items-center justify-between text-[#66545C]">
            <span className="text-xs font-medium">Total de reclamos</span>
            <FolderKanban className="w-4 h-4 text-[#8C3B58]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono tabular-nums text-[#21171B]">
            {loading ? '—' : indicators.total}
          </p>
          <p className="mt-1.5 text-xs text-[#66545C]">
            {profile.role === 'SUPERVISOR'
              ? 'Registrados en la plataforma'
              : 'Registrados por ti'}
          </p>
        </div>

        <div className="bg-white border border-[#E7DDE1] rounded-xl p-5">
          <div className="flex items-center justify-between text-[#66545C]">
            <span className="text-xs font-medium">En revisión</span>
            <Clock className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono tabular-nums text-[#B45309]">
            {loading ? '—' : indicators.pending}
          </p>
          <p className="mt-1.5 text-xs text-[#66545C]">
            En revisión por administración
          </p>
        </div>

        <div className="bg-white border border-[#E7DDE1] rounded-xl p-5">
          <div className="flex items-center justify-between text-[#66545C]">
            <span className="text-xs font-medium">Casos aprobados</span>
            <CheckCircle2 className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono tabular-nums text-[#15803D]">
            {loading ? '—' : indicators.approved}
          </p>
          <p className="mt-1.5 text-xs text-[#66545C]">
            Decisiones aprobadas por administración
          </p>
        </div>

        <div className="bg-white border border-[#E7DDE1] rounded-xl p-5">
          <div className="flex items-center justify-between text-[#66545C]">
            <span className="text-xs font-medium">Casos rechazados</span>
            <RotateCcw className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono tabular-nums text-[#B91C1C]">
            {loading ? '—' : indicators.rejected}
          </p>
          <p className="mt-1.5 text-xs text-[#66545C]">
            Con decisión fundada del administrador
          </p>
        </div>
      </div>

      {profile.role === 'SUPERVISOR' && <div className="grid grid-cols-2 sm:grid-cols-4 gap-4" aria-label="Indicadores de inteligencia artificial">
        {[
          ['Casos analizados con IA', claims.filter(c => c.aiSummary).length],
          ['Sin criterio', claims.filter(c => c.aiSummary?.cobertura === 'SIN_CRITERIO').length],
          ['Cobertura parcial', claims.filter(c => c.aiSummary?.cobertura === 'PARCIAL').length],
          ['Urgencia alta', claims.filter(c => c.aiSummary?.urgencia === 'Alta').length],
        ].map(([label, value]) => <div key={label} className="bg-white border border-[#E7DDE1] rounded-xl p-5">
          <p className="text-xs text-[#66545C]">{label}</p>
          <p className="mt-3 text-2xl font-mono font-semibold">{loading ? '—' : value}</p>
        </div>)}
      </div>

      }

      {profile.role === 'SUPERVISOR' && <AdminCharts claims={claims} loading={loading}/>}
      {/* Tabla de Actividad Reciente */}
      <div className="bg-white border border-[#E7DDE1] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7DDE1] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#21171B]">
              Reclamos recientes
            </h2>
            <p className="text-xs text-[#66545C] mt-0.5">
              Sincronizados en tiempo real desde Cloud Firestore
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToQueue}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C3B58] hover:text-[#732E47] whitespace-nowrap shrink-0"
          >
            <span>
              {profile.role === 'SUPERVISOR' ? 'Ir al panel completo' : 'Ver todos mis casos'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-11 bg-[#F7F3F4] rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : recentClaims.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#21171B]">
              Aún no hay reclamos registrados
            </p>
            <p className="text-xs text-[#66545C] mt-1 max-w-md mx-auto">
              Registra el primer caso de postventa para obtener su número único de caso y comenzar el flujo de aprobación.
            </p>
            {profile.role !== 'SUPERVISOR' && <button
              type="button"
              onClick={onCreateNew}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#8C3B58] hover:bg-[#732E47] text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Registrar primer reclamo</span>
            </button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7DDE1] bg-[#FAF6F8] text-xs font-medium text-[#66545C]">
                  <th className="py-3 px-6 whitespace-nowrap">N° Caso</th>
                  <th className="py-3 px-4">Asunto</th>
                  <th className="py-3 px-4 whitespace-nowrap">Canal</th>
                  {profile.role === 'SUPERVISOR' && (
                    <th className="py-3 px-4 whitespace-nowrap">Usuario</th>
                  )}
                  <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Ingreso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7EA] text-sm">
                {recentClaims.map((claim) => (
                  <tr
                    key={claim.caseNumber}
                    onClick={() => onOpenClaim(claim)}
                    className="hover:bg-[#FAF6F8] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-6 font-mono text-xs font-medium text-[#21171B] tabular-nums whitespace-nowrap">
                      {claim.caseNumber}
                    </td>
                    <td className="py-3.5 px-4 text-[#21171B] font-medium max-w-xs truncate">
                      {claim.subject}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66545C] whitespace-nowrap">
                      {CHANNEL_LABELS[claim.channel]}
                    </td>
                    {profile.role === 'SUPERVISOR' && (
                      <td className="py-3.5 px-4 text-xs text-[#4B3A42] whitespace-nowrap">
                        {claim.executiveName}
                      </td>
                    )}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusIndicator status={claim.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono text-xs text-[#66545C] tabular-nums whitespace-nowrap">
                      {formatShortDate(claim.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
