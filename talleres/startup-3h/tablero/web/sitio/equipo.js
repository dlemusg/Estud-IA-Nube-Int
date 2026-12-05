// Página del equipo: registro, ingreso con código y checklist de misiones.
let config = null;
let codigo = codigoGuardado.leer();
let equipo = null;
const reloj = crearReloj();
const eleccion = { icono: null, color: null };
const nombresVariante = { agendaya: "AgendaYa", antojo: "Antojo", parcero: "Parcero", huellitas: "Huellitas", otra: "Idea propia" };

function mostrar(vista) {
  $("cargando").classList.add("oculto");
  $("vista-registro").classList.toggle("oculto", vista !== "registro");
  $("vista-equipo").classList.toggle("oculto", vista !== "equipo");
}

function mensaje(id, texto, tipo = "error") {
  $(id).className = `mensaje ${texto ? tipo : ""}`;
  $(id).textContent = texto || "";
}

// ---------- Registro ----------

function prepararRegistro() {
  const iconos = $("iconos");
  iconos.innerHTML = "";
  for (const icono of config.iconos) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = icono;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", `Ícono ${icono}`);
    b.onclick = () => elegir("icono", icono, iconos, b);
    iconos.append(b);
  }
  const colores = $("colores");
  colores.innerHTML = "";
  for (const color of config.colores) {
    const b = document.createElement("button");
    b.type = "button";
    b.style.background = color;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", `Color ${color}`);
    b.onclick = () => elegir("color", color, colores, b);
    colores.append(b);
  }
  elegir("icono", config.iconos[0], iconos, iconos.firstChild);
  elegir("color", config.colores[0], colores, colores.firstChild);
  $("participantes").innerHTML = "";
  agregarParticipante();
  agregarParticipante();
}

function elegir(tipo, valor, grupo, boton) {
  eleccion[tipo] = valor;
  grupo.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === boton)));
}

function agregarParticipante() {
  const lista = $("participantes");
  if (lista.children.length >= 6) return;
  const fila = document.createElement("div");
  fila.className = "fila-participante";
  fila.innerHTML = `<input type="text" maxlength="60" placeholder="Nombre y apellido" aria-label="Participante"><button type="button" aria-label="Quitar">×</button>`;
  fila.querySelector("button").onclick = () => fila.remove();
  lista.append(fila);
  $("agregar-participante").disabled = lista.children.length >= 6;
}

$("agregar-participante").onclick = agregarParticipante;

$("form-registro").onsubmit = async (e) => {
  e.preventDefault();
  const participantes = [...$("participantes").querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
  $("registrar").disabled = true;
  mensaje("msg-registro", "Registrando…", "exito");
  try {
    const r = await api("/api/equipos", {
      metodo: "POST",
      cuerpo: { nombre: $("nombre").value, icono: eleccion.icono, color: eleccion.color, variante: $("variante").value, participantes },
    });
    codigo = r.codigo;
    codigoGuardado.guardar(codigo);
    equipo = r.equipo;
    mensaje("msg-registro", "");
    confeti({ cantidad: 140, color: equipo.color });
    await cargarEquipo();
  } catch (err) {
    mensaje("msg-registro", err.message);
  } finally {
    $("registrar").disabled = false;
  }
};

$("form-codigo").onsubmit = async (e) => {
  e.preventDefault();
  const valor = $("codigo").value.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(valor)) return mensaje("msg-codigo", "El código tiene 4 letras o números");
  codigo = valor;
  try {
    await cargarEquipo();
    codigoGuardado.guardar(codigo);
  } catch (err) {
    codigo = null;
    mensaje("msg-codigo", err.message);
  }
};

// ---------- Panel del equipo ----------

async function cargarEquipo() {
  const r = await api("/api/equipos/yo", { codigo });
  equipo = r.equipo;
  reloj.actualizar(r.evento);
  pintarEquipo();
  mostrar("equipo");
}

function pintarEquipo() {
  $("avatar").textContent = equipo.icono;
  $("avatar").style.background = equipo.color;
  $("eq-nombre").textContent = equipo.nombre;
  $("eq-variante").textContent = nombresVariante[equipo.variante] || equipo.variante;
  $("eq-personas").textContent = equipo.participantes.join(" · ");
  $("eq-codigo").textContent = equipo.codigo;
  $("porcentaje").textContent = `${Math.round(equipo.progreso)}%`;
  $("barra").style.width = `${equipo.progreso}%`;
  $("barra").style.background = equipo.color;
  if (document.activeElement !== $("url-app")) $("url-app").value = equipo.url_app || "";
  pintarMisiones();
  pintarCaos();
  pintarRetos();
}

// ---------- Carta de caos ----------

let cartaMostrada = null; // id de la carta en pantalla, para animar solo cuando llega una nueva

function pintarCaos() {
  const caja = $("carta-caos");
  const c = equipo.caos;
  if (!c) {
    caja.classList.add("oculto");
    cartaMostrada = null;
    return;
  }
  $("caos-titulo").textContent = `${c.carta.emoji} ${c.carta.titulo}`;
  $("caos-situacion").textContent = c.carta.situacion;
  $("caos-reto").textContent = c.carta.reto;
  caja.classList.remove("oculto");
  if (cartaMostrada !== c.id) {
    cartaMostrada = c.id;
    caja.classList.remove("llegando");
    void caja.offsetWidth;
    caja.classList.add("llegando");
    mensaje("msg-caos", "");
    caja.scrollIntoView({ behavior: "smooth", block: "start" });
    if (navigator.vibrate) navigator.vibrate([200, 80, 200]);
  }
  pintarTiempoCaos();
}

function pintarTiempoCaos() {
  if (!equipo || !equipo.caos) return;
  const limite = new Date(equipo.caos.lanzada_en).getTime() + equipo.caos.minutos * 60000;
  const restante = Math.round((limite - Date.now()) / 1000);
  $("caos-tiempo").textContent = restante >= 0 ? `⏳ ${formatearTiempo(restante)}` : `⏰ +${formatearTiempo(-restante)}`;
  $("caos-tiempo").classList.toggle("vencido", restante < 0);
}

$("caos-resolver").onclick = async () => {
  if (!equipo || !equipo.caos) return;
  $("caos-resolver").disabled = true;
  try {
    const r = await api(`/api/equipos/yo/caos/${equipo.caos.id}/resolver`, { metodo: "POST", codigo });
    equipo = r.equipo;
    pintarEquipo();
  } catch (err) {
    mensaje("msg-caos", err.message);
  } finally {
    $("caos-resolver").disabled = false;
  }
};
setInterval(pintarTiempoCaos, 1000);

// ---------- Retos bonus ----------

const retosMostrados = new Set(); // para animar solo cuando llega uno nuevo

function pintarRetos() {
  const cont = $("retos-bonus");
  const retos = equipo.retos || [];
  cont.innerHTML = "";
  const vistos = new Set();
  for (const item of retos) {
    vistos.add(item.id);
    cont.append(tarjetaReto(item));
  }
  for (const id of [...retosMostrados]) if (!vistos.has(id)) retosMostrados.delete(id);
}

function tarjetaReto(item) {
  const r = item.reto;
  const caja = document.createElement("section");
  caja.className = `reto-bonus${item.completado ? " ok" : ""}`;

  const etiqueta = document.createElement("p");
  etiqueta.className = "reto-bonus-etiqueta";
  etiqueta.textContent = "🎖️ Reto bonus";
  const titulo = document.createElement("h2");
  titulo.textContent = `${r.emoji} ${r.titulo}`;
  const meta = document.createElement("p");
  meta.className = "reto-bonus-meta";
  meta.textContent = `${r.nivel} · ${r.duracion}`;
  caja.append(etiqueta, titulo, meta);

  if (item.completado) {
    const ins = document.createElement("p");
    ins.className = "insignia";
    ins.textContent = "🏅 ¡Reto completado! Crack.";
    caja.append(ins);
    return caja;
  }

  const objetivo = document.createElement("p");
  objetivo.className = "reto-bonus-objetivo";
  objetivo.textContent = r.objetivo;
  const porque = document.createElement("p");
  porque.className = "reto-bonus-porque";
  porque.textContent = r.porque;
  caja.append(objetivo, porque);

  const ol = document.createElement("ol");
  for (const paso of r.pasos) {
    const li = document.createElement("li");
    const b = document.createElement("b");
    b.textContent = paso.titulo + ". ";
    li.append(b, document.createTextNode(paso.detalle));
    ol.append(li);
  }
  caja.append(ol);

  const listo = document.createElement("p");
  listo.className = "reto-bonus-listo";
  const b = document.createElement("b");
  b.textContent = "Listo cuando: ";
  listo.append(b, document.createTextNode(r.listoCuando));
  caja.append(listo);

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "boton";
  boton.textContent = "🏅 ¡Lo logramos!";
  boton.onclick = async () => {
    boton.disabled = true;
    try {
      const resp = await api(`/api/equipos/yo/retos/${item.id}/completar`, { metodo: "POST", codigo });
      equipo = resp.equipo;
      pintarEquipo();
    } catch (err) {
      boton.disabled = false;
      alert(err.message);
    }
  };
  caja.append(boton);

  if (!retosMostrados.has(item.id)) {
    retosMostrados.add(item.id);
    caja.classList.add("llegando");
    setTimeout(() => caja.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
  }
  return caja;
}


function pintarMisiones() {
  const contenedor = $("misiones");
  const abiertas = new Set([...contenedor.querySelectorAll("details[open]")].map((d) => d.dataset.id));
  const primeraVez = !contenedor.children.length;
  const hechos = new Set(equipo.pasosHechos);
  contenedor.innerHTML = "";

  for (const m of config.misiones) {
    const completa = equipo.misionesCompletas.includes(m.id);
    const actual = equipo.misionActual === m.id;
    const listos = m.pasos.filter((p) => hechos.has(p.id)).length;
    const d = document.createElement("details");
    d.className = `mision ${completa ? "completa" : ""} ${actual ? "actual" : ""}`;
    d.dataset.id = m.id;
    d.open = primeraVez ? actual : abiertas.has(m.id) || (actual && !abiertas.size);

    const resumen = document.createElement("summary");
    resumen.innerHTML = `<div><h3></h3><div class="plataforma"></div></div><span class="insignia"></span>`;
    resumen.querySelector("h3").textContent = `Misión ${m.numero} · ${m.titulo}`;
    resumen.querySelector(".plataforma").textContent = `${m.plataforma} · ${listos} de ${m.pasos.length}`;
    resumen.querySelector(".insignia").textContent = completa ? "✓ LISTA" : actual ? "EN CURSO" : "PENDIENTE";
    d.append(resumen);

    for (const p of m.pasos) {
      const fila = document.createElement("label");
      fila.className = `paso ${hechos.has(p.id) ? "hecho" : ""}`;
      const caja = document.createElement("input");
      caja.type = "checkbox";
      caja.checked = hechos.has(p.id);
      caja.onchange = () => marcarPaso(p.id, caja.checked, caja);
      const texto = document.createElement("span");
      texto.textContent = p.texto;
      fila.append(caja, texto);
      d.append(fila);
    }
    contenedor.append(d);
  }
}

async function marcarPaso(pasoId, hecho, caja) {
  const antes = new Set(equipo.misionesCompletas);
  caja.disabled = true;
  try {
    const r = await api(`/api/equipos/yo/pasos/${pasoId}`, { metodo: "PUT", codigo, cuerpo: { hecho } });
    equipo = r.equipo;
    mensaje("msg-pasos", "");
    const nueva = equipo.misionesCompletas.find((id) => !antes.has(id));
    if (equipo.misionActual === null && hecho) {
      confeti({ lluvia: true, cantidad: 260, color: equipo.color });
      mensaje("msg-pasos", "🪐 ¡Están en órbita! Terminaron todas las misiones. Miren la pantalla grande.", "exito");
    } else if (nueva) {
      const m = config.misiones.find((x) => x.id === nueva);
      confeti({ cantidad: 120, color: equipo.color });
      mensaje("msg-pasos", `🚀 ¡Misión ${m.numero} completa! Su cohete avanzó en la pantalla grande.`, "exito");
    }
    pintarEquipo();
  } catch (err) {
    caja.checked = !hecho;
    caja.disabled = false;
    mensaje("msg-pasos", err.message);
  }
}

$("form-app").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const r = await api("/api/equipos/yo/app", { metodo: "PUT", codigo, cuerpo: { url: $("url-app").value } });
    equipo = r.equipo;
    mensaje("msg-app", "Enlace guardado.", "exito");
  } catch (err) {
    mensaje("msg-app", err.message);
  }
};

$("form-persona").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const r = await api("/api/equipos/yo/participantes", { metodo: "POST", codigo, cuerpo: { nombre: $("nueva-persona").value } });
    equipo = r.equipo;
    $("nueva-persona").value = "";
    mensaje("msg-persona", "¡Bienvenida a bordo!", "exito");
    pintarEquipo();
  } catch (err) {
    mensaje("msg-persona", err.message);
  }
};

$("salir").onclick = () => {
  if (!confirm(`¿Salir del equipo en este portátil? Para volver necesitarán el código ${equipo.codigo}.`)) return;
  codigoGuardado.borrar();
  location.reload();
};

// Reloj y sincronización con los compañeros y las cartas de caos (cada 5 s)
const textosEstado = { espera: "Esperando el despegue", corriendo: "Tiempo restante", pausado: "Reloj en pausa", terminado: "¡Tiempo!" };
setInterval(() => {
  const restante = reloj.restante();
  if (restante === null) return;
  $("reloj").textContent = formatearTiempo(restante);
  $("reloj-estado").textContent = restante < 0 && reloj.estado() === "corriendo" ? "Tiempo extra" : textosEstado[reloj.estado()];
}, 250);

setInterval(async () => {
  if (!codigo || !equipo || document.hidden) return;
  try {
    const r = await api("/api/equipos/yo", { codigo });
    reloj.actualizar(r.evento);
    const idCaos = (e) => (e.caos ? e.caos.id : null);
    const firmaRetos = (e) => (e.retos || []).map((x) => `${x.id}:${x.completado}`).join();
    if (
      r.equipo.pasosHechos.join() !== equipo.pasosHechos.join() ||
      r.equipo.participantes.length !== equipo.participantes.length ||
      idCaos(r.equipo) !== idCaos(equipo) ||
      firmaRetos(r.equipo) !== firmaRetos(equipo)
    ) {
      equipo = r.equipo;
      pintarEquipo();
    }
  } catch {}
}, 5000);

// ---------- Arranque ----------
(async () => {
  try {
    config = await api("/api/config");
  } catch (err) {
    return mensaje("cargando", err.message);
  }
  prepararRegistro();
  if (codigo) {
    try {
      return await cargarEquipo();
    } catch (err) {
      if (err.estado === 404) codigoGuardado.borrar();
      codigo = null;
    }
  }
  mostrar("registro");
})();
