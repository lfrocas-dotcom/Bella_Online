import { CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { STATUS_LABELS, type ClaimStatus } from '../types/claims';

interface StatusIndicatorProps {
  status: ClaimStatus;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  if (status === 'APROBADO') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{STATUS_LABELS[status]}</span>
      </span>
    );
  }

  if (status === 'DEVUELTO_CORRECCION' || status === 'RECHAZADO') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] whitespace-nowrap">
        <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{STATUS_LABELS[status]}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}
