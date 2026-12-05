// Pruebas de la API completa contra PostgreSQL real en memoria (PGlite) con el SQL de db/tablero.sql.
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { crearApp } = require("../src/app");
const { crearBaseEnMemoria } = require("../src/memoria");
const M = require("../src/misiones");

let servidor, url, codigo;
const PIN = "1234";

before(async () => {
  const db = await crearBaseEnMemoria();
  servidor = crearApp({ db, adminPin: PIN }).listen(0);
  await new Promise((r) => servidor.once("listening", r));
  url = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());

async function pedir(metodo, ruta, cuerpo, encabezados = {}) {
  const r = await fetch(url + ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...encabezados },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  return { estado: r.status, cuerpo: await r.json() };
}
const equipo = () => ({ "X-Codigo-Equipo": codigo });
const admin = { "X-Pin": PIN };
const nuevo = { nombre: "Los Cohetes", icono: "🚀", color: "#ff7c1a", variante: "agendaya", participantes: ["Ana", "Luis"] };

test("salud responde con la base conectada", async () => {
  const { cuerpo } = await pedir("GET", "/salud");
  assert.strictEqual(cuerpo.baseDeDatos, "conectada");
});

test("registrar un equipo devuelve un código de 4 caracteres", async () => {
  const { estado, cuerpo } = await pedir("POST", "/api/equipos", nuevo);
  assert.strictEqual(estado, 201);
  assert.match(cuerpo.codigo, /^[A-Z0-9]{4}$/);
  assert.deepStrictEqual(cuerpo.equipo.participantes, ["Ana", "Luis"]);
  codigo = cuerpo.codigo;
});

test("no se repiten nombres de equipo (sin importar mayúsculas)", async () => {
  const { estado } = await pedir("POST", "/api/equipos", { ...nuevo, nombre: "los cohetes" });
  assert.strictEqual(estado, 409);
});

test("rechaza un registro sin participantes o con ícono inventado", async () => {
  assert.strictEqual((await pedir("POST", "/api/equipos", { ...nuevo, nombre: "Otro", participantes: [] })).estado, 400);
  assert.strictEqual((await pedir("POST", "/api/equipos", { ...nuevo, nombre: "Otro", icono: "💩" })).estado, 400);
});

test("antes de arrancar el reloj no se puede marcar un paso", async () => {
  const { estado, cuerpo } = await pedir("PUT", "/api/equipos/yo/pasos/m0-ideas", { hecho: true }, equipo());
  assert.strictEqual(estado, 409);
  assert.match(cuerpo.error, /aún no empieza/);
});

test("el facilitador necesita el PIN correcto", async () => {
  assert.strictEqual((await pedir("POST", "/api/admin/reloj", { accion: "iniciar" }, { "X-Pin": "0000" })).estado, 401);
  assert.strictEqual((await pedir("POST", "/api/admin/reloj", { accion: "iniciar" }, admin)).estado, 200);
});

test("completar una misión la anuncia una sola vez en la actividad", async () => {
  for (const p of M.misiones[0].pasos) await pedir("PUT", `/api/equipos/yo/pasos/${p.id}`, { hecho: true }, equipo());
  await pedir("PUT", "/api/equipos/yo/pasos/m0-repo", { hecho: false }, equipo());
  await pedir("PUT", "/api/equipos/yo/pasos/m0-repo", { hecho: true }, equipo());
  const { cuerpo } = await pedir("GET", "/api/tablero");
  const anuncios = cuerpo.actividad.filter((a) => a.tipo === "mision");
  assert.strictEqual(anuncios.length, 1);
  assert.match(anuncios[0].mensaje, /Misión 0/);
  assert.strictEqual(cuerpo.equipos[0].misionActual, "m1");
  assert.strictEqual(cuerpo.equipos[0].lugar, 1);
});

test("hacer todos los pasos pone al equipo en órbita", async () => {
  for (const p of M.pasos) await pedir("PUT", `/api/equipos/yo/pasos/${p.id}`, { hecho: true }, equipo());
  const { cuerpo } = await pedir("GET", "/api/tablero");
  assert.strictEqual(cuerpo.equipos[0].enOrbita, true);
  assert.strictEqual(cuerpo.equipos[0].progreso, 100);
  assert.strictEqual(cuerpo.global.enOrbita, 1);
  assert.ok(cuerpo.actividad.some((a) => a.tipo === "orbita"));
});

test("ajustar la duración y pausar el reloj", async () => {
  const total = await pedir("POST", "/api/admin/duracion", { totalMinutos: 150 }, admin);
  assert.strictEqual(total.cuerpo.evento.duracion_s, 9000);
  const menos = await pedir("POST", "/api/admin/duracion", { minutos: -10 }, admin);
  assert.strictEqual(menos.cuerpo.evento.duracion_s, 8400);
  const pausa = await pedir("POST", "/api/admin/reloj", { accion: "pausar" }, admin);
  assert.strictEqual(pausa.cuerpo.evento.estado, "pausado");
  const paso = await pedir("PUT", "/api/equipos/yo/pasos/m0-ideas", { hecho: false }, equipo());
  assert.strictEqual(paso.estado, 409);
});

test("el enlace de la app debe ser https", async () => {
  assert.strictEqual((await pedir("PUT", "/api/equipos/yo/app", { url: "http://x.com" }, equipo())).estado, 400);
  const ok = await pedir("PUT", "/api/equipos/yo/app", { url: "https://startup-x.vercel.app" }, equipo());
  assert.strictEqual(ok.cuerpo.equipo.url_app, "https://startup-x.vercel.app");
});

test("el facilitador agrega y quita participantes de un equipo", async () => {
  const sinPin = await pedir("GET", "/api/admin/equipos");
  assert.strictEqual(sinPin.estado, 401);

  const { cuerpo } = await pedir("GET", "/api/admin/equipos", null, admin);
  const eq = cuerpo.equipos[0];
  assert.deepStrictEqual(eq.participantes.map((p) => p.nombre), ["Ana", "Luis"]);

  const agregado = await pedir("POST", `/api/admin/equipos/${eq.id}/participantes`, { nombre: "Camila" }, admin);
  assert.strictEqual(agregado.estado, 201);
  assert.deepStrictEqual(agregado.cuerpo.participantes.map((p) => p.nombre), ["Ana", "Luis", "Camila"]);
  assert.strictEqual((await pedir("POST", `/api/admin/equipos/${eq.id}/participantes`, { nombre: "X" }, admin)).estado, 400);
  assert.strictEqual((await pedir("POST", "/api/admin/equipos/999999/participantes", { nombre: "Nadie" }, admin)).estado, 404);

  // El equipo lo ve en su panel y la proyección cuenta a la persona nueva
  assert.deepStrictEqual((await pedir("GET", "/api/equipos/yo", null, equipo())).cuerpo.equipo.participantes, ["Ana", "Luis", "Camila"]);
  assert.strictEqual((await pedir("GET", "/api/tablero")).cuerpo.global.personas, 3);

  const luis = agregado.cuerpo.participantes.find((p) => p.nombre === "Luis");
  const quitado = await pedir("DELETE", `/api/admin/equipos/${eq.id}/participantes/${luis.id}`, null, admin);
  assert.deepStrictEqual(quitado.cuerpo.participantes.map((p) => p.nombre), ["Ana", "Camila"]);
  assert.strictEqual((await pedir("DELETE", `/api/admin/equipos/${eq.id}/participantes/${luis.id}`, null, admin)).estado, 404);
});

test("un equipo no pasa de 6 personas ni queda vacío", async () => {
  const { cuerpo } = await pedir("GET", "/api/admin/equipos", null, admin);
  const eq = cuerpo.equipos[0];
  let lista = eq.participantes;
  while (lista.length < 6) {
    lista = (await pedir("POST", `/api/admin/equipos/${eq.id}/participantes`, { nombre: `Persona ${lista.length}` }, admin)).cuerpo.participantes;
  }
  const lleno = await pedir("POST", `/api/admin/equipos/${eq.id}/participantes`, { nombre: "Séptima" }, admin);
  assert.strictEqual(lleno.estado, 400);
  assert.match(lleno.cuerpo.error, /máximo 6/);
  assert.strictEqual((await pedir("POST", "/api/equipos/yo/participantes", { nombre: "Séptima" }, equipo())).estado, 400);

  for (const p of lista.slice(1)) await pedir("DELETE", `/api/admin/equipos/${eq.id}/participantes/${p.id}`, null, admin);
  const ultima = await pedir("DELETE", `/api/admin/equipos/${eq.id}/participantes/${lista[0].id}`, null, admin);
  assert.strictEqual(ultima.estado, 400);
  assert.match(ultima.cuerpo.error, /al menos una/);
});

test("lluvia de meteoritos: una carta al azar por equipo, sin respuesta para el equipo", async () => {
  const otro = await pedir("POST", "/api/equipos", { ...nuevo, nombre: "Nube Paisa", participantes: ["Sara"] });
  const codigoOtro = otro.cuerpo.codigo;

  assert.strictEqual((await pedir("POST", "/api/admin/caos", {})).estado, 401);
  const { cuerpo: cat } = await pedir("GET", "/api/admin/caos", null, admin);
  assert.strictEqual(cat.catalogo.length, 8);
  assert.ok(cat.catalogo[0].respuesta);

  const lluvia = await pedir("POST", "/api/admin/caos", { equipos: "todos" }, admin);
  assert.strictEqual(lluvia.estado, 201);
  assert.strictEqual(lluvia.cuerpo.caidas.length, 2);
  const [c1, c2] = lluvia.cuerpo.caidas.map((c) => c.carta.id);
  assert.notStrictEqual(c1, c2, "en una lluvia, cartas distintas mientras alcancen");

  // El equipo ve su carta, pero no la respuesta esperada
  const { cuerpo: yo } = await pedir("GET", "/api/equipos/yo", null, equipo());
  assert.ok(yo.equipo.caos.carta.reto);
  assert.strictEqual(yo.equipo.caos.carta.respuesta, undefined);
  assert.strictEqual(yo.equipo.caos.minutos, 5);

  // La proyección la muestra y la actividad la anuncia
  const { cuerpo: t } = await pedir("GET", "/api/tablero");
  assert.ok(t.equipos.every((e) => e.caos && e.caos.emoji));
  assert.strictEqual(t.actividad.filter((a) => a.tipo === "caos").length, 2);

  // Con una carta activa, otro meteorito no le cae a ese equipo
  const repetida = await pedir("POST", "/api/admin/caos", { equipos: "todos" }, admin);
  assert.strictEqual(repetida.estado, 409);
  assert.match(repetida.cuerpo.error, /sin resolver/);

  // El equipo la resuelve; otro equipo no puede resolver una carta ajena
  const ajena = await pedir("POST", `/api/equipos/yo/caos/${yo.equipo.caos.id}/resolver`, null, { "X-Codigo-Equipo": codigoOtro });
  assert.strictEqual(ajena.estado, 404);
  const resuelta = await pedir("POST", `/api/equipos/yo/caos/${yo.equipo.caos.id}/resolver`, null, equipo());
  assert.strictEqual(resuelta.cuerpo.equipo.caos, null);
  assert.strictEqual(resuelta.cuerpo.equipo.cartasResueltas, 1);
  assert.ok((await pedir("GET", "/api/tablero")).cuerpo.actividad.some((a) => /resolvió la carta/.test(a.mensaje)));

  // Solo al equipo que ya resolvió le cae un meteorito nuevo, y nunca la misma carta
  const segunda = await pedir("POST", "/api/admin/caos", { equipos: "todos" }, admin);
  assert.strictEqual(segunda.cuerpo.caidas.length, 1);
  assert.strictEqual(segunda.cuerpo.caidas[0].equipo, "Los Cohetes");
  const primeraMia = lluvia.cuerpo.caidas.find((c) => c.equipo === "Los Cohetes").carta.id;
  assert.notStrictEqual(segunda.cuerpo.caidas[0].carta.id, primeraMia);
  assert.strictEqual(segunda.cuerpo.saltados.length, 1);

  // El facilitador resuelve o retira cartas
  const { cuerpo: lanz } = await pedir("GET", "/api/admin/caos", null, admin);
  const activaOtro = lanz.lanzadas.find((l) => l.equipo.nombre === "Nube Paisa" && !l.resuelta_en);
  await pedir("POST", `/api/admin/caos/${activaOtro.id}/resolver`, null, admin);
  const activaMia = lanz.lanzadas.find((l) => l.equipo.nombre === "Los Cohetes" && !l.resuelta_en);
  const quitada = await pedir("DELETE", `/api/admin/caos/${activaMia.id}`, null, admin);
  assert.strictEqual(quitada.cuerpo.lanzadas.filter((l) => !l.resuelta_en).length, 0);

  // Una carta fija a un equipo elegido
  const recibidas = new Set(lanz.lanzadas.filter((l) => l.equipo.nombre === "Nube Paisa").map((l) => l.carta.id));
  const nueva = cat.catalogo.find((c) => !recibidas.has(c.id)).id;
  const fija = await pedir("POST", "/api/admin/caos", { equipos: [otro.cuerpo.equipo.id], carta: nueva }, admin);
  assert.strictEqual(fija.cuerpo.caidas[0].carta.id, nueva);
  const yaLaTiene = await pedir("POST", "/api/admin/caos", { equipos: [otro.cuerpo.equipo.id], carta: [...recibidas][0] }, admin);
  assert.strictEqual(yaLaTiene.estado, 409);
  assert.strictEqual((await pedir("POST", "/api/admin/caos", { equipos: [], carta: "x" }, admin)).estado, 400);
});

test("retos bonus: el facilitador los asigna, el equipo los ve y los completa", async () => {
  const otro = await pedir("POST", "/api/equipos", { ...nuevo, nombre: "Nube Veloz", participantes: ["Sara"] });
  const codigoOtro = otro.cuerpo.codigo;

  assert.strictEqual((await pedir("POST", "/api/admin/retos", { reto: "una-sola-nube", equipos: [] })).estado, 401);
  const { cuerpo: cat } = await pedir("GET", "/api/admin/retos", null, admin);
  assert.ok(cat.catalogo.length >= 1);
  assert.ok(cat.catalogo[0].notasDocente, "el facilitador ve las notas docente");

  const { cuerpo: yo0 } = await pedir("GET", "/api/equipos/yo", null, equipo());
  const idMio = yo0.equipo.id;
  assert.strictEqual((await pedir("POST", "/api/admin/retos", { reto: "inventado", equipos: [idMio] }, admin)).estado, 400);
  assert.strictEqual((await pedir("POST", "/api/admin/retos", { reto: "una-sola-nube", equipos: [] }, admin)).estado, 400);

  const asignar = await pedir("POST", "/api/admin/retos", { reto: "una-sola-nube", equipos: [idMio] }, admin);
  assert.strictEqual(asignar.estado, 201);
  assert.strictEqual(asignar.cuerpo.asignados.length, 1);
  // No se asigna dos veces
  const otraVez = await pedir("POST", "/api/admin/retos", { reto: "una-sola-nube", equipos: [idMio] }, admin);
  assert.strictEqual(otraVez.estado, 409);

  // El equipo ve el reto con pasos, pero sin notas docente
  const { cuerpo: yo } = await pedir("GET", "/api/equipos/yo", null, equipo());
  assert.strictEqual(yo.equipo.retos.length, 1);
  assert.ok(yo.equipo.retos[0].reto.pasos.length > 0);
  assert.strictEqual(yo.equipo.retos[0].reto.notasDocente, undefined);
  assert.strictEqual(yo.equipo.retos[0].completado, false);

  // La proyección marca al equipo con reto activo y lo anuncia
  const { cuerpo: t } = await pedir("GET", "/api/tablero");
  assert.ok(t.equipos.find((e) => e.id === idMio).reto);
  assert.strictEqual(t.actividad.filter((a) => a.tipo === "reto").length, 1);

  // Otro equipo no puede completar un reto ajeno
  const ajeno = await pedir("POST", `/api/equipos/yo/retos/${yo.equipo.retos[0].id}/completar`, null, { "X-Codigo-Equipo": codigoOtro });
  assert.strictEqual(ajeno.estado, 404);

  // El equipo lo completa
  const completo = await pedir("POST", `/api/equipos/yo/retos/${yo.equipo.retos[0].id}/completar`, null, equipo());
  assert.strictEqual(completo.cuerpo.equipo.retos[0].completado, true);
  assert.strictEqual((await pedir("GET", "/api/tablero")).cuerpo.equipos.find((e) => e.id === idMio).reto, null);
  assert.ok((await pedir("GET", "/api/tablero")).cuerpo.actividad.some((a) => /completó el reto bonus/.test(a.mensaje)));

  // El facilitador también puede asignar a varios, completar y retirar
  const multi = await pedir("POST", "/api/admin/retos", { reto: "una-sola-nube", equipos: [otro.cuerpo.equipo.id] }, admin);
  assert.strictEqual(multi.estado, 201);
  const { cuerpo: lista } = await pedir("GET", "/api/admin/retos", null, admin);
  const activo = lista.asignados.find((a) => a.equipo.nombre === "Nube Veloz" && !a.completado_en);
  const retirado = await pedir("DELETE", `/api/admin/retos/${activo.id}`, null, admin);
  assert.strictEqual(retirado.cuerpo.asignados.filter((a) => a.equipo.nombre === "Nube Veloz").length, 0);
});

test("limpiar borra todo y reinicia el reloj", async () => {
  assert.strictEqual((await pedir("POST", "/api/admin/limpiar", { confirmar: "no" }, admin)).estado, 400);
  await pedir("POST", "/api/admin/limpiar", { confirmar: "BORRAR" }, admin);
  const { cuerpo } = await pedir("GET", "/api/tablero");
  assert.strictEqual(cuerpo.equipos.length, 0);
  assert.strictEqual(cuerpo.evento.estado, "espera");
});
