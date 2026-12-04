# Gobierno y seguridad de Bella Online

## Roles y compatibilidad

Hay dos experiencias: Usuario y Administrador. Los valores internos EJECUTIVO y SUPERVISOR se conservan para que los perfiles y casos anteriores sigan disponibles. El registro público crea un Usuario; la cuenta principal verificada conserva la gestión de roles. Los usuarios consultan sus propios casos y los administradores consultan todos.

## Registro y análisis automático

El cliente envía el relato original, asunto, canal e ID de solicitud a POST /api/claims. El servidor verifica el token de Firebase y el perfil, valida los campos, persiste el caso con su evento y ejecuta automáticamente los tres agentes. Una solicitud repetida con el mismo ID no crea otro caso. No se permiten escrituras directas de creación desde el cliente.

La operación de reintento recibe únicamente el ID del caso y está reservada al Administrador. Los datos del usuario se leen de Firestore. La IA nunca aprueba, rechaza, envía respuestas ni ejecuta acciones financieras.

## Decisiones

El Administrador puede aprobar un reclamo pendiente solo si hay un análisis COMPLETADO y un borrador IA vigente asociado a esa ejecución. Para rechazar debe indicar un motivo de al menos cinco caracteres; puede hacerlo aunque falle la IA. APROBADO y RECHAZADO son decisiones finales. La devolución para corrección se conserva únicamente como historial de casos antiguos.

Cada decisión verifica por transacción la versión revisada y crea un evento atómico con el texto y la versión exactos. Los usuarios no pueden aprobar, rechazar ni modificar borradores. La interfaz del usuario muestra la respuesta cuando está aprobada y el motivo cuando el caso está rechazado.

## Trazabilidad y concurrencia

Solo el servidor escribe analysisState, analysisRuns, aiSummary y el origen IA. El historial detallado de agentes es exclusivo del Administrador; el usuario puede consultar el estado de su caso. Cada ejecución registra ID, autor, hash del relato, versión de políticas, etapas, horas y errores técnicos separados de SIN_CRITERIO.

Las reservas se adquieren y finalizan por transacción y expiran para recuperar procesos interrumpidos. Si se modifica el caso o se registra una decisión durante el análisis, el resultado anterior se conserva como DESACTUALIZADO y no reemplaza esa decisión. Un fallo deja el reclamo guardado y permite reintentar.

## Entornos y verificación

Los emuladores usan un proyecto demo- y se limitan a localhost. El backend rechaza hosts de emuladores en producción. En esta entrega la clave Gemini también se carga desde .env.example por decisión explícita del equipo; las variables del alojamiento y .env tienen prioridad. El frontend no recibe la clave.

Pruebas: npm test, npm run test:rules y npm run test:local-flow. La suite de reglas utiliza demo-bella-rules, separada de los datos de demostración en demo-bella-online. El archivo histórico firestore.rules.test.ts es un inventario de escenarios; la suite ejecutable está en tests/firestore.test.mjs.
