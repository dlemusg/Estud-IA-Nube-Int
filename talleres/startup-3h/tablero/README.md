# Tablero en vivo · Startup en 3 horas

Plataforma para que los equipos del taller registren su avance y todo el salón vea la carrera en la pantalla grande. Cada equipo es un cohete que avanza con cada paso de las misiones hasta entrar en órbita.

Está construida con **la misma arquitectura que construyen los estudiantes**: frontend en Vercel, API en Render, PostgreSQL en Supabase y un pipeline en GitHub Actions. Sirve también como ejemplo en vivo durante el gancho y el capítulo teórico.

## Qué hace

| Página | Para quién | Qué hace |
|---|---|---|
| `/` | Todos | Portada con acceso al registro y a la carrera |
| `/equipo` | Cada equipo, en su portátil o celular | Registro (nombre, ícono, color, variante, 1 a 6 participantes), código de 4 letras para entrar desde otros equipos, checklist de las 5 misiones, enlace de la app para el demo day; la carta de caos que les cae, con su reto y 5 minutos para resolverla; el reto bonus que les asignes, con su paso a paso |
| `/proyectar` | El videobeam | Carrera de cohetes en vivo, reloj, ranking, actividad, QR para registrarse; celebraciones al completar una misión, al entrar en órbita y al despegar; un sonido distinto por cada notificación; Nubi, una nubecita astronauta que sale cada 1 o 2 minutos con ánimos, trucos de la misión y comentarios de la carrera; podio final |
| `/facilitador` | El profesor (con PIN) | Iniciar, pausar, reanudar y terminar; sumar o restar minutos; fijar la duración total; renombrar el evento; agregar o quitar participantes de cualquier equipo; lanzar cartas de caos como una lluvia de meteoritos y ver la respuesta esperada de cada una; asignar retos bonus a los equipos que van rápido; borrar equipos; limpiar todo para un taller nuevo |

Los pasos de cada misión son los mismos de la sección «Cómo sabes que terminaste» de la guía del estudiante. Están en [`api/src/misiones.js`](api/src/misiones.js).

**Reloj ajustable.** La duración arranca en 150 minutos y se cambia en cualquier momento desde el panel del facilitador, incluso con el reloj corriendo. Si se acaba el tiempo, el reloj sigue contando como «tiempo extra» hasta que el facilitador pulse **Terminar**. Los equipos solo pueden marcar pasos mientras el reloj corre.

## Arquitectura

```
Celulares y portátiles ──▶ Vercel (web/) ──JSON cada 2–5 s──▶ Render (api/) ──SQL──▶ Supabase (db/tablero.sql)
                                                                   ▲
GitHub ── push a main ──▶ Actions: pruebas con PostgreSQL en memoria ── deploy hook (si pasan)
```

- **Sin WebSockets:** la proyección consulta `/api/tablero` cada 2 segundos y anima solo lo que cambió. Con unos 15 equipos son unas 30 consultas por segundo en el peor caso, de sobra para el plan gratuito. Además, mantiene despierta la API de Render durante el taller.
- **El reloj vive en la base de datos** como marcas de tiempo (inicio, pausas, duración). Cualquier pantalla que recargue ve el mismo tiempo.
- **Cada logro se anuncia una sola vez:** la tabla `actividad` tiene una clave única por equipo y logro. Si un equipo desmarca y vuelve a marcar, no se repite la celebración.
- **Acceso:** los equipos entran con su código de 4 letras y el facilitador con `ADMIN_PIN`. Es un sistema de confianza pensado para un salón de clase, no para datos sensibles.

## Desplegar (unos 20 minutos)

### 1. Supabase

1. Crea un proyecto nuevo, por ejemplo `estudia-tablero`, en **East US (North Virginia)** y con una contraseña de solo letras y números.
2. **SQL Editor** → pega [`db/tablero.sql`](db/tablero.sql) → **Run**. Si tu base es de antes de las cartas de caos o de los retos bonus, corre también los archivos de [`db/migraciones/`](db/migraciones/).
3. **Connect** → **Session pooler** → copia la cadena y reemplaza `[YOUR-PASSWORD]`.

### 2. Render

**New → Web Service** → este repositorio:

| Campo | Valor |
|---|---|
| Root Directory | `talleres/startup-3h/tablero/api` |
| Build · Start | `npm ci` · `npm start` |
| Region · Instance | Virginia (US East) · Free |
| Health Check Path | `/salud` |
| Variables | `DATABASE_URL` = la cadena de Supabase · `ADMIN_PIN` = un PIN que solo sepa el facilitador |

Cuando esté en línea, abre `https://…onrender.com/salud`: debe decir `"baseDeDatos":"conectada"` y `"facilitador":"configurado"`.

### 3. Vercel

**Add New… → Project** → este repositorio:

| Campo | Valor |
|---|---|
| Root Directory | `talleres/startup-3h/tablero/web` |
| Framework Preset | Other (el resto lo define `web/vercel.json`) |
| Variable | `API_URL` = la URL de Render, sin barra final |

### 4. Cerrar la puerta y automatizar

1. En Render agrega `CORS_ORIGIN` = la URL de Vercel (por ejemplo `https://estudia-tablero.vercel.app`).
2. En Render, **Settings → Deploy Hook**: cópialo. En GitHub, **Settings → Secrets and variables → Actions** → secreto `TABLERO_RENDER_DEPLOY_HOOK`.
3. En Render, **Settings → Auto-Deploy → Off**. Desde ahora, el workflow [`tablero.yml`](../../../.github/workflows/tablero.yml) despliega la API solo si pasan las pruebas.

## El día del taller

1. **Antes de que lleguen:** abre `/facilitador`, entra con el PIN, pulsa **Borrar todo**, ajusta la duración (por ejemplo 150 min) y pon el nombre del evento.
2. **Abre `/proyectar` en el videobeam** un minuto antes: si la API de Render estaba dormida, despierta en ese tiempo. Pulsa **F** para pantalla completa y haz un clic en la página: el sonido viene encendido, pero el navegador solo lo deja sonar después de ese primer clic (lo recuerda un aviso naranja). **S** lo apaga o lo enciende, y la proyección recuerda la elección en ese computador.
3. Mientras llegan, los equipos escanean el QR de la proyección y se registran. Sus cohetes aparecen en la plataforma de despegue.
4. **Al terminar el gancho y la teoría, pulsa Iniciar:** la proyección hace la cuenta regresiva 3, 2, 1 y despega.
5. Usa **Pausar** en la pausa del taller y **+5 min** si hace falta.
6. **Cartas de caos:** cuando quieras sacudir la carrera (por ejemplo, a los equipos que van en la Misión 2 o más), ve a **☄️ Cartas de caos**, marca los equipos y pulsa **Lanzar meteorito**. A cada uno le cae una carta al azar, distinta entre equipos y nunca repetida para el mismo equipo. La proyección muestra la lluvia de meteoritos, cada meteorito se estrella contra el cohete de su equipo y la carta queda marcada en su carril. El equipo ve la carta en su portátil con 5 minutos de cuenta regresiva y pulsa **¡Lo resolvimos!** cuando termine. Tú ves el reto y la respuesta esperada para validarla, y puedes marcarla resuelta o retirarla.
7. **Retos bonus:** a un equipo que va volando, dale un desafío extra en **🎖️ Retos bonus**: eliges el reto, marcas al equipo y pulsas **Asignar reto**. Le aparece el paso a paso en su portátil y una insignia en su carril; cuando lo logra, lo marca y la proyección lo celebra. El primero disponible es consolidar la arquitectura en Vercel (ver [`../retos/una-sola-nube.md`](../retos/una-sola-nube.md)).
8. **Terminar** congela el reloj y muestra el podio. También lo abres con **P**.

Atajos de la proyección: **F** pantalla completa · **S** sonido · **N** Nubi · **P** podio · **Esc** cierra una celebración.

## Ensayar en tu computador (sin Supabase)

La API trae un PostgreSQL en memoria (PGlite) que corre el mismo `db/tablero.sql`.

```bash
cd talleres/startup-3h/tablero/api
npm ci
npm run local -- --demo --simular     # 8 equipos de ejemplo; cada 3 s uno avanza un paso. PIN 1234
```

En otra terminal:

```bash
cd talleres/startup-3h/tablero/web
API_URL=http://localhost:3000 npm run build
npx serve -l 5000 dist                # abre http://localhost:5000/proyectar
```

## Pruebas

`npm test` en `api/` corre 19 pruebas: el reloj (pausas, tiempo extra, ajustes) y la API completa contra PostgreSQL real en memoria (registro, nombres repetidos, PIN, anuncios únicos, órbita, limpieza). GitHub Actions las corre en cada cambio a esta carpeta.
