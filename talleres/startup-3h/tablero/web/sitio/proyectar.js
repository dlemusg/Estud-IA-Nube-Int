// Vista para proyectar: carrera de cohetes en vivo.
// Consulta /api/tablero cada 2 s y anima solo lo que cambió.

const INTERVALO_MS = 2000;
const reloj = crearReloj();
let config = null;
let ultimaActividad = null; // id de la última actividad vista (null = primera carga, no celebrar)
let ultimoTablero = null;
const carriles = new Map(); // id del equipo → elementos del carril
const cola = []; // celebraciones en espera
let celebrando = false;
const esperandoImpacto = new Set(); // equipos con carta de caos cuyo meteorito aún no cae en la proyección
const CLAVE_SONIDO = "tablero-startup-sonido";
// Encendido por defecto; se recuerda si el facilitador lo apaga en este computador
let sonido = (() => { try { return localStorage.getItem(CLAVE_SONIDO) !== "apagado"; } catch { return true; } })();

// ---------- Utilidades de dibujo ----------

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

// Posición de la punta del cohete para una fracción 0..1 de la pista (misma fórmula para hitos y rótulos)
const posicion = (f) => `calc(${f} * (100% - var(--w)) + var(--w))`;

function prepararPista() {
  const pista = $("pista");
  pista.style.setProperty("--ancho-info", "clamp(200px, 17vw, 340px)");
  pista.style.setProperty("--w", "min(9vh, 5.2vw)");
  $("encabezado-pista").style.padding = "0 0.8vw";

  // Hitos: el final de cada misión, según cuántos pasos lleva acumulados
  let acumulado = 0;
  config.hitos = config.misiones.map((m) => {
    acumulado += m.pasos.length;
    return { mision: m, fraccion: acumulado / config.totalPasos };
  });

  const rotulos = $("rotulos");
  rotulos.innerHTML = "";
  for (const h of config.hitos) {
    const ultimo = h.fraccion === 1;
    const r = el("div", `rotulo-hito ${ultimo ? "final" : ""}`);
    r.style.left = posicion(h.fraccion);
    if (ultimo) r.style.transform = "translateX(-100%)";
    const b = el("b", null, ultimo ? "🪐 Órbita" : `M${h.mision.numero}`);
    r.append(b, document.createTextNode(ultimo ? `M${h.mision.numero} ${h.mision.plataforma}` : h.mision.plataforma));
    rotulos.append(r);
  }
}

function crearCarril(equipo) {
  const carril = el("div", "carril");
  const info = el("div", "carril-info");
  const lugar = el("span", "carril-lugar", "–");
  const icono = el("span", "carril-icono");
  const nombre = el("div", "carril-nombre");
  const titulo = el("strong");
  const detalle = el("small");
  nombre.append(titulo, detalle);
  info.append(lugar, icono, nombre);

  const pista = el("div", "carril-pista");
  pista.append(el("div", "linea-pista"));
  const hitos = config.hitos.slice(0, -1).map((h) => {
    const p = el("span", "hito");
    p.style.left = posicion(h.fraccion);
    pista.append(p);
    return { ...h, punto: p };
  });
  const estela = el("div", "estela");
  const cohete = el("div", "cohete quieto");
  const orbita = el("div", "orbita");
  const vaiven = el("div", "vaiven");
  orbita.append(vaiven);
  cohete.append(orbita);
  const planeta = el("div", "planeta", "🪐");
  const chipCaos = el("div", "chip-caos oculto");
  const chipReto = el("div", "chip-reto oculto");
  pista.append(estela, cohete, planeta, chipCaos, chipReto);

  const pct = el("div", "carril-pct", "0%");
  carril.append(info, pista, pct);
  $("carriles").append(carril);

  const c = { carril, lugar, icono, titulo, detalle, hitos, estela, cohete, vaiven, pct, chipCaos, chipReto, color: null, progreso: -1 };
  carriles.set(equipo.id, c);
  return c;
}

function pintarCarriles(equipos) {
  const contenedor = $("carriles");
  const vacio = contenedor.querySelector(".vacio-pista");
  if (!equipos.length) {
    if (!vacio) {
      contenedor.innerHTML = "";
      carriles.clear();
      const v = el("div", "vacio-pista");
      v.append(el("span", "grande", "🚀"), document.createTextNode("Esperando a los equipos… escaneen el código QR para registrarse"));
      contenedor.append(v);
    }
    return;
  }
  if (vacio) vacio.remove();

  const ids = new Set(equipos.map((e) => e.id));
  for (const [id, c] of carriles) if (!ids.has(id)) { c.carril.remove(); carriles.delete(id); }

  for (const e of equipos) {
    const c = carriles.get(e.id) || crearCarril(e);
    if (c.color !== e.color) {
      c.carril.style.setProperty("--color", e.color);
      c.vaiven.innerHTML = svgCohete(e.color);
      c.color = e.color;
    }
    c.icono.textContent = e.icono;
    c.titulo.textContent = e.nombre;
    const mision = config.misiones.find((m) => m.id === e.misionActual);
    c.detalle.textContent = `${e.participantes.length} ${e.participantes.length === 1 ? "persona" : "personas"} · ${mision ? `M${mision.numero} ${mision.plataforma}` : "¡En órbita!"}`;
    c.lugar.textContent = e.lugar ? `${e.lugar}º` : "–";
    c.pct.textContent = `${Math.round(e.progreso)}%`;
    c.carril.classList.toggle("en-orbita", e.enOrbita);
    c.cohete.classList.toggle("quieto", e.hechos === 0);
    for (const h of c.hitos) h.punto.classList.toggle("logrado", e.misionesCompletas.includes(h.mision.id));
    // Carta de caos activa: una etiqueta sobre el carril hasta que la resuelvan
    const conCarta = Boolean(e.caos) && !esperandoImpacto.has(e.nombre);
    c.carril.classList.toggle("con-caos", conCarta);
    c.chipCaos.classList.toggle("oculto", !conCarta);
    if (e.caos) c.chipCaos.textContent = `☄️ ${e.caos.emoji} ${e.caos.titulo}`;
    // Reto bonus en curso (se oculta si además tiene una carta de caos, para no amontonar)
    const conReto = Boolean(e.reto) && !conCarta;
    c.carril.classList.toggle("con-reto", conReto);
    c.chipReto.classList.toggle("oculto", !conReto);
    if (e.reto) c.chipReto.textContent = `🎖️ ${e.reto.emoji} ${e.reto.titulo}`;

    if (c.progreso !== e.progreso) {
      const f = e.progreso / 100;
      c.cohete.style.left = `calc(${f} * (100% - var(--w)))`;
      c.estela.style.width = posicion(f);
      if (c.progreso >= 0 && e.progreso > c.progreso) {
        c.cohete.classList.remove("impulso");
        void c.cohete.offsetWidth; // reinicia la animación
        c.cohete.classList.add("impulso");
      }
      c.progreso = e.progreso;
    }
  }
}

function pintarRanking(equipos) {
  const lista = $("ranking");
  lista.innerHTML = "";
  const medallas = ["🥇", "🥈", "🥉"];
  const orden = equipos.filter((e) => e.lugar).sort((a, b) => a.lugar - b.lugar).slice(0, 5);
  if (!orden.length) {
    const li = el("li", null, "Aún nadie ha despegado");
    li.style.gridTemplateColumns = "1fr";
    lista.append(li);
    return;
  }
  for (const e of orden) {
    const li = el("li");
    li.style.setProperty("--color", e.color);
    li.append(el("span", "medalla", medallas[e.lugar - 1] || `${e.lugar}º`), el("span", "n", `${e.icono} ${e.nombre}`), el("b", null, e.enOrbita ? "🪐" : `${Math.round(e.progreso)}%`));
    lista.append(li);
  }
}

function pintarActividad(actividad) {
  const lista = $("actividad");
  const ids = actividad.map((a) => a.id).join();
  if (lista.dataset.ids === ids) return;
  lista.dataset.ids = ids;
  lista.innerHTML = "";
  for (const a of actividad.slice(0, 12)) {
    const li = el("li");
    if (a.color) li.style.setProperty("--color", a.color);
    const hora = new Date(a.creado_en).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
    const emoji = { registro: "👋", mision: "🚀", orbita: "🪐", reloj: "⏱️", caos: /resolvió/.test(a.mensaje) ? "✅" : "", reto: /completó/.test(a.mensaje) ? "🏅" : "🎖️" }[a.tipo];
    li.append(el("b", null, `${emoji} `), document.createTextNode(a.mensaje), el("time", null, hora));
    lista.append(li);
  }
}

// ---------- Celebraciones ----------

function encolar(fn) {
  cola.push(fn);
  if (!celebrando) siguiente();
}
async function siguiente() {
  const fn = cola.shift();
  if (!fn) { celebrando = false; return; }
  celebrando = true;
  await fn();
  siguiente();
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function avisoMision(a) {
  const aviso = el("div", "aviso-mision");
  aviso.style.setProperty("--color", a.color || "#ff7a12");
  aviso.append(el("span", "emoji", a.icono || "🚀"), document.createTextNode(a.mensaje));
  $("avisos").append(aviso);
  setTimeout(() => aviso.remove(), 5200);
}

function celebrarMision(a) {
  return encolar(async () => {
    avisoMision(a);
    sonar("mision");
    const equipo = ultimoTablero && ultimoTablero.equipos.find((e) => e.nombre === a.equipo);
    const c = equipo && carriles.get(equipo.id);
    if (c) {
      c.carril.classList.add("brillo");
      setTimeout(() => c.carril.classList.remove("brillo"), 2600);
      const caja = c.cohete.getBoundingClientRect();
      confeti({ x: caja.right, y: caja.top + caja.height / 2, cantidad: 90, fuerza: 10, color: a.color });
    }
    await esperar(1800);
  });
}

function pantallaCompleta(contenido, ms) {
  const p = el("div", "pantalla");
  p.append(contenido);
  document.body.append(p);
  return esperar(ms).then(async () => {
    p.classList.add("saliendo");
    await esperar(800);
    p.remove();
  });
}

function celebrarOrbita(a) {
  return encolar(async () => {
    sonar("orbita");
    const equipo = ultimoTablero && ultimoTablero.equipos.find((e) => e.nombre === a.equipo);
    const caja = el("div");
    const cohete = el("div", "cohete-grande");
    cohete.innerHTML = svgCohete(a.color || "#ff7a12");
    const titulo = el("p", "titulo-grande", `${a.icono || "🚀"} ¡EN ÓRBITA!`);
    titulo.style.color = a.color || "#ff7a12";
    const detalle = el("p", "detalle", a.mensaje + (equipo && equipo.lugar ? ` · ${equipo.lugar}º lugar` : ""));
    caja.append(cohete, titulo, detalle);
    setTimeout(() => confeti({ lluvia: true, cantidad: 320, color: a.color }), 900);
    await pantallaCompleta(caja, 5200);
  });
}

function cuentaRegresiva() {
  return encolar(async () => {
    for (const n of ["3", "2", "1"]) {
      sonar("pip");
      const numero = el("div", "cuenta", n);
      const p = el("div", "pantalla");
      p.append(numero);
      document.body.append(p);
      await esperar(900);
      p.remove();
    }
    sonar("orbita");
    const caja = el("div");
    const cohete = el("div", "cohete-grande");
    cohete.innerHTML = svgCohete("#ff7a12");
    const titulo = el("p", "titulo-grande", "¡DESPEGUE!");
    titulo.style.color = "var(--c-naranja)";
    caja.append(cohete, titulo, el("p", "detalle", "Arrancó el reloj. ¡A sus misiones!"));
    await pantallaCompleta(caja, 3600);
  });
}

function mostrarPodio() {
  if (!ultimoTablero) return;
  const existente = document.querySelector(".pantalla.podio-final");
  if (existente) return existente.remove();
  const top = ultimoTablero.equipos.filter((e) => e.lugar).sort((a, b) => a.lugar - b.lugar).slice(0, 3);
  const p = el("div", "pantalla podio-final");
  p.title = "Clic para cerrar";
  p.onclick = () => p.remove();
  const caja = el("div");
  caja.append(el("p", "titulo-grande", "🏆 PODIO"));
  const podio = el("div", "podio");
  const alturas = { 1: "30vh", 2: "21vh", 3: "14vh" };
  for (const lugar of [2, 1, 3]) {
    const e = top.find((x) => x.lugar === lugar);
    if (!e) continue;
    const puesto = el("div", "puesto");
    puesto.style.setProperty("--color", e.color);
    const bloque = el("div", "bloque-podio", `${lugar}º`);
    bloque.style.height = alturas[lugar];
    puesto.append(el("div", "icono-podio", e.icono), el("strong", null, e.nombre), el("small", null, e.url_app || `${Math.round(e.progreso)}% completado`), bloque);
    podio.append(puesto);
  }
  if (!top.length) podio.append(el("p", "detalle", "Aún no hay equipos con avance."));
  caja.append(podio);
  p.append(caja);
  document.body.append(p);
  if (top.length) confeti({ lluvia: true, cantidad: 260 });
}

// ---------- Lluvia de meteoritos (cartas de caos) ----------

const svgMeteorito = () => `
<svg viewBox="0 0 220 120" class="meteorito-svg" aria-hidden="true">
  <defs>
    <linearGradient id="cola-meteoro" x1="0" x2="1">
      <stop offset="0" stop-color="#ff7a12" stop-opacity="0"/>
      <stop offset="0.6" stop-color="#ff7a12" stop-opacity="0.75"/>
      <stop offset="1" stop-color="#ffe08a"/>
    </linearGradient>
  </defs>
  <path d="M0 52 Q90 40 168 46 L168 76 Q90 82 0 70 Z" fill="url(#cola-meteoro)"/>
  <path d="M30 60 Q110 54 170 52 L170 68 Q110 66 30 62 Z" fill="#fff6d6" opacity="0.7"/>
  <g class="roca">
    <path d="M160 40 l22 -10 24 8 10 22 -8 24 -24 10 -22 -6 -10 -22z" fill="#5b4636" stroke="#2b1f17" stroke-width="3"/>
    <circle cx="184" cy="50" r="6" fill="#3a2c22"/><circle cx="198" cy="70" r="4" fill="#3a2c22"/><circle cx="176" cy="74" r="5" fill="#3a2c22"/>
    <path d="M168 44 l14 -6" stroke="#ffb24d" stroke-width="3" stroke-linecap="round"/>
  </g>
</svg>`;

// Varias caídas llegan en la misma consulta: una sola escena con la intro y un meteorito por equipo
function lluviaDeMeteoritos(caidas) {
  for (const a of caidas) esperandoImpacto.add(a.equipo);
  // Con muchos equipos, los meteoritos caen más seguido para no alargar la escena
  const vuelo = caidas.length > 5 ? 700 : 950;
  const pausa = caidas.length > 5 ? 650 : 1300;
  encolar(async () => {
    const quietos = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!quietos) {
      // 1. Intro: el cielo se llena de meteoritos
      const caja = el("div", "intro-meteoros");
      for (let i = 0; i < 18; i++) {
        const m = el("div", "meteoro-fondo");
        m.style.setProperty("--x", `${Math.random() * 120}vw`);
        m.style.setProperty("--retraso", `${Math.random() * 1.6}s`);
        m.style.setProperty("--dur", `${0.7 + Math.random() * 0.8}s`);
        m.style.setProperty("--tam", `${4 + Math.random() * 7}vw`);
        m.innerHTML = svgMeteorito();
        caja.append(m);
      }
      const titulo = el("p", "titulo-grande titulo-caos", "☄️ ¡LLUVIA DE METEORITOS!");
      const detalle = el("p", "detalle", `${caidas.length} ${caidas.length === 1 ? "carta de caos cayó" : "cartas de caos cayeron"} sobre la pista. ¡Que no cunda el pánico!`);
      caja.append(titulo, detalle);
      sonarMeteorito(1.4);
      await pantallaCompleta(caja, 2800);
    }

    // 2. Un meteorito por equipo, que se estrella contra su cohete
    for (const a of caidas) {
      const equipo = ultimoTablero && ultimoTablero.equipos.find((e) => e.nombre === a.equipo);
      const c = equipo && carriles.get(equipo.id);
      const texto = a.mensaje.replace(/^☄️\s*/, "");
      const mostrarCarta = () => {
        esperandoImpacto.delete(a.equipo);
        if (ultimoTablero) pintarCarriles(ultimoTablero.equipos);
      };
      if (!c || quietos) {
        mostrarCarta();
        avisoMision({ ...a, icono: "☄️", mensaje: texto, color: "#d112a6" });
        sonar("pip");
        await esperar(900);
        continue;
      }
      c.carril.scrollIntoView({ block: "nearest" });
      const destino = c.cohete.getBoundingClientRect();
      const x = destino.left + destino.width / 2;
      const y = destino.top + destino.height / 2;
      const meteoro = el("div", "meteorito-caida");
      meteoro.innerHTML = svgMeteorito();
      document.body.append(meteoro);
      const angulo = Math.atan2(y + 200, x - innerWidth - 200) * (180 / Math.PI);
      sonarMeteorito(0.9);
      await meteoro.animate(
        [
          { transform: `translate(${innerWidth + 200}px, -200px) rotate(${angulo}deg) scale(0.6)` },
          { transform: `translate(${x}px, ${y}px) rotate(${angulo}deg) scale(1)` },
        ],
        { duration: vuelo, easing: "cubic-bezier(.55,0,.9,.6)", fill: "forwards" }
      ).finished;
      meteoro.remove();

      // ¡Impacto!
      sonarImpacto();
      const explosion = el("div", "explosion");
      explosion.style.left = `${x}px`;
      explosion.style.top = `${y}px`;
      for (let i = 0; i < 10; i++) {
        const chispa = el("span", "chispa");
        chispa.style.setProperty("--a", `${i * 36 + Math.random() * 20}deg`);
        explosion.append(chispa);
      }
      document.body.append(explosion);
      setTimeout(() => explosion.remove(), 1200);
      document.body.classList.remove("temblor");
      void document.body.offsetWidth;
      document.body.classList.add("temblor");
      mostrarCarta();
      c.carril.classList.add("impactado");
      setTimeout(() => c.carril.classList.remove("impactado"), 1600);
      avisoMision({ ...a, icono: "☄️", mensaje: texto, color: "#d112a6" });
      await esperar(pausa);
    }
    document.body.classList.remove("temblor");
  });
}

// ---------- Sonido (síntesis simple, sin archivos) ----------

// Cada tipo de notificación tiene su melodía (frecuencias en Hz, una nota cada 0,11 s)
const MELODIAS = {
  pip: [880],
  registro: [784, 1047],              // alguien se unió: «ding-ding»
  mision: [523, 659, 784],            // misión completa: arpegio
  orbita: [523, 659, 784, 1047, 1319], // en órbita: arpegio largo
  pausa: [784, 523],                  // el reloj se detiene: baja
  reanudar: [523, 784],               // el reloj vuelve: sube
  fin: [784, 784, 784, 1047],         // ¡tiempo!: fanfarria
  nubi: [1175, 1568],                // aparece Nubi: «bip-bop» suave
  resuelta: [659, 880, 1175],         // carta de caos resuelta
  reto: [784, 988, 1319],             // reto bonus completado
};

function contextoAudio() {
  if (!sonido) return null;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return null;
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
  return audio;
}

// Silbido que baja: el meteorito cayendo
function sonarMeteorito(segundos) {
  const a = contextoAudio();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(1400, t);
  o.frequency.exponentialRampToValueAtTime(140, t + segundos);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.08, t + 0.1);
  g.gain.exponentialRampToValueAtTime(0.0001, t + segundos);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + segundos + 0.05);
}

// Golpe grave con ruido: el impacto
function sonarImpacto() {
  const a = contextoAudio();
  if (!a) return;
  const t = a.currentTime;
  const largo = Math.floor(a.sampleRate * 0.5);
  const buffer = a.createBuffer(1, largo, a.sampleRate);
  const datos = buffer.getChannelData(0);
  for (let i = 0; i < largo; i++) datos[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 3);
  const ruido = a.createBufferSource();
  ruido.buffer = buffer;
  const filtro = a.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.frequency.value = 900;
  const gr = a.createGain();
  gr.gain.value = 0.5;
  ruido.connect(filtro).connect(gr).connect(a.destination);
  ruido.start(t);
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(90, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.4);
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.55);
}

let audio = null;
function sonar(tipo) {
  if (!sonido) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
  const t = audio.currentTime;
  const notas = MELODIAS[tipo] || MELODIAS.pip;
  notas.forEach((f, i) => {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = "triangle";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + i * 0.11);
    g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.11 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.35);
    o.connect(g).connect(audio.destination);
    o.start(t + i * 0.11);
    o.stop(t + i * 0.11 + 0.4);
  });
}

// Los navegadores no dejan sonar una página hasta que alguien la toca.
// Mientras el sonido esté encendido y bloqueado, se muestra un aviso; el primer clic o tecla lo desbloquea.
function audioBloqueado() {
  return !audio || audio.state !== "running";
}
function pintarAvisoSonido() {
  $("aviso-sonido").classList.toggle("oculto", !(sonido && audioBloqueado()));
}
function desbloquearAudio() {
  if (!sonido || !audioBloqueado()) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().then(() => {
      pintarAvisoSonido();
      sonar("pip"); // confirma que ya suena
    }, () => {});
  } catch {}
}
["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, desbloquearAudio, { capture: true }));

// ---------- Reloj ----------

function pintarReloj() {
  const restante = reloj.restante();
  if (restante === null) return;
  const estado = reloj.estado();
  const caja = $("caja-reloj");
  $("reloj").textContent = estado === "espera" ? formatearTiempo(reloj.duracion()) : formatearTiempo(restante);
  const textos = { espera: "LISTOS PARA DESPEGAR", corriendo: "TIEMPO RESTANTE", pausado: "EN PAUSA", terminado: "¡TIEMPO!" };
  $("reloj-estado").textContent = estado === "corriendo" && restante < 0 ? "TIEMPO EXTRA" : textos[estado];
  caja.classList.toggle("alerta", estado === "corriendo" && restante <= 600 && restante > 120);
  caja.classList.toggle("critico", (estado === "corriendo" && restante <= 120) || estado === "terminado");
  caja.classList.toggle("pausado", estado === "pausado");
}

// ---------- Ciclo principal ----------

async function actualizar() {
  try {
    const t = await api("/api/tablero");
    $("conexion").classList.add("oculto");
    ultimoTablero = t;
    reloj.actualizar(t.evento);
    $("evento").textContent = t.evento.nombre;
    document.title = `Carrera en vivo · ${t.evento.nombre}`;
    $("g-equipos").textContent = t.global.equipos;
    $("g-personas").textContent = t.global.personas;
    $("g-progreso").textContent = `${Math.round(t.global.progreso)}%`;
    $("g-orbita").textContent = t.global.enOrbita;
    // Las cartas recién caídas no se muestran en el carril hasta que su meteorito se estrelle
    if (ultimaActividad !== null) {
      for (const a of t.actividad) {
        if (a.id > ultimaActividad && a.tipo === "caos" && !/resolvió/.test(a.mensaje)) esperandoImpacto.add(a.equipo);
      }
    }
    pintarCarriles(t.equipos);
    pintarRanking(t.equipos);
    pintarActividad(t.actividad);

    const nuevas = ultimaActividad === null ? [] : t.actividad.filter((a) => a.id > ultimaActividad).reverse();
    if (t.actividad.length) ultimaActividad = Math.max(ultimaActividad || 0, ...t.actividad.map((a) => a.id));
    else if (ultimaActividad === null) ultimaActividad = 0;
    const meteoros = nuevas.filter((a) => a.tipo === "caos" && !/resolvió/.test(a.mensaje));
    if (meteoros.length) lluviaDeMeteoritos(meteoros);
    for (const a of nuevas) {
      if (a.tipo === "caos" && !/resolvió/.test(a.mensaje)) continue; // ya van en la lluvia
      if (a.tipo === "caos") encolar(async () => { avisoMision({ ...a, icono: "✅" }); sonar("resuelta"); await esperar(700); });
      else if (a.tipo === "reto") encolar(async () => { avisoMision({ ...a, icono: /completó/.test(a.mensaje) ? "🏅" : "🎖️", color: "#11c4df" }); sonar(/completó/.test(a.mensaje) ? "reto" : "nubi"); await esperar(700); });
      else if (a.tipo === "mision") celebrarMision(a);
      else if (a.tipo === "orbita") celebrarOrbita(a);
      else if (a.tipo === "registro") encolar(async () => { avisoMision({ ...a, icono: a.icono }); sonar("registro"); await esperar(700); });
      else if (a.tipo === "reloj" && /Despegue/.test(a.mensaje)) cuentaRegresiva();
      else if (a.tipo === "reloj" && /Tiempo/.test(a.mensaje)) encolar(async () => { sonar("fin"); mostrarPodio(); await esperar(500); });
      else if (a.tipo === "reloj" && /pausa/i.test(a.mensaje)) sonar("pausa");
      else if (a.tipo === "reloj" && /Seguimos/.test(a.mensaje)) sonar("reanudar");
      else sonar("pip"); // cualquier otra notificación (reloj reiniciado, tipos nuevos)
    }
  } catch (err) {
    $("conexion").textContent = err.message.startsWith("Falta API_URL") ? err.message : "Reconectando con la API…";
    $("conexion").classList.remove("oculto");
  }
}

function pintarQr() {
  const url = `${location.origin}/equipo`;
  $("url-equipo").textContent = url.replace(/^https?:\/\//, "");
  try {
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    $("qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch {
    $("qr").remove();
  }
}

// ---------- Controles ----------

function pintarBotonSonido() {
  $("btn-sonido").textContent = sonido ? "🔊 Sonido encendido" : "🔇 Sonido apagado";
  pintarAvisoSonido();
}
$("btn-sonido").onclick = () => {
  sonido = !sonido;
  try { localStorage.setItem(CLAVE_SONIDO, sonido ? "encendido" : "apagado"); } catch {}
  if (sonido) {
    if (audioBloqueado()) desbloquearAudio();
    else sonar("pip");
  }
  pintarBotonSonido();
};
$("aviso-sonido").onclick = desbloquearAudio;
pintarBotonSonido();
$("btn-podio").onclick = mostrarPodio;
$("btn-pantalla").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
document.addEventListener("keydown", (e) => {
  if (e.key === "f" || e.key === "F") $("btn-pantalla").click();
  if (e.key === "p" || e.key === "P") mostrarPodio();
  if (e.key === "s" || e.key === "S") $("btn-sonido").click();
  if (e.key === "Escape") document.querySelectorAll(".pantalla").forEach((p) => p.remove());
});

(async () => {
  pintarCielo($("pista"), 140);
  pintarQr();
  setInterval(pintarReloj, 250);
  while (!config) {
    try {
      config = await api("/api/config");
    } catch (err) {
      $("conexion").textContent = err.message;
      $("conexion").classList.remove("oculto");
      await esperar(3000);
    }
  }
  prepararPista();
  await actualizar();
  setInterval(actualizar, INTERVALO_MS);
})();
