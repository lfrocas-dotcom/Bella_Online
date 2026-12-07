# Bella Online — integración del Paso 4

Aplicación React con Firebase Auth y Firestore. Un servidor Node autentica al solicitante, lee el relato por ID y ejecuta clasificación, búsqueda de políticas y redacción con Gemini. El análisis se inicia automáticamente al registrar el reclamo. Hay dos experiencias: Usuario (registro y consulta de reclamos propios) y Administrador (revisión, aprobación o rechazo con motivo). No hay envíos automáticos. Los identificadores internos EJECUTIVO y SUPERVISOR se conservan para abrir perfiles y casos existentes; sus etiquetas visibles son Usuario y Administrador.

## Ejecutar localmente sin acceso a Firebase

### Conexión al nuevo Firebase online

La configuración pública apunta a `bella-online-7c477`, base `(default)`, con `lfrocas@gmail.com` como administrador principal. En este equipo `.env` ya está preparado para usar Firebase online y el archivo privado `firebase-service-account.json`; ambos quedan excluidos de Git y del contenedor. Se verificó el acceso de lectura del servidor a Authentication y Firestore.

Antes del primer acceso con Google, autorizar `localhost` y `127.0.0.1` en Authentication → Configuración → Dominios autorizados. Iniciar con `./scripts/local.ps1 dev` y usar **Continuar con Google** con la cuenta administradora. No ejecutar el sembrado de emuladores en este modo. Las cuentas locales anteriores no se han migrado al proyecto real; los usuarios nuevos se registran desde la app.

Para comprobar la conexión del backend ejecutar `npm run check:firebase`. Para volver al entorno de emuladores, restaurar `.env.emulators` sobre `.env` y reiniciar la aplicación. El respaldo y las credenciales privadas no deben subirse al repositorio.

### Entorno de emuladores

Requisitos: Node **24.12 o superior**, npm y Java 21 (para el emulador de Firestore).

Desde esta carpeta:

```powershell
npm ci
Copy-Item .env.example .env
```

Si `.env` ya existe, conservarlo. El servidor busca `GEMINI_API_KEY` y `GEMINI_MODEL` primero en las variables del alojamiento, luego en `.env` y finalmente en `.env.example`. En esta entrega la clave y el modelo también están guardados en `.env.example` por decisión del equipo. Git incluye ese archivo y el contenedor del backend lo incorpora. `npm run check:gemini` permite consultar los modelos disponibles sin enviar reclamos. Mantener ambos indicadores de emuladores en `.env` en `true` para trabajar aislado del proyecto real. El archivo de ejemplo solo aporta clave y modelo al servidor; sus opciones de emulación no se aplican automáticamente.

En la primera terminal:

```powershell
npm run emulators:fresh
```

Con los emuladores listos, en otra terminal:

```powershell
npm run seed:local
npm run dev
```

Abrir **http://localhost:3000**. Cuentas ficticias locales:

En este equipo también se prepararon runtimes portátiles en la carpeta hermana `.tools`. Para utilizarlos sin modificar Windows, ejecutar `./scripts/local.ps1 emulators` en una terminal; luego `./scripts/local.ps1 seed` y `./scripts/local.ps1 dev` en otra. En otros equipos instalar los requisitos indicados arriba o proporcionar esos runtimes. No subir `.tools` al repositorio de la aplicación.

| Correo | Rol | Contraseña |
| --- | --- | --- |
| usuario@bella.local | Usuario | BellaLocal2026! |
| admin@bella.local | Administrador | BellaLocal2026! |
| usuario1@bella.local | Usuario de prueba 1 | BellaLocal2026! |
| usuario2@bella.local | Usuario de prueba 2 | BellaLocal2026! |
| usuario3@bella.local | Usuario de prueba 3 | BellaLocal2026! |

Las tres cuentas de prueba empiezan sin reclamos propios. Cada una consulta únicamente sus casos. Volver a ejecutar el sembrado conserva los reclamos que se hayan registrado después.

Los datos locales no se envían al Firebase original. Los relatos analizados sí se envían a Gemini. Para conservar usuarios y casos, detener el emulador con Ctrl+C y esperar su exportación. Las siguientes sesiones usan `npm run emulators` para importar `.emulator-data`. No usar `emulators:fresh` si se quieren recuperar datos previos.

La interfaz de los emuladores está en http://127.0.0.1:4000. No publicar ni compartir estos emuladores como backend de producción.

## Probar el flujo

1. Ingresar como Usuario y registrar un reclamo con su relato original.
2. El servidor guarda el caso, ejecuta la IA automáticamente y abre la ficha al terminar. No hay un botón de análisis para el usuario.
3. El usuario consulta el estado y recibe la respuesta cuando el Administrador la aprueba.
4. Ingresar como Administrador para revisar clasificación, políticas, citas, faltantes y borrador.
5. Aprobar el reclamo o rechazarlo indicando un motivo de al menos cinco caracteres. Un rechazo es una decisión final; la antigua devolución para corrección queda solo como historial.
6. Si falla Gemini, el caso permanece guardado. El Administrador puede reintentar el análisis o rechazar con fundamento; no puede aprobar el texto inicial de espera.
7. Recargar, abrir una nueva sesión y consultar los indicadores y el historial. Aprobado significa respuesta validada, no solución ejecutada ni envío realizado.

Un doble clic o solicitudes simultáneas no duplican la ejecución. Un fallo conserva las etapas terminadas y permite reintentar. Una ejecución interrumpida puede retomarse después de vencer su reserva de tres minutos. Si el caso cambia mientras trabaja Gemini, el resultado se conserva como `DESACTUALIZADO` sin sustituir el borrador o la decisión.

## Validación automática

```powershell
npm run lint
npm test
npm run build
```

Con los emuladores habituales detenidos, ejecutar la suite de reglas en un entorno limpio:

```powershell
npm run test:rules
```

`server/*.test.mjs` prueba validaciones, cobertura, concurrencia, reintentos, errores, acceso HTTP y protección de decisiones. `tests/firestore.test.mjs` comprueba las reglas contra Firestore emulado. Los casos del banco y su pauta no están incluidos y nunca deben añadirse al corpus de los agentes.

Con emuladores, cuentas sembradas y API local en ejecución, la siguiente prueba usa Gemini real con un relato ficticio y verifica registro, análisis automático, permisos de Usuario/Administrador, aprobación y recuperación después de iniciar otra sesión. Consume las llamadas de generación correspondientes a un análisis:

```powershell
$env:RUN_LIVE_GEMINI='true'
npm run test:local-flow
```

Si el proveedor falla temporalmente, se conserva el caso y puede reintentarse desde la vista del Administrador. Cada ejecución de esta prueba crea un caso ficticio nuevo. La evidencia se guarda en `.local-tests/live-result.json`.

## Archivos principales

- `server/index.mjs`: servidor HTTP; puerto local 3001.
- `server/claims-service.mjs`: registro autenticado e inicio automático del análisis; reutiliza el mismo ID para reintentos de una solicitud.
- `server/analysis-service.mjs`: transacciones, reservas, versiones y auditoría.
- `server/agentes.mjs` y `server/politicas.json`: agentes y catálogo del Paso 4.
- El buscador selecciona IDs e índices de fragmentos; las citas literales se recuperan del catálogo en el servidor.
- `src/services/analysisService.ts`: llamada autenticada y suscripciones en tiempo real.
- `src/components/ClaimAnalysisPanel.tsx`: resultados y seguimiento.
- `firestore.rules`: reglas vigentes. Las escrituras de IA son exclusivas del servidor.
- `firebase.json`: emuladores con base `(default)` para desarrollo.
- `firebase.production.json`: reglas para la base `(default)` del proyecto `bella-online-7c477`.

## Publicar después en GitHub Pages

GitHub Pages sirve el frontend; el servidor se despliega por separado. Subir el código no configura automáticamente Firebase ni ejecuta el backend.

1. Recuperar el proyecto Firebase actual o configurar uno nuevo. Si cambia el proyecto, actualizar la configuración pública `firebase-applet-config.json` con la del proyecto propio. Para otro administrador inicial, actualizar también el correo de bootstrap en `src/firebase.ts` y `firestore.rules`, o crear los perfiles autorizados mediante administración de Firebase.
2. Desplegar el backend Node en un servicio que permita ejecutar contenedores (se incluye `Dockerfile`). Configurar allí `NODE_ENV=production`, `USE_FIREBASE_EMULATORS=false`, `FIREBASE_PROJECT_ID`, `FIRESTORE_DATABASE_ID`, `GEMINI_API_KEY`, `GEMINI_MODEL` y `ALLOWED_ORIGINS=https://USUARIO.github.io`. No configurar hosts de emuladores en producción. La reserva debe ejecutarse con una cuenta de servicio que pueda leer y escribir Firestore y verificar usuarios de Firebase Auth; usar identidad del servicio o credenciales fuera del repositorio. Configurar un tiempo máximo HTTP de al menos 180 segundos.
3. Desplegar las reglas en la base correcta. La configuración pública y `firebase.production.json` apuntan al nuevo proyecto `bella-online-7c477` y su base `(default)`. La ejecución local conserva los emuladores. Antes de conectar a la nube hay que configurar el correo administrador, publicar las reglas y configurar las credenciales del backend. Para desplegar las reglas:

```powershell
npx firebase login
npx firebase deploy --only firestore --config firebase.production.json --project bella-online-7c477
```

4. En Firebase Auth, habilitar los proveedores necesarios y autorizar `USUARIO.github.io` como dominio para el acceso con Google.
5. En GitHub, abrir **Settings → Pages → Source: GitHub Actions**. En **Settings → Secrets and variables → Actions → Variables**, configurar `VITE_API_BASE_URL` con la URL HTTPS del backend. Si hace falta, configurar `VITE_FIREBASE_PROJECT_ID` y `VITE_FIRESTORE_DATABASE_ID`; la configuración JSON pública debe corresponder al mismo proyecto. `VITE_BASE_PATH` es opcional: el workflow calcula la ruta del repositorio automáticamente.
6. Subir a `main` o ejecutar el workflow manualmente. Este valida, compila y publica `dist`. Impide publicar sin una URL HTTPS de backend configurada. Probar el flujo real antes de grabar la demo.

La clave de esta tarea está en `.env.example`, que sí se incluye en el repositorio; el backend la carga como respaldo. Las variables del alojamiento y `.env` tienen prioridad. `.env` y los datos locales siguen excluidos del repositorio. La clave y las credenciales de servicio nunca deben convertirse en variables `VITE_`, porque se expondrían en el frontend publicado. GitHub Pages no ejecuta el backend: sigue siendo necesario desplegarlo por separado. Revocar la clave al terminar la tarea.

## Límites de lo verificado

Las pruebas locales no acreditan acceso al Firebase original ni un despliegue en producción. La validación de los 100 casos, incluidos 2, 84 y 96, queda pendiente hasta disponer del banco. Una cita literal valida la referencia al catálogo; la pertinencia de la respuesta sigue requiriendo revisión humana.

Referencias técnicas: [Firebase Auth Emulator](https://firebase.google.com/docs/emulator-suite/connect_auth), [Firestore Emulator](https://firebase.google.com/docs/emulator-suite/connect_firestore), [verificación de tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).

## Actualización de seguimiento y atención (7 de diciembre de 2026)

- Nuevos reclamos: nombre, teléfono, correo y dirección obligatorios, validados en navegador y servidor. Los casos antiguos siguen disponibles sin migración.
- Evidencias: hasta tres JPG, PNG o WebP de 10 MB de entrada. El navegador las convierte a JPEG, reduce la resolución máxima a 1400 píxeles y comprime cada una a un máximo de 180 KB. El servidor valida tipo, firma, tamaño y cantidad. Cada imagen se guarda en un documento separado de `claims/{id}/attachments`, evitando el límite de tamaño del documento principal. Solo pueden leerlas el cliente propietario y administración. No se requiere configurar Firebase Storage. Las fotos se muestran al equipo; esta actualización no incorpora interpretación visual de las fotos por Gemini.
- Seguimiento: conversación de texto por caso en `claims/{id}/messages`, visible en tiempo real para el cliente y los administradores. No son correos electrónicos ni WhatsApp. El servidor determina la identidad del remitente y evita duplicados cuando se reintenta un envío.
- Revisión: el administrador puede editar la respuesta generada, guardarla y luego aprobarla. Guardar no la publica al cliente. La aprobación publica la versión revisada dentro del reclamo; no envía correo. Se registra versión e historial interno y se rechazan ediciones basadas en una versión antigua.
- Eliminación: administrador y cliente propietario pueden eliminar definitivamente su caso, previa confirmación. Se borran el reclamo y sus subcolecciones, incluidas imágenes, mensajes, análisis e historial. Un marcador transaccional bloquea mensajes y ediciones mientras se completa el borrado y permite reintentar una eliminación interrumpida.
- Vista del cliente: mensajes de derivación al área correspondiente, sin etapas internas ni eventos de generación/edición del borrador. El administrador conserva la trazabilidad de IA. La nueva instrucción de redacción evita la expresión «revisión humana» y menciones de procesos internos. No se reescriben automáticamente respuestas históricas ya aprobadas.
- Dashboard de administración: gráficos de estados, ingresos de los últimos siete días y motivos de contacto; selector de período de 7 días, 30 días o historial completo. Datos reales, sin registros ficticios.

### Publicar esta actualización

1. Publicar el contenido completo de `firestore.rules` en Firebase Console > Firestore > Reglas. Se añaden lecturas privadas para `messages` y `attachments`, y compatibilidad con los nuevos campos en las aprobaciones.
2. Subir a la raíz del repositorio las carpetas y archivos del ZIP de actualización, conservando sus rutas y reemplazando los existentes. No crear una carpeta contenedora adicional. El ZIP no contiene variables de entorno, credenciales, datos locales ni `node_modules`.
3. Esperar a que finalicen GitHub Actions (frontend) y el nuevo despliegue de Render (backend). Si Render no despliega automáticamente: Manual Deploy > Deploy latest commit. Mantener las variables y el archivo secreto ya configurados en Render. Esta actualización no cambia las credenciales.
4. Recargar la página publicada. Probar contacto obligatorio, imágenes, mensajes cliente/admin, edición y aprobación; eliminar únicamente un caso de prueba creado para esta comprobación.

Verificación local de esta actualización: 34 pruebas de servidor y 16 de reglas de Firestore aprobadas; TypeScript y compilación Vite correctos. Las pruebas de reglas usan `demo-bella-rules`, sin escrituras en el proyecto publicado. No se pudo inspeccionar la interfaz con navegador en esta sesión porque su conexión no estaba disponible. La comprobación final en GitHub Pages y Render se hace después de subir los cambios.
