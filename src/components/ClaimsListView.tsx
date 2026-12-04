import { useMemo, useState } from 'react';
import { FilePlus2, Search } from 'lucide-react';
import {
  CHANNEL_LABELS,
  type ClaimChannel,
  type ClaimRecord,
  type ClaimStatus,
  type UserProfile,
} from '../types/claims';
import { formatShortDate } from '../utils/formatters';
import { StatusIndicator } from './StatusBadge';

interface ClaimsListViewProps {
  profile: UserProfile;
  claims: ClaimRecord[];
  loading: boolean;
  onSelectClaim: (claim: ClaimRecord) => void;
  onCreateNew: () => void;
}

type StatusFilter = 'TODOS' | ClaimStatus;
type ChannelFilter = 'TODOS' | ClaimChannel;

export function ClaimsListView({
  profile,
  claims,
  loading,
  onSelectClaim,
  onCreateNew,
}: ClaimsListViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('TODOS');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('TODOS');

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return claims.filter((item) => {
      if (statusFilter !== 'TODOS' && item.status !== statusFilter) {
        return false;
      }
      if (channelFilter !== 'TODOS' && item.channel !== channelFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.caseNumber.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.executiveName.toLowerCase().includes(q) ||
        item.executiveEmail.toLowerCase().includes(q)
      );
    });
  }, [claims, searchQuery, statusFilter, channelFilter]);

  const isSupervisor = profile.role === 'SUPERVISOR';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#66545C]">
            {isSupervisor
              ? 'Administración de reclamos · Todos los usuarios'
              : 'Bandeja restringida · Solamente casos propios'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#21171B] tracking-tight">
            {isSupervisor ? 'Administración de reclamos' : 'Mis Reclamos'}
          </h1>
        </div>

        {!isSupervisor && <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8C3B58] hover:bg-[#732E47] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" aria-hidden="true" />
          <span>Nuevo reclamo</span>
        </button>}
      </div>

      {/* Barra de filtros */}
      <div className="bg-white border border-[#E7DDE1] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#8E7A83] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isSupervisor
                ? 'Buscar por N° caso, asunto o usuario...'
                : 'Buscar por N° caso o asunto...'
            }
            className="w-full pl-10 pr-3.5 py-2 text-sm bg-[#FAF8F7] border border-[#DFD2D7] rounded-lg text-[#21171B] placeholder:text-[#9F8C94] focus:outline-none focus:border-[#8C3B58] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Filtro por estado (botones segmentados) */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#F4EFF1] rounded-lg">
            {(
              [
                { id: 'TODOS', label: 'Todos' },
                { id: 'PENDIENTE_APROBACION', label: 'Pendientes' },
                { id: 'APROBADO', label: 'Aprobados' },
                { id: 'RECHAZADO', label: 'Rechazados' },
                { id: 'DEVUELTO_CORRECCION', label: 'Histórico: corrección' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#21171B] shadow-xs'
                    : 'text-[#66545C] hover:text-[#21171B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por canal"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value as ChannelFilter)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#DFD2D7] rounded-lg text-[#21171B] focus:outline-none focus:border-[#8C3B58]"
          >
            <option value="TODOS">Todos los canales</option>
            <option value="FORMULARIO_WEB">Formulario web</option>
            <option value="CORREO_ELECTRONICO">Correo electrónico</option>
          </select>
        </div>
      </div>

      {/* Tabla principal */}
      <div className="bg-white border border-[#E7DDE1] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-12 bg-[#F7F3F4] rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : filteredClaims.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#21171B]">
              No hay reclamos que coincidan con los filtros seleccionados
            </p>
            <p className="text-xs text-[#66545C] mt-1">
              Ajusta la búsqueda o registra un nuevo reclamo en el sistema.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7DDE1] bg-[#FAF6F8] text-xs font-medium text-[#66545C]">
                  <th className="py-3 px-6 whitespace-nowrap">N° Caso</th>
                  <th className="py-3 px-4">Asunto</th>
                  <th className="py-3 px-4 whitespace-nowrap">Canal</th>
                  {isSupervisor && (
                    <th className="py-3 px-4 whitespace-nowrap">Usuario</th>
                  )}
                  <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                  <th className="py-3 px-4 whitespace-nowrap">Última decisión</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Ingreso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7EA] text-sm">
                {filteredClaims.map((claim) => (
                  <tr
                    key={claim.caseNumber}
                    onClick={() => onSelectClaim(claim)}
                    className="hover:bg-[#FAF6F8] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-6 font-mono text-xs font-semibold text-[#8C3B58] tabular-nums whitespace-nowrap">
                      {claim.caseNumber}
                    </td>
                    <td className="py-3.5 px-4 text-[#21171B] font-medium max-w-xs truncate">
                      {claim.subject}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66545C] whitespace-nowrap">
                      {CHANNEL_LABELS[claim.channel]}
                    </td>
                    {isSupervisor && (
                      <td className="py-3.5 px-4 text-xs text-[#4B3A42] whitespace-nowrap">
                        {claim.executiveName}
                      </td>
                    )}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusIndicator status={claim.status} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66545C] whitespace-nowrap">
                      {claim.lastDecisionByName ? (
                        <span>
                          {claim.lastDecisionByName} ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatShortDate(claim.lastDecisionAt)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[#9F8C94]">Sin decisión aún</span>
                      )}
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
