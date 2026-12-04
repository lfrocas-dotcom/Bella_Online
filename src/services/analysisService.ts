import { postApi } from './apiClient';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import type { AnalysisRun, AnalysisState } from '../types/analysis';

export function requestAnalysis(claimId: string): Promise<{status:string;cached:boolean}> {
  return postApi('/api/claims/'+encodeURIComponent(claimId)+'/analyze',{});
}

export function useClaimAnalysis(claimId: string, includeRuns = true) {
  const [state, setState] = useState<AnalysisState | null>(null);
  const [runs, setRuns] = useState<AnalysisRun[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [clock, setClock] = useState(Date.now());
  useEffect(() => {
    setState(null); setRuns([]); setError(null); setLoading(true);
    const onError = () => { setError('No se pudo cargar el análisis. Verifica la conexión y las reglas de Firestore.'); setLoading(false); };
    const stopState = onSnapshot(doc(db, 'claims', claimId, 'analysisState', 'current'), snap => {
      setState(snap.exists() ? snap.data() as AnalysisState : null); setLoading(false);
    }, onError);
    const stopRuns = includeRuns ? onSnapshot(query(collection(db, 'claims', claimId, 'analysisRuns'), orderBy('startedAt', 'desc'), limit(20)), snap => {
      setRuns(snap.docs.map(d => d.data() as AnalysisRun));
    }, onError) : () => {};
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => { stopState(); stopRuns(); clearInterval(timer); };
  }, [claimId, includeRuns]);
  const running = state?.status === 'EN_CURSO' && state.leaseUntil > clock;
  return { state, runs, error, loading, running };
}
