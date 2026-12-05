# Taller · Startup en 3 horas

**Cero servidores, cero excusas: lanza tu app completa en la nube con plataformas administradas (Vercel, Render y Supabase).**

Taller extra del curso Estud-IA · Arquitectura en la nube, nivel intermedio. Dura 3 horas. Cada equipo sale con una app en internet, con base de datos, API, frontend y un pipeline que prueba antes de desplegar. No hay que instalar nada: todo se hace desde el navegador.

## Qué hay aquí

| Carpeta | Para quién | Contenido |
|---|---|---|
| [`guia-estudiante.md`](guia-estudiante.md) | Estudiantes | La guía paso a paso: capítulo teórico, las cinco misiones, tablas «Si algo falla» y el ADR del equipo |
| [`plantilla/`](plantilla/README.md) | Estudiantes | El proyecto base: 4 ideas de negocio en una sola app (API, frontend, SQL y workflow por completar) |
| [`tablero/`](tablero/README.md) | Todos | Tablero en vivo: los equipos marcan su avance y la proyección muestra la carrera de cohetes, el reloj ajustable y el ranking |
| [`retos/`](retos/) | Profesor | Retos bonus para los equipos que terminan rápido, que se asignan desde el tablero en vivo |
| [`docente/`](docente/) | Profesor | Script para publicar la plantilla, solución de la Misión 4, cartas de caos y pasaporte de misiones |

La **presentación** se comparte aparte.

## Agenda

| Hora | Bloque | Min |
|---|---|---|
| 0:00 | Gancho: del push a internet en 90 segundos | 10 |
| 0:10 | Capítulo teórico: administrado o nube grande (concepto, la misma app en AWS, pros y contras, cómo decidir, ADR) | 15 |
| 0:25 | Misión 0 · Idea (3 preguntas), arquitectura en cartulina y repositorio desde la plantilla | 25 |
| 0:50 | Misión 1 · Base de datos en Supabase | 20 |
| 1:10 | Misión 2 · API en Render | 25 |
| 1:35 | Pausa | 10 |
| 1:45 | Misión 3 · Frontend en Vercel y CORS | 25 |
| 2:10 | Misión 4 · GitHub Actions: pruebas, deploy hook y «rompe tu app a propósito» | 30 |
| 2:40 | Demo day, ADR del equipo y cierre | 20 |

No queda margen: si una misión se alarga, recorta el pitch del demo day de 90 a 60 segundos.

## Preparación del docente

### Una semana antes

1. Publica la plantilla como repositorio independiente y márcala como *template*:
   ```bash
   bash talleres/startup-3h/docente/publicar-plantilla.sh
   ```
   Crea `github.com/dlemusg/startup-3h-plantilla`. Si usas otro nombre, actualiza la Misión 0 de la guía.
2. Haz el taller completo tú mismo con una cuenta de prueba, en el mismo orden de la guía. Toma el tiempo de cada misión.
3. Confirma que Render todavía no pide tarjeta para el plan gratuito y que Supabase permite crear el proyecto sin pago.
4. Envía a los inscritos el checklist de *Antes de empezar* de la guía: cuenta de GitHub y entrar a Supabase, Render y Vercel con «Continue with GitHub».

### Plan B para equipos atascados

Ten listo, en tu cuenta:

- **Una base de datos de rescate**: un proyecto de Supabase donde corriste los 4 archivos de `plantilla/db/`. Las cuatro tablas conviven sin problema. Si un equipo no logra la Misión 1, le das esa `DATABASE_URL` y sigue con la Misión 2.
- **Una API de rescate**: un servicio de Render conectado a esa base. Si un equipo no logra la Misión 2, usa esa URL como `API_URL` y sigue con la Misión 3.
- **La solución de la Misión 4**: [`docente/ci.solucion.yml`](docente/ci.solucion.yml). La guía también trae las respuestas en un desplegable.

### El día del taller

- **Tablero en vivo:** despliégalo una vez siguiendo [`tablero/README.md`](tablero/README.md). Antes de cada taller, en `/facilitador`: **Borrar todo** y ajustar la duración. Proyecta `/proyectar` todo el taller.

- **Gancho (minuto 0):** con tu app ya desplegada, edita en GitHub `web/sitio/index.html` (por ejemplo el texto del pie de página), haz commit y proyecta Vercel desplegando. En menos de un minuto el cambio está en internet. Pregunta: «¿Qué hacía falta para esto hace 15 años?». Luego sigue con el capítulo teórico.
- Equipos de 3 o 4 personas; todos trabajan sobre las cuentas del dueño del repositorio. Roles que rotan: piloto, copiloto y verificador.
- Imprime un [pasaporte](docente/pasaporte.md) por equipo y las [cartas de caos](docente/cartas-de-caos.md) para los equipos que terminen antes.
- Proyecta la arquitectura de la guía y déjala visible todo el taller.

## Cómo funciona la plantilla

- **Una sola plantilla, cuatro ideas.** `VARIANTE` en Render elige `agendaya`, `antojo`, `parcero` o `huellitas`. El frontend pide nombre, colores y campos a `/api/meta`, así no hay código distinto por equipo y un error se arregla una sola vez.
- **Mensajes de error en español para principiantes.** La API traduce los errores de PostgreSQL (tabla que no existe, contraseña, duplicados) y la página muestra un tablero con tres luces (Frontend, API, Base de datos) que dice qué revisar.
- **Probado de punta a punta:** 20 pruebas automáticas (`npm test`) y prueba de los 4 SQL contra PostgreSQL con la API real.
- **La Misión 4 rompe a propósito** `api/src/validar.js` (`return errores;` → `return [];`). Fallan 12 de 20 pruebas, el job de despliegue queda en *skipped* y Render no despliega.
