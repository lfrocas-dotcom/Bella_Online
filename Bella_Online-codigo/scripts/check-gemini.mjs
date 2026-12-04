import '../server/env.mjs';
if (!process.env.GEMINI_API_KEY) throw new Error('Configura GEMINI_API_KEY en el entorno, .env o .env.example.');
const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
  headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY }, signal: AbortSignal.timeout(20000),
});
if (!response.ok) {
  console.error(`Gemini rechazó la configuración (HTTP ${response.status}). Verifica que sea una clave de Gemini API vigente.`);
  process.exitCode=1;
} else {
  const data=await response.json();
  const models=(data.models||[]).filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name.replace(/^models\//,''));
  console.log('Modelos disponibles para generar contenido:', models.join(', '));
  if (!process.env.GEMINI_MODEL || !models.includes(process.env.GEMINI_MODEL)) {
    console.error('Configura GEMINI_MODEL en el entorno, .env o .env.example con uno de los IDs disponibles.'); process.exitCode=1;
  } else console.log('Clave y modelo configurados. No se ha generado contenido ni enviado reclamos.');
}
