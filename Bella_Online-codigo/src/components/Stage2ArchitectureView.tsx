import { BookOpenCheck, Cpu, Database, FileSpreadsheet, Layers } from 'lucide-react';

export function Stage2ArchitectureView() {
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <p className="text-xs font-medium text-[#66545C]">
          Diplomado IA Aplicada a los Negocios · Universidad de Chile · Módulo 4
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[#21171B] tracking-tight">
          Arquitectura · Agentes de IA y Datos
        </h1>
        <p className="mt-2 text-sm text-[#66545C] max-w-3xl leading-relaxed">
          El análisis comienza automáticamente al registrar un reclamo. El servidor autentica al usuario, lee el relato original, ejecuta los tres agentes y guarda sus resultados. Cada borrador requiere aprobación humana.
        </p>
      </div>

      {/* Pipeline de 3 Agentes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between text-[#8C3B58]">
            <span className="text-xs font-mono font-semibold">01 · AGENTE</span>
            <Cpu className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#21171B]">
            Agente Clasificador
          </h2>
          <p className="text-xs text-[#66545C] leading-relaxed">
            Recibe el relato original e identifica categoría, urgencia, sentimiento y una cita literal como evidencia.
          </p>
          <p className="text-[11px] font-mono text-[#8E7A83]">
            Contrato: ClassifierAgentInput → ClassifierAgentOutput
          </p>
        </div>

        <div className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between text-[#8C3B58]">
            <span className="text-xs font-mono font-semibold">02 · AGENTE</span>
            <BookOpenCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#21171B]">
            Agente Buscador de Políticas
          </h2>
          <p className="text-xs text-[#66545C] leading-relaxed">
            Consulta las 8 políticas de postventa, las 7 condiciones comerciales y las 2 reglas generales. Identifica cobertura, citas y antecedentes faltantes por solicitud.
          </p>
          <p className="text-[11px] font-mono text-[#8E7A83]">
            Contrato: PolicySearchAgentInput → PolicySearchAgentOutput
          </p>
        </div>

        <div className="bg-white border border-[#E7DDE1] rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between text-[#8C3B58]">
            <span className="text-xs font-mono font-semibold">03 · AGENTE</span>
            <Layers className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#21171B]">
            Agente Redactor
          </h2>
          <p className="text-xs text-[#66545C] leading-relaxed">
            Prepara una respuesta fundamentada en los fragmentos recuperados y la deja pendiente de aprobación del administrador. No realiza envíos.
          </p>
          <p className="text-[11px] font-mono text-[#8E7A83]">
            Contrato: RedactorAgentInput → RedactorAgentOutput
          </p>
        </div>
      </div>

      {/* Gobernanza de Datasets */}
      <div className="bg-white border border-[#E7DDE1] rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <Database className="w-4 h-4 text-[#8C3B58]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#21171B]">
            Separación estricta de conocimiento y evaluación
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-[#4B3A42] leading-relaxed">
          <div className="bg-[#FAF8F7] border border-[#E7DDE1] rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#21171B]">
              <FileSpreadsheet className="w-4 h-4 text-[#8C3B58]" aria-hidden="true" />
              <span>Corpus autorizado para agentes (Etapa 2)</span>
            </div>
            <ul className="list-disc list-inside space-y-1 text-[#66545C]">
              <li>Catálogo versionado: reglas generales, condiciones comerciales y políticas.</li>
              <li>Solo el relato del caso actual se utiliza como entrada.</li>
              <li>El banco y sus respuestas esperadas se reservan para evaluación.</li>
            </ul>
          </div>

          <div className="bg-[#FAF8F7] border border-[#E7DDE1] rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#21171B]">
              <Database className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <span>Aislamiento de evaluación (Zero Data Leakage)</span>
            </div>
            <p className="text-[#66545C]">
              Las clasificaciones esperadas y el anexo de evaluación se tipan en <code className="font-mono text-[#21171B]">IsolatedEvaluationReference</code>, separados físicamente del corpus que consultan los agentes para evitar contaminación de evaluación.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
