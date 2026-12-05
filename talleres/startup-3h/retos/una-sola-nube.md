# Reto bonus · Una sola nube: API y front en Vercel

Reto para los equipos que terminan rápido. Se asigna desde el tablero en vivo (`/facilitador` → **🎖️ Retos bonus**) y le aparece al equipo en su panel. El contenido que ve el estudiante está en [`tablero/api/src/retos.js`](../tablero/api/src/retos.js); esta guía es la versión para ti, con la solución y los puntos de discusión. Si cambias uno, cambia el otro.

## Objetivo

Eliminar Render y dejar la API y el frontend juntos en Vercel. Pasan de tres proveedores (Vercel + Render + Supabase) a dos (Vercel + Supabase). La API de Express deja de ser un servidor siempre encendido y se vuelve una **función serverless**.

Es, sobre todo, una decisión de arquitectura: no es "¿se puede?" (sí), es "¿deberían?". La respuesta honesta es *depende*, y por eso cierra bien con un ADR.

## Lo que hace el equipo (resumen)

1. Entender que la API pasa de servidor siempre encendido a función que se despierta por petición.
2. Crear la función serverless en el proyecto del front (carpeta `api/` en Vercel).
3. Cambiar al **Transaction pooler** de Supabase (puerto 6543) y ponerlo como `DATABASE_URL` en Vercel.
4. Llamar a la API con rutas relativas (`/api/...`) y borrar la variable `API_URL`.
5. Quitar CORS (ya no hay dos orígenes): borrar `CORS_ORIGIN` y el middleware.
6. Apagar Render y quitar su paso del pipeline de GitHub Actions.
7. Probar y mirar el arranque en frío de la primera petición.

## Solución y puntos clave (para ti)

- **Transaction pooler, no Session pooler.** Es el detalle que más se equivocan. Serverless abre y cierra muchas conexiones cortas; el Session pooler (puerto 5432, el de la Misión 1) las agota. El Transaction pooler (puerto 6543, pgbouncer en modo transacción) es el correcto. Además, el pool de `pg` debe crearse **fuera** del handler, a nivel de módulo, para reusarlo en invocaciones tibias.
- **Forma de la función.** Lo más simple es una función catch-all que importe la app de Express y la exporte como handler, con un `vercel.json` que reescriba `/api/(.*)` hacia ella. La función necesita las dependencias (`express`, `pg`) disponibles en el proyecto del front.
- **CORS desaparece de verdad.** Al compartir dominio, quitar `CORS_ORIGIN` no rompe nada desde el navegador. Buen momento para recordar que CORS lo aplica el navegador y no reemplaza la autenticación (enlaza con la carta de caos "La puerta abierta").
- **Límite de ejecución.** El plan free de Vercel corta cada invocación alrededor de los 10 s. Para esta app sobra, pero es una restricción real que deben conocer.
- **Arranque en frío.** Ahora también le toca a la API, no solo lo discuten en teoría. Que lo midan en la primera petición.
- **El trade-off.** Ganan simplicidad (una pieza menos, un despliegue menos, sin CORS) y pierden portabilidad: quedan más atados a Vercel. Eso es exactamente lo que un ADR debe dejar por escrito.

## Cierre: ADR-006

Pídeles que escriban un ADR corto con la decisión:

- **Contexto:** la app ya funciona en tres proveedores. ¿Vale la pena consolidar?
- **Decisión:** "Vamos a mover la API a Vercel y apagar Render" (o "nos quedamos como estamos").
- **Alternativas:** seguir con Render; mover todo a AWS.
- **Consecuencias:** menos piezas y sin CORS, a cambio de más dependencia de Vercel y los límites de serverless.
