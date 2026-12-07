import { useState } from 'react';
import { requestAnalysis, useClaimAnalysis } from '../services/analysisService';
import { formatServerTimestamp } from '../utils/formatters';

export function ClaimAnalysisPanel({ claimId, editable, analysis }: {
  claimId: string;
  editable: boolean;
  analysis: ReturnType<typeof useClaimAnalysis>;
}) {
  const { state, runs, error, loading, running } = analysis;
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [requestError, setRequestError] = useState('');
  const current = runs.find(run => run.runId === state?.runId);
  const result = current?.result;
  const handleAnalyze = async () => {
    setBusy(true); setRequestError(''); setFeedback('');
    try {
      const response = await requestAnalysis(claimId);
      setFeedback(response.status === 'DESACTUALIZADO'
        ? 'El caso cambió durante el análisis. Se conservó el resultado en el historial sin reemplazar el borrador.'
        : response.cached ? 'Este relato ya fue analizado. Se conserva el resultado y el borrador actual.'
          : 'Análisis guardado. El borrador requiere aprobación del administrador.');
    } catch (err) { setRequestError(err instanceof Error ? err.message : 'Error al analizar.'); }
    finally { setBusy(false); }
  };
  return <section className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-4" aria-label="Análisis con inteligencia artificial">
    <div className="flex flex-wrap justify-between items-center gap-3">
      <h2 className="font-semibold text-[#21171B]">Análisis automático con IA</h2>
      {editable && (!state || state.status === 'ERROR' || state.status === 'DESACTUALIZADO' || (state.status === 'EN_CURSO' && !running)) && <button type="button" disabled={busy || running || loading || !!error} onClick={handleAnalyze}
        className="px-4 py-2 rounded-lg bg-[#8C3B58] text-white text-sm disabled:opacity-50">
        {busy || running ? 'Analizando…' : state?.status === 'ERROR' || (state?.status === 'EN_CURSO' && !running) ? 'Reintentar análisis' : 'Reintentar análisis'}
      </button>}
    </div>
    <p className="text-xs text-[#66545C]">Clasificación → búsqueda de políticas → redacción. La respuesta pasa al área correspondiente para su revisión y aprobación.</p>
    {running && <p role="status" className="text-sm">Análisis en curso. Última etapa completada: {state?.stage || 'iniciando'}. Puedes volver a abrir este caso para consultar el resultado.</p>}
    {state?.status === 'EN_CURSO' && !running && <p className="text-sm text-amber-800">La ejecución dejó de responder. Puedes reintentar sin crear otro caso.</p>}
    {(error || requestError || current?.error) && <p role="alert" className="text-sm text-red-800">{error || requestError || current?.error?.message}</p>}
    {feedback && <p role="status" className="text-sm text-[#66545C]">{feedback}</p>}
    {current?.status === 'DESACTUALIZADO' && <p className="text-sm text-amber-800">Este resultado corresponde a una versión anterior y no reemplazó la decisión ni el borrador actual.</p>}
    {result && <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Object.entries({ Categoría: result.clasificacion.categoria, Urgencia: result.clasificacion.urgencia, Sentimiento: result.clasificacion.sentimiento, Cobertura: result.cobertura }).map(([label, value]) =>
          <div key={label}><dt className="text-xs text-[#66545C]">{label}</dt><dd className="font-medium">{value}</dd></div>)}
      </dl>
      <blockquote className="border-l-4 border-[#8C3B58] pl-3 whitespace-pre-wrap">“{result.clasificacion.evidencia}”</blockquote>
      {result.solicitudes.map((s, i) => <article key={i} className="border border-[#E7DDE1] rounded-lg p-3 space-y-2">
        <p className="font-medium">{s.motivo}</p>
        <p>{s.id ? `${s.id} · versión ${result.versionPoliticas}` : 'SIN_CRITERIO · requiere revisión del administrador'}</p>
        {s.cita && <p className="text-xs whitespace-pre-wrap">{s.cita}</p>}
        {s.condiciones.map((c, j) => <p key={j} className="text-xs whitespace-pre-wrap"><strong>{c.id}:</strong> {c.cita}</p>)}
        <p className="text-xs"><strong>Antecedentes faltantes:</strong> {s.faltantes.length ? s.faltantes.join('; ') : 'Ninguno identificado.'}</p>
      </article>)}
    </div>}
    {!!runs.length && <details className="text-xs text-[#66545C]"><summary className="cursor-pointer">Historial de análisis ({runs.length})</summary>
      <ol className="space-y-3 mt-3">{runs.map(run => <li key={run.runId} className="border-t pt-2 space-y-1">
        <p>{run.status} · {run.actorName} · {formatServerTimestamp(run.startedAt)}</p>
        <p>Políticas {run.versionPoliticas} · Etapas completadas: {Object.keys(run.stages || {}).join(', ') || 'ninguna'}</p>
        <p className="break-all">Ejecución: {run.runId} · Relato: {run.sourceVersion.slice(0, 12)}</p>
        {run.error && <p>{run.error.code}: {run.error.message}</p>}
        {run.result && <details><summary>Ver borrador conservado</summary><p className="whitespace-pre-wrap mt-2">{run.result.borrador}</p></details>}
      </li>)}</ol>
    </details>}
  </section>;
}
