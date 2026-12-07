import { useMemo, useState } from 'react';
import type { ClaimRecord } from '../types/claims';

const dayKey=(date:Date)=>date.toLocaleDateString('sv-SE',{timeZone:'America/Santiago'});
const colors=['#B7791F','#527968','#AF5262','#A1A1AA'];

export function AdminCharts({claims,loading}:{claims:ClaimRecord[];loading:boolean}) {
  const [period,setPeriod]=useState('30');
  const now=new Date();
  const {filtered,days,categories,states}=useMemo(()=>{
    const today=new Date();
    const cutoff=new Date(today);cutoff.setDate(cutoff.getDate()-Number(period)+1);
    const filtered=period==='all'?claims:claims.filter(c=>c.createdAt&&dayKey(c.createdAt.toDate())>=dayKey(cutoff));
    const days=Array.from({length:7},(_,i)=>{
      const date=new Date(today);date.setDate(date.getDate()-6+i);
      return {key:dayKey(date),label:date.toLocaleDateString('es-CL',{day:'2-digit',month:'short',timeZone:'America/Santiago'}),count:0};
    });
    const categories=new Map<string,number>();
    for(const claim of filtered){
      const day=claim.createdAt&&days.find(d=>d.key===dayKey(claim.createdAt!.toDate()));
      if(day)day.count++;
      const category=claim.aiSummary?.categoria||'Sin clasificar';categories.set(category,(categories.get(category)||0)+1);
    }
    const states=[['PENDIENTE_APROBACION','En revisión'],['APROBADO','Aprobados'],['RECHAZADO','Rechazados'],['DEVUELTO_CORRECCION','En corrección']].map(([status,label])=>({status,label,count:filtered.filter(c=>c.status===status).length}));
    return {filtered,days,states,categories:[...categories].sort((a,b)=>b[1]-a[1])};
  },[claims,period,dayKey(now)]);
  const total=filtered.length;
  const maximum=Math.max(1,...days.map(d=>d.count));
  let cumulative=0;
  return <section className="space-y-4" aria-label="Gráficos de administración">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="font-serif text-2xl">La atención, en perspectiva</h2><p className="text-xs text-[#66545C] mt-1">Gráficos del período seleccionado · Actualización en tiempo real</p></div>
      <label className="text-xs text-[#66545C] flex gap-2 items-center">Período<select value={period} onChange={e=>setPeriod(e.target.value)} className="bg-white border border-[#DFD2D7] rounded-lg p-2 text-sm text-[#21171B]">
        <option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="all">Todo el historial</option>
      </select></label>
    </div>
    {loading?<p role="status" className="rounded-xl bg-white border p-8 text-sm">Cargando gráficos…</p>:<>
      <div className="grid xl:grid-cols-2 gap-5">
        <article className="rounded-2xl bg-white border border-[#E7DDE1] p-6">
          <h3 className="font-semibold">Estado de los reclamos</h3><p className="text-xs text-[#66545C] mt-1">Distribución de {total} solicitudes</p>
          <div className="flex flex-wrap items-center justify-center gap-6 mt-5">
            <svg viewBox="0 0 180 180" className="w-44 h-44 shrink-0" role="img" aria-label={states.map(s=>`${s.label}: ${s.count}`).join('. ')}>
              <circle cx="90" cy="90" r="65" fill="none" stroke="#F1EAED" strokeWidth="21"/>
              {states.map((state,i)=>{const portion=total?state.count/total*100:0;const offset=-cumulative;cumulative+=portion;
                return <circle key={state.status} cx="90" cy="90" r="65" pathLength="100" fill="none" stroke={colors[i]} strokeWidth="21" strokeDasharray={`${portion} ${100-portion}`} strokeDashoffset={offset} transform="rotate(-90 90 90)"><title>{state.label}: {state.count}</title></circle>;
              })}
              <text x="90" y="88" textAnchor="middle" fontSize="29" fontWeight="600" fill="#21171B">{total}</text><text x="90" y="110" textAnchor="middle" fontSize="11" fill="#66545C">reclamos</text>
            </svg>
            <ul className="space-y-3 flex-1 min-w-36 text-sm">{states.map((state,i)=><li key={state.status} className="flex justify-between gap-4"><span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{background:colors[i]}}/>{state.label}</span><strong>{state.count}</strong></li>)}</ul>
          </div>
        </article>
        <article className="rounded-2xl bg-white border border-[#E7DDE1] p-6">
          <h3 className="font-semibold">Ingresos de los últimos 7 días</h3><p className="text-xs text-[#66545C] mt-1">Cantidad diaria · Hora de Chile</p>
          <svg viewBox="0 0 420 240" className="w-full mt-5" role="img" aria-label={days.map(day=>`${day.label}: ${day.count}`).join('. ')}>
            {[0,0.5,1].map(fraction=><g key={fraction}><line x1="35" x2="410" y1={190-fraction*150} y2={190-fraction*150} stroke="#EFE7EA"/><text x="25" y={194-fraction*150} textAnchor="end" fill="#66545C" fontSize="11">{Math.round(maximum*fraction)}</text></g>)}
            {days.map((day,i)=><g key={day.key}><rect x={48+i*51} y={190-day.count/maximum*150} width="28" height={day.count/maximum*150} rx="5" fill={i===6?'#8C3B58':'#D9B7C5'}><title>{day.label}: {day.count} reclamos</title></rect>
              <text x={62+i*51} y={182-day.count/maximum*150} textAnchor="middle" fontSize="12" fill="#8C3B58">{day.count}</text>
              <text x={62+i*51} y="216" textAnchor="middle" fontSize="10" fill="#66545C">{day.label}</text></g>)}
          </svg>
        </article>
      </div>
      <article className="rounded-2xl bg-white border border-[#E7DDE1] p-6">
        <h3 className="font-semibold">Motivos de contacto</h3><p className="text-xs text-[#66545C] mt-1">Clasificación de los reclamos del período</p>
        {!categories.length?<p className="text-sm text-[#66545C] mt-6">No hay reclamos para el período seleccionado.</p>:<ul className="grid md:grid-cols-2 gap-x-10 gap-y-5 mt-5">{categories.map(([name,count])=><li key={name}>
          <div className="flex justify-between gap-3 text-sm mb-2"><span>{name}</span><span className="font-semibold">{count} <span className="font-normal text-[#66545C] text-xs">({Math.round(count/total*100)}%)</span></span></div>
          <div className="h-2 rounded-full bg-[#F3ECEF]"><div className="h-full rounded-full bg-[#8C3B58]" style={{width:`${count/total*100}%`}}/></div>
        </li>)}</ul>}
      </article>
    </>}
  </section>;
}
