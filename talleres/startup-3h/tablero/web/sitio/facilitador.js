// Panel del facilitador: reloj, duración, nombre del evento y equipos. Protegido con ADMIN_PIN.
const CLAVE_PIN = "tablero-startup-pin";
let pin = (() => { try { return sessionStorage.getItem(CLAVE_PIN); } catch { return null; } })();
const reloj = crearReloj();
let totalTocado = false;

function mensaje(id, texto, tipo = "error") {
  $(id).className = `mensaje ${texto ? tipo : ""}`;
  $(id).textContent = texto || "";
}

async function entrar(valor) {
  await api("/api/admin/verificar", { metodo: "POST", pin: valor });
  pin = valor;
  try { sessionStorage.setItem(CLAVE_PIN, pin); } catch {}
  $("form-pin").classList.add("oculto");
  $("panel").classList.remove("oculto");
  await refrescar();
}

$("form-pin").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await entrar($("pin").value.trim());
  } catch (err) {
    mensaje("msg-pin", err.message);
  }
};

async function refrescar() {
  const t = await api("/api/tablero");
  reloj.actualizar(t.evento);
  $("estado-texto").textContent = { espera: "En espera: aún no arranca", corriendo: "Corriendo", pausado: "En pausa", terminado: "Terminado" }[t.evento.estado];
  $("duracion-texto").textContent = `Duración total: ${Math.round(t.evento.duracion_s / 60)} min`;
  if (!totalTocado) $("total").value = Math.round(t.evento.duracion_s / 60);
  if (document.activeElement !== $("nombre-evento")) $("nombre-evento").value = t.evento.nombre;

  const botones = { iniciar: ["espera"], pausar: ["corriendo"], reanudar: ["pausado"], terminar: ["corriendo", "pausado"], reiniciar: ["corriendo", "pausado", "terminado"] };
  document.querySelectorAll("[data-accion]").forEach((b) => (b.disabled = !botones[b.dataset.accion].includes(t.evento.estado)));

  $("n-equipos").textContent = t.equipos.length;
  const { equipos: conIds } = await api("/api/admin/equipos", { pin });
  pintarEquipos(t.equipos, new Map(conIds.map((e) => [e.id, e.participantes])));
  const caos = await api("/api/admin/caos", { pin });
  pintarCaos(t.equipos, caos);
  const retos = await api("/api/admin/retos", { pin });
  pintarRetos(t.equipos, retos);
}

// Lo que el facilitador está escribiendo en cada equipo: sobrevive al refresco cada 4 s
const borradores = new Map();

function pintarEquipos(equipos, personasPorEquipo) {
  const lista = $("equipos");
  // No redibujar mientras escribe un nombre: perdería el foco
  if (lista.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;
  lista.innerHTML = equipos.length ? "" : "<p class='sub'>Aún no hay equipos registrados.</p>";

  for (const e of equipos) {
    const personas = personasPorEquipo.get(e.id) || [];
    const bloque = document.createElement("div");
    bloque.className = "bloque-equipo";

    const fila = document.createElement("div");
    fila.className = "fila-equipo";
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.style.background = e.color;
    avatar.textContent = e.icono;
    const info = document.createElement("div");
    const nombre = document.createElement("strong");
    nombre.textContent = e.nombre;
    const detalle = document.createElement("small");
    detalle.textContent = `${personas.length} de 6 ${personas.length === 1 ? "persona" : "personas"}`;
    info.append(nombre, detalle);
    const pct = document.createElement("strong");
    pct.textContent = e.enOrbita ? "🪐 100%" : `${Math.round(e.progreso)}%`;
    const borrar = document.createElement("button");
    borrar.type = "button";
    borrar.textContent = "Borrar";
    borrar.onclick = async () => {
      if (!confirm(`¿Borrar el equipo «${e.nombre}» y todo su avance?`)) return;
      try {
        await api(`/api/admin/equipos/${e.id}`, { metodo: "DELETE", pin });
        refrescar();
      } catch (err) {
        mensaje("msg-equipos", err.message);
      }
    };
    fila.append(avatar, info, pct, borrar);

    // Participantes: un chip por persona, con × para quitarla
    const chips = document.createElement("div");
    chips.className = "chips-personas";
    for (const p of personas) {
      const chip = document.createElement("span");
      chip.className = "chip-persona";
      chip.textContent = p.nombre;
      const quitar = document.createElement("button");
      quitar.type = "button";
      quitar.textContent = "×";
      quitar.title = `Quitar a ${p.nombre}`;
      quitar.setAttribute("aria-label", `Quitar a ${p.nombre} de ${e.nombre}`);
      quitar.disabled = personas.length <= 1;
      quitar.onclick = async () => {
        if (!confirm(`¿Quitar a ${p.nombre} del equipo «${e.nombre}»?`)) return;
        try {
          await api(`/api/admin/equipos/${e.id}/participantes/${p.id}`, { metodo: "DELETE", pin });
          mensaje("msg-equipos", `${p.nombre} salió de ${e.nombre}.`, "exito");
          refrescar();
        } catch (err) {
          mensaje("msg-equipos", err.message);
        }
      };
      chip.append(quitar);
      chips.append(chip);
    }

    // Agregar una persona a este equipo
    const form = document.createElement("form");
    form.className = "agregar-persona";
    form.noValidate = true;
    const entrada = document.createElement("input");
    entrada.type = "text";
    entrada.maxLength = 60;
    entrada.placeholder = personas.length >= 6 ? "Equipo completo (6 personas)" : "Nombre de la persona nueva";
    entrada.setAttribute("aria-label", `Agregar persona a ${e.nombre}`);
    entrada.disabled = personas.length >= 6;
    entrada.value = borradores.get(e.id) || "";
    entrada.oninput = () => borradores.set(e.id, entrada.value);
    const boton = document.createElement("button");
    boton.type = "submit";
    boton.className = "boton secundario";
    boton.textContent = "+ Agregar";
    boton.disabled = personas.length >= 6;
    form.append(entrada, boton);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      boton.disabled = true;
      try {
        await api(`/api/admin/equipos/${e.id}/participantes`, { metodo: "POST", pin, cuerpo: { nombre: entrada.value } });
        mensaje("msg-equipos", `${entrada.value.trim()} se unió a ${e.nombre}.`, "exito");
        borradores.delete(e.id);
        entrada.blur();
        await refrescar();
      } catch (err) {
        mensaje("msg-equipos", err.message);
        boton.disabled = false;
      }
    };

    bloque.append(fila, chips, form);
    lista.append(bloque);
  }
}

document.querySelectorAll("[data-accion]").forEach((b) => {
  b.onclick = async () => {
    const accion = b.dataset.accion;
    if (accion === "terminar" && !confirm("¿Terminar el taller? Se congela el reloj y se muestra el podio.")) return;
    if (accion === "reiniciar" && !confirm("¿Reiniciar el reloj? Los avances de los equipos se conservan.")) return;
    try {
      await api("/api/admin/reloj", { metodo: "POST", pin, cuerpo: { accion } });
      mensaje("msg-reloj", "");
      refrescar();
    } catch (err) {
      mensaje("msg-reloj", err.message);
    }
  };
});

document.querySelectorAll("[data-min]").forEach((b) => {
  b.onclick = async () => {
    try {
      await api("/api/admin/duracion", { metodo: "POST", pin, cuerpo: { minutos: Number(b.dataset.min) } });
      totalTocado = false;
      mensaje("msg-reloj", `Listo: ${b.textContent}`, "exito");
      refrescar();
    } catch (err) {
      mensaje("msg-reloj", err.message);
    }
  };
});

$("total").oninput = () => (totalTocado = true);
$("form-total").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api("/api/admin/duracion", { metodo: "POST", pin, cuerpo: { totalMinutos: Number($("total").value) } });
    totalTocado = false;
    mensaje("msg-reloj", "Duración actualizada.", "exito");
    refrescar();
  } catch (err) {
    mensaje("msg-reloj", err.message);
  }
};

$("form-evento").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api("/api/admin/evento", { metodo: "PUT", pin, cuerpo: { nombre: $("nombre-evento").value } });
    $("nombre-evento").blur();
    mensaje("msg-evento", "Nombre guardado.", "exito");
  } catch (err) {
    mensaje("msg-evento", err.message);
  }
};

$("limpiar").onclick = async () => {
  const palabra = prompt("Esto borra todos los equipos y su avance. Escribe BORRAR para confirmar.");
  if (palabra === null) return;
  try {
    await api("/api/admin/limpiar", { metodo: "POST", pin, cuerpo: { confirmar: palabra.trim() } });
    mensaje("msg-limpiar", "Todo limpio. Listos para un taller nuevo.", "exito");
    refrescar();
  } catch (err) {
    mensaje("msg-limpiar", err.message);
  }
};

// ---------- Cartas de caos ----------

const caosElegidos = new Set(); // ids de equipos marcados
let caosConocidos = new Set(); // equipos ya vistos: los nuevos entran marcados
let ultimasLanzadas = [];
const abiertas = new Set(); // respuestas desplegadas

function pintarCaos(equipos, { catalogo, lanzadas }) {
  ultimasLanzadas = lanzadas;
  // Selector de carta (una sola vez)
  const select = $("caos-carta");
  if (select.options.length === 1) {
    for (const c of catalogo) select.append(new Option(`${c.emoji} ${c.titulo}`, c.id));
  }

  // Equipos: los nuevos llegan marcados; los que tienen una carta sin resolver no se pueden elegir
  const activasPorEquipo = new Map(lanzadas.filter((l) => !l.resuelta_en).map((l) => [l.equipo.id, l]));
  for (const e of equipos) if (!caosConocidos.has(e.id)) caosElegidos.add(e.id);
  caosConocidos = new Set(equipos.map((e) => e.id));
  for (const id of [...caosElegidos]) if (!caosConocidos.has(id)) caosElegidos.delete(id);

  const caja = $("caos-equipos");
  caja.innerHTML = equipos.length ? "" : "<p class='sub'>Aún no hay equipos.</p>";
  for (const e of equipos) {
    const activa = activasPorEquipo.get(e.id);
    const etiqueta = document.createElement("label");
    etiqueta.className = `caos-equipo${activa ? " ocupado" : ""}`;
    const casilla = document.createElement("input");
    casilla.type = "checkbox";
    casilla.disabled = Boolean(activa);
    casilla.checked = !activa && caosElegidos.has(e.id);
    casilla.onchange = () => (casilla.checked ? caosElegidos.add(e.id) : caosElegidos.delete(e.id));
    etiqueta.append(casilla, document.createTextNode(` ${e.icono} ${e.nombre}`));
    if (activa) {
      const ocupado = document.createElement("small");
      ocupado.textContent = ` ${activa.carta.emoji} en juego`;
      etiqueta.append(ocupado);
    }
    caja.append(etiqueta);
  }

  // Cartas en juego y resueltas
  const activas = lanzadas.filter((l) => !l.resuelta_en);
  const resueltas = lanzadas.filter((l) => l.resuelta_en);
  const listaActivas = $("caos-activas");
  listaActivas.innerHTML = activas.length ? "" : "<p class='sub'>Ninguna carta en juego.</p>";
  for (const l of activas) listaActivas.append(filaCarta(l));
  $("n-resueltas").textContent = resueltas.length;
  const listaResueltas = $("caos-resueltas");
  listaResueltas.innerHTML = "";
  for (const l of resueltas) listaResueltas.append(filaCarta(l));
  pintarTiemposCaos();
}

function filaCarta(l) {
  const fila = document.createElement("div");
  fila.className = `carta-lanzada${l.resuelta_en ? " resuelta" : ""}`;
  const cabecera = document.createElement("div");
  cabecera.className = "carta-lanzada-cabecera";
  const titulo = document.createElement("strong");
  titulo.textContent = `${l.equipo.icono} ${l.equipo.nombre} · ${l.carta.emoji} ${l.carta.titulo}`;
  const tiempo = document.createElement("time");
  tiempo.dataset.lanzada = l.lanzada_en;
  if (l.resuelta_en) {
    const min = Math.max(1, Math.round((new Date(l.resuelta_en) - new Date(l.lanzada_en)) / 60000));
    tiempo.textContent = `✅ en ${min} min`;
  }
  cabecera.append(titulo, tiempo);
  if (!l.resuelta_en) {
    const acciones = document.createElement("div");
    acciones.className = "acciones";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.textContent = "✅ Resuelta";
    ok.onclick = () => accionCarta(`/api/admin/caos/${l.id}/resolver`, "POST", `${l.equipo.nombre} resolvió la carta.`);
    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.textContent = "Retirar";
    quitar.title = "La carta desaparece sin contar como resuelta";
    quitar.onclick = () => {
      if (confirm(`¿Retirar la carta «${l.carta.titulo}» de ${l.equipo.nombre}?`)) accionCarta(`/api/admin/caos/${l.id}`, "DELETE", "Carta retirada.");
    };
    acciones.append(ok, quitar);
    cabecera.append(acciones);
  }
  const detalle = document.createElement("details");
  detalle.open = abiertas.has(l.id);
  detalle.ontoggle = () => (detalle.open ? abiertas.add(l.id) : abiertas.delete(l.id));
  const resumen = document.createElement("summary");
  resumen.textContent = "Reto y respuesta esperada";
  const reto = document.createElement("p");
  reto.textContent = `${l.carta.situacion} ${l.carta.reto}`;
  const respuesta = document.createElement("p");
  const b = document.createElement("b");
  b.textContent = "Respuesta esperada: ";
  respuesta.append(b, document.createTextNode(l.carta.respuesta));
  detalle.append(resumen, reto, respuesta);
  fila.append(cabecera, detalle);
  return fila;
}

async function accionCarta(ruta, metodo, exito) {
  try {
    await api(ruta, { metodo, pin });
    mensaje("msg-caos", exito, "exito");
    refrescar();
  } catch (err) {
    mensaje("msg-caos", err.message);
  }
}

function pintarTiemposCaos() {
  document.querySelectorAll("#caos-activas time[data-lanzada]").forEach((t) => {
    const restante = Math.round((new Date(t.dataset.lanzada).getTime() + 5 * 60000 - Date.now()) / 1000);
    t.textContent = restante >= 0 ? `⏳ ${formatearTiempo(restante)}` : `⏰ +${formatearTiempo(-restante)}`;
    t.classList.toggle("vencido", restante < 0);
  });
}
setInterval(pintarTiemposCaos, 1000);

// ---------- Retos bonus ----------

const retoElegidos = new Set();
let retoConocidos = new Set();
let catalogoRetos = [];

function pintarRetos(equipos, { catalogo, asignados }) {
  catalogoRetos = catalogo;
  const select = $("reto-cual");
  if (!select.options.length) {
    for (const r of catalogo) select.append(new Option(`${r.emoji} ${r.titulo}`, r.id));
    select.onchange = pintarRetoElegido;
    pintarRetoElegido();
  }

  // Equipos: los nuevos entran marcados; se puede reasignar aunque ya tengan otro reto distinto
  for (const e of equipos) if (!retoConocidos.has(e.id)) retoElegidos.add(e.id);
  retoConocidos = new Set(equipos.map((e) => e.id));
  for (const id of [...retoElegidos]) if (!retoConocidos.has(id)) retoElegidos.delete(id);

  const retoId = select.value;
  const yaTienen = new Set(asignados.filter((a) => a.reto.id === retoId && !a.completado_en).map((a) => a.equipo.id));
  const caja = $("reto-equipos");
  caja.innerHTML = equipos.length ? "" : "<p class='sub'>Aún no hay equipos.</p>";
  for (const e of equipos) {
    const tiene = yaTienen.has(e.id);
    const etiqueta = document.createElement("label");
    etiqueta.className = `caos-equipo${tiene ? " ocupado" : ""}`;
    const casilla = document.createElement("input");
    casilla.type = "checkbox";
    casilla.disabled = tiene;
    casilla.checked = !tiene && retoElegidos.has(e.id);
    casilla.onchange = () => (casilla.checked ? retoElegidos.add(e.id) : retoElegidos.delete(e.id));
    etiqueta.append(casilla, document.createTextNode(` ${e.icono} ${e.nombre}`));
    if (tiene) { const s = document.createElement("small"); s.textContent = " ya lo tiene"; etiqueta.append(s); }
    caja.append(etiqueta);
  }

  const activos = asignados.filter((a) => !a.completado_en);
  const hechos = asignados.filter((a) => a.completado_en);
  const lista = $("reto-activos");
  lista.innerHTML = activos.length ? "" : "<p class='sub'>Ningún reto asignado.</p>";
  for (const a of activos) lista.append(filaReto(a));
  $("n-reto-ok").textContent = hechos.length;
  const listaOk = $("reto-completados");
  listaOk.innerHTML = "";
  for (const a of hechos) listaOk.append(filaReto(a));
}

function pintarRetoElegido() {
  const r = catalogoRetos.find((x) => x.id === $("reto-cual").value);
  if (!r) return;
  $("reto-resumen").textContent = `${r.nivel} · ${r.duracion} · ${r.objetivo}`;
  const cont = $("reto-detalle");
  cont.innerHTML = "";
  const ol = document.createElement("ol");
  for (const paso of r.pasos) {
    const li = document.createElement("li");
    const b = document.createElement("b");
    b.textContent = paso.titulo + ": ";
    li.append(b, document.createTextNode(paso.detalle));
    ol.append(li);
  }
  cont.append(ol);
  const listo = document.createElement("p");
  listo.innerHTML = "<b>Listo cuando:</b> ";
  listo.append(document.createTextNode(r.listoCuando));
  cont.append(listo);
  if (r.notasDocente) {
    const notas = document.createElement("p");
    notas.className = "notas-docente";
    const b = document.createElement("b");
    b.textContent = "Para ti: ";
    notas.append(b, document.createTextNode(r.notasDocente));
    cont.append(notas);
  }
  // Al cambiar de reto, recalcular qué equipos ya lo tienen en el próximo refresco
  refrescar().catch(() => {});
}

function filaReto(a) {
  const fila = document.createElement("div");
  fila.className = `reto-lanzado${a.completado_en ? " ok" : ""}`;
  const titulo = document.createElement("strong");
  titulo.textContent = `${a.equipo.icono} ${a.equipo.nombre} · ${a.reto.emoji} ${a.reto.titulo}`;
  fila.append(titulo);
  if (a.completado_en) {
    const t = document.createElement("time");
    t.textContent = "🏅 completado";
    fila.append(t);
  } else {
    const acciones = document.createElement("div");
    acciones.className = "acciones";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.textContent = "🏅 Completado";
    ok.onclick = () => accionReto(`/api/admin/retos/${a.id}/completar`, "POST", `${a.equipo.nombre} completó el reto.`);
    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.textContent = "Retirar";
    quitar.onclick = () => { if (confirm(`¿Retirar el reto de ${a.equipo.nombre}?`)) accionReto(`/api/admin/retos/${a.id}`, "DELETE", "Reto retirado."); };
    acciones.append(ok, quitar);
    fila.append(acciones);
  }
  return fila;
}

async function accionReto(ruta, metodo, exito) {
  try {
    await api(ruta, { metodo, pin });
    mensaje("msg-reto", exito, "exito");
    refrescar();
  } catch (err) {
    mensaje("msg-reto", err.message);
  }
}

$("reto-todos").onclick = () => document.querySelectorAll("#reto-equipos input:not(:disabled)").forEach((c) => { c.checked = true; c.onchange(); });
$("reto-ninguno").onclick = () => document.querySelectorAll("#reto-equipos input").forEach((c) => { c.checked = false; c.onchange(); });

$("asignar-reto").onclick = async () => {
  const equipos = [...retoElegidos];
  if (!equipos.length) return mensaje("msg-reto", "Marca al menos un equipo.");
  const boton = $("asignar-reto");
  boton.disabled = true;
  try {
    const r = await api("/api/admin/retos", { metodo: "POST", pin, cuerpo: { reto: $("reto-cual").value, equipos } });
    const nombres = r.asignados.map((a) => a.equipo).join(", ");
    const saltos = r.saltados.length ? ` · Sin cambios: ${r.saltados.map((x) => `${x.equipo} ${x.motivo}`).join("; ")}` : "";
    mensaje("msg-reto", `🎖️ Reto asignado a ${nombres}${saltos}`, "exito");
    await refrescar();
  } catch (err) {
    mensaje("msg-reto", err.message);
  } finally {
    boton.disabled = false;
  }
};


$("caos-todos").onclick = () => {
  document.querySelectorAll("#caos-equipos input:not(:disabled)").forEach((c) => { c.checked = true; c.onchange(); });
};
$("caos-ninguno").onclick = () => {
  document.querySelectorAll("#caos-equipos input").forEach((c) => { c.checked = false; c.onchange(); });
};

// El botón: un meteorito cruza el cielo, se estrella y entonces se lanzan las cartas
$("lanzar-meteorito").onclick = async () => {
  const ocupados = new Set(ultimasLanzadas.filter((l) => !l.resuelta_en).map((l) => l.equipo.id));
  const equipos = [...caosElegidos].filter((id) => !ocupados.has(id));
  if (!equipos.length) return mensaje("msg-caos", "Marca al menos un equipo que no tenga una carta en juego.");
  const boton = $("lanzar-meteorito");
  boton.disabled = true;
  mensaje("msg-caos", "");

  const cielo = $("caos-cielo");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!quieto) {
    const meteoro = document.createElement("span");
    meteoro.className = "caos-meteoro";
    meteoro.textContent = "☄️";
    cielo.append(meteoro);
    await new Promise((r) => setTimeout(r, 800));
    meteoro.remove();
    const boom = document.createElement("span");
    boom.className = "caos-boom";
    cielo.append(boom);
    setTimeout(() => boom.remove(), 650);
    const lanzador = cielo.parentElement;
    lanzador.classList.remove("sacudida");
    void lanzador.offsetWidth;
    lanzador.classList.add("sacudida");
  }

  try {
    const r = await api("/api/admin/caos", { metodo: "POST", pin, cuerpo: { equipos, carta: $("caos-carta").value || null } });
    const lista = r.caidas.map((c) => `${c.equipo} (${c.carta.emoji})`).join(", ");
    const saltos = r.saltados.length ? ` · Sin meteorito: ${r.saltados.map((x) => `${x.equipo}, ${x.motivo}`).join("; ")}` : "";
    mensaje("msg-caos", `☄️ ¡Impacto! Cayeron ${r.caidas.length} ${r.caidas.length === 1 ? "carta" : "cartas"}: ${lista}${saltos}`, "exito");
    await refrescar();
  } catch (err) {
    mensaje("msg-caos", err.message);
  } finally {
    boton.disabled = false;
  }
};

setInterval(() => {
  const r = reloj.restante();
  if (r === null) return;
  $("reloj").textContent = formatearTiempo(reloj.estado() === "espera" ? reloj.duracion() : r);
}, 250);
setInterval(() => { if (pin && !document.hidden) refrescar().catch(() => {}); }, 4000);

if (pin) entrar(pin).catch(() => { pin = null; try { sessionStorage.removeItem(CLAVE_PIN); } catch {} });
