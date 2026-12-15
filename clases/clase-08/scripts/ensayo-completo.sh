#!/usr/bin/env bash
# Clase 8 · Ensayo completo: corre el laboratorio de la clase de principio a fin, con los tres
# incidentes, y guarda lo que muestra la terminal en ejercicios/salidas/ (para quien no puede
# ejecutarlo). Lo corre el pipeline en cada cambio. Tarda unos 12 minutos.
# Uso: bash scripts/ensayo-completo.sh
set -uo pipefail
source "$(dirname "$0")/comun.sh"
S="$CLASE/scripts"
SALIDAS="$CLASE/ejercicios/salidas"
mkdir -p "$SALIDAS"
errores=0

guardar() { # ARCHIVO TÍTULO  (lee la salida por la entrada estándar)
  { echo "# $2"; echo "# Ensayo real del laboratorio · $(date -u '+%Y-%m-%d %H:%M UTC')"; echo; cat; } > "$SALIDAS/$1"
  echo "  → $1"
}
revisar() { # DESCRIPCIÓN CONDICIÓN
  if eval "$2"; then ok "$1"; else mal "$1"; errores=$((errores+1)); fi
}
incidente() { # NOMBRE ALERTA SEGUNDOS_TRAFICO → provoca, genera tráfico y espera que la alerta suene
  bash "$S/provocar-incidente.sh" "$1" > /tmp/c8_inc_$1 2>&1
  cp /tmp/c8_inc_$1 "$SALIDAS/00-provocar-$1.txt"
  bash "$S/trafico.sh" "$3" > /tmp/c8_traf_$1 2>&1 &
  TRAFICO=$!
  bash "$S/alertas.sh" --esperar "$2" firing 150 > /tmp/c8_espera_$1 2>&1
}

cd "$LAB"
docker compose -f compose.yaml -f trazas.yaml down -v >/dev/null 2>&1

titulo "1 · Encender el laboratorio"
{ docker compose up -d --build --wait --quiet-pull 2>&1 | grep -E 'Container|Network|Volume|Image' | grep -vE 'Waiting|Creating|Starting'; echo; docker compose ps --format 'table {{.Service}}\t{{.Status}}\t{{.Ports}}'; } | guardar 01-arranque.txt "docker compose up -d --build  y  docker compose ps"
revisar "la API responde /listo a través del balanceador" "esperar_listo"
revisar "Prometheus solo se publica en 127.0.0.1" "docker compose ps prometheus --format '{{.Ports}}' | grep -q '127.0.0.1:9090'"
revisar "el balanceador no ofrece /metrics hacia afuera (404)" "[ \"\$(codigo $URL/metrics)\" = 404 ]"

titulo "2 · Pruebas de aceptación de siempre"
URL="$URL" bash "$CLASE/villa-nube/scripts/verificar.sh" 2>&1 | tee /tmp/c8_verificar | guardar 02-verificar.txt "URL=http://localhost:8080 bash villa-nube/scripts/verificar.sh"
revisar "las pruebas P1 a P4 pasan" "! grep -q '✘' /tmp/c8_verificar"

titulo "3 · Seguir una petición por su identificador"
bash "$S/seguir-peticion.sh" 2>&1 | tee /tmp/c8_seguir | guardar 03-seguir-peticion.txt "bash scripts/seguir-peticion.sh"
revisar "la API anotó la solicitud radicada con el mismo request_id" "grep -q 'solicitud_radicada' /tmp/c8_seguir"
revisar "el balanceador anotó la misma petición" "grep -q 'balanceador' /tmp/c8_seguir"
revisar "los registros no traen el nombre del ciudadano" "! docker compose logs api-1 api-2 2>/dev/null | grep -q 'Ciudadana de prueba'"

titulo "4 · Un día normal: tráfico, métricas y alertas en calma"
bash "$S/trafico.sh" 45 2>&1 | tee /tmp/c8_traf_normal | guardar 04-trafico-normal.txt "bash scripts/trafico.sh 45"
sleep 6
bash "$S/metricas.sh" 2>&1 | tee /tmp/c8_met_normal | guardar 05-metricas-normal.txt "bash scripts/metricas.sh  (día normal)"
bash "$S/alertas.sh" 2>&1 | tee /tmp/c8_al_normal | guardar 06-alertas-normal.txt "bash scripts/alertas.sh  (día normal)"
revisar "en un día normal ninguna alerta suena" "! grep -qE 'pending|firing' /tmp/c8_al_normal"
revisar "las dos copias están arriba" "[ \$(grep -cE '^  api-[12] +sí' /tmp/c8_met_normal) = 2 ]"
docker compose exec -T api-1 python -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8080/metrics').read().decode())" 2>&1 \
  | grep -E '^# (HELP|TYPE) villa_peticiones|^villa_peticiones_total|^villa_duracion_segundos_bucket\{.*POST' | head -16 | guardar 07-metrics-crudo.txt "Lo que lee Prometheus: /metrics de api-1 (un pedazo)"
bash "$S/registros.sh" evento=peticion 2>&1 | tail -8 | guardar 08-registros-normal.txt "bash scripts/registros.sh evento=peticion  (últimas líneas)"

titulo "5 · Incidente «lenta»"
incidente lenta RadicarLenta 120
cat /tmp/c8_espera_lenta
revisar "RadicarLenta suena" "grep -q 'llegó' /tmp/c8_espera_lenta"
bash "$S/alertas.sh" 2>&1 | tee /tmp/c8_al_lenta | guardar 09-lenta-alertas.txt "Incidente lenta · bash scripts/alertas.sh"
bash "$S/metricas.sh" 2>&1 | tee /tmp/c8_met_lenta | guardar 10-lenta-metricas.txt "Incidente lenta · bash scripts/metricas.sh"
bash "$S/registros.sh" evento=solicitud_radicada 2>&1 | tail -8 | guardar 11-lenta-registros.txt "Incidente lenta · bash scripts/registros.sh evento=solicitud_radicada"
revisar "RadicarConErrores NO suena: lento no es lo mismo que caído" "! grep -E 'RadicarConErrores +(pending|firing)' /tmp/c8_al_lenta"
revisar "por copia: api-2 pasa de 1 s y api-1 no" "python3 -c \"
import re,sys; t=open('/tmp/c8_met_lenta').read()
v={m[0]:int(m[1]) for m in re.findall(r'^  (api-[12]) .* (\d+) ms', t, re.M)}
sys.exit(0 if v.get('api-2',0)>1000 and v.get('api-1',9999)<1000 else 1)\""
wait $TRAFICO
bash "$S/provocar-incidente.sh" ninguno 2>&1 | tee /tmp/c8_ninguno | guardar 12-lenta-arreglo.txt "Incidente lenta · bash scripts/provocar-incidente.sh ninguno"
bash "$S/trafico.sh" 90 > /dev/null 2>&1 &
TRAFICO=$!
bash "$S/alertas.sh" --esperar RadicarLenta inactive 150 > /tmp/c8_rec_lenta 2>&1
wait $TRAFICO
cat /tmp/c8_rec_lenta
revisar "con la copia arreglada, RadicarLenta se apaga sola" "grep -q 'llegó' /tmp/c8_rec_lenta"
bash "$S/metricas.sh" 2>&1 | guardar 13-lenta-verificacion.txt "Incidente lenta · después del arreglo · bash scripts/metricas.sh"

titulo "6 · Incidente «copia»"
incidente copia CopiaDeApiCaida 70
cat /tmp/c8_espera_copia
revisar "CopiaDeApiCaida suena" "grep -q 'llegó' /tmp/c8_espera_copia"
bash "$S/alertas.sh" 2>&1 | tee /tmp/c8_al_copia | guardar 14-copia-alertas.txt "Incidente copia · bash scripts/alertas.sh"
bash "$S/metricas.sh" 2>&1 | guardar 15-copia-metricas.txt "Incidente copia · bash scripts/metricas.sh"
wait $TRAFICO
cat /tmp/c8_traf_copia | guardar 16-copia-trafico.txt "Incidente copia · lo que vieron los ciudadanos (bash scripts/trafico.sh 70)"
revisar "con una copia caída, los ciudadanos no reciben errores 5xx" "! grep -qE ' 5[0-9][0-9]×' /tmp/c8_traf_copia"
bash "$S/provocar-incidente.sh" ninguno > /dev/null 2>&1

titulo "7 · Incidente «base-datos»"
incidente base-datos RadicarConErrores 70
cat /tmp/c8_espera_base-datos
revisar "RadicarConErrores suena" "grep -q 'llegó' /tmp/c8_espera_base-datos"
bash "$S/alertas.sh" 2>&1 | guardar 17-bd-alertas.txt "Incidente base-datos · bash scripts/alertas.sh"
bash "$S/metricas.sh" 2>&1 | guardar 18-bd-metricas.txt "Incidente base-datos · bash scripts/metricas.sh"
bash "$S/registros.sh" nivel=ERROR 2>&1 | tail -6 | tee /tmp/c8_reg_bd | guardar 19-bd-registros.txt "Incidente base-datos · bash scripts/registros.sh nivel=ERROR"
revisar "el registro de error dice qué falló y trae el request_id" "grep -q 'error_inesperado' /tmp/c8_reg_bd"
wait $TRAFICO

titulo "8 · Recuperación"
bash "$S/provocar-incidente.sh" ninguno 2>&1 | tail -3
revisar "la API vuelve a estar lista" "esperar_listo"
bash "$S/trafico.sh" 80 > /tmp/c8_traf_rec 2>&1 &
TRAFICO=$!
bash "$S/alertas.sh" --esperar RadicarConErrores inactive 150 > /tmp/c8_rec 2>&1
wait $TRAFICO
cat /tmp/c8_rec
revisar "con tráfico sano, la alerta de errores se apaga sola" "grep -q 'llegó' /tmp/c8_rec"
bash "$S/alertas.sh" 2>&1 | guardar 20-recuperacion-alertas.txt "Después de recuperar · bash scripts/alertas.sh"
URL="$URL" bash "$CLASE/villa-nube/scripts/verificar.sh" > /tmp/c8_verif2 2>&1
revisar "las pruebas de aceptación pasan otra vez" "! grep -q '✘' /tmp/c8_verif2"

titulo "9 · Proyectos de práctica con registros JSON"
docker compose down >/dev/null 2>&1
cd "$CLASE/proyectos"
for p in mercado-raices bici-barrio biblioteca-barrio; do
  docker compose -f "$p.yaml" up -d --build --wait --quiet-pull > /tmp/c8_p_$p 2>&1
  case $p in mercado-raices) ruta=/productos;; bici-barrio) ruta=/estaciones;; *) ruta=/;; esac
  { echo "\$ curl -i -H 'X-Request-ID: prueba-$p' http://localhost:8080$ruta  (cabeceras)"; curl -s -D - -o "$NULO" -H "X-Request-ID: prueba-$p" "http://localhost:8080$ruta" | tr -d '\r' | grep -iE '^HTTP|^x-request-id'
    echo; echo "\$ docker compose -f $p.yaml logs borde | grep prueba-$p"; docker compose -f "$p.yaml" logs --no-log-prefix borde | grep "prueba-$p"; } > /tmp/c8_salida_$p 2>&1
  revisar "$p: el borde responde y escribe su línea JSON con el request_id" "grep -q '\"request_id\":\"prueba-$p\"' /tmp/c8_salida_$p"
  cat /tmp/c8_salida_$p
  docker compose -f "$p.yaml" down -v >/dev/null 2>&1
done
cat /tmp/c8_salida_* | guardar 21-proyectos.txt "Los proyectos de práctica detrás de un borde que escribe JSON"

titulo "10 · El vigía: una alerta aplicada para un proyecto"
cd "$CLASE"
docker compose -f proyectos/mercado-raices.yaml up -d --build --wait --quiet-pull > /dev/null 2>&1
{ echo '$ bash scripts/visitas.sh http://localhost:8080/productos 30'; bash scripts/visitas.sh http://localhost:8080/productos 30
  echo; echo '$ bash scripts/vigia.sh proyectos/mercado-raices.yaml --ruta /productos'; bash scripts/vigia.sh proyectos/mercado-raices.yaml --ruta /productos
  echo; echo '$ docker compose -f proyectos/mercado-raices.yaml stop app      # la falla controlada'; docker compose -f proyectos/mercado-raices.yaml stop app 2>&1 | tail -1
  echo; echo '$ bash scripts/visitas.sh http://localhost:8080/productos 30'; bash scripts/visitas.sh http://localhost:8080/productos 30
  echo; echo '$ bash scripts/vigia.sh proyectos/mercado-raices.yaml --ruta /productos'; bash scripts/vigia.sh proyectos/mercado-raices.yaml --ruta /productos
  echo; echo '$ docker compose -f proyectos/mercado-raices.yaml ps -a app'; docker compose -f proyectos/mercado-raices.yaml ps -a app --format 'table {{.Service}}\t{{.Status}}'
} > /tmp/c8_vigia 2>&1
cat /tmp/c8_vigia | guardar 22-vigia-proyecto.txt "El vigía con Mercado Raíces: normal y con la app apagada"
cat /tmp/c8_vigia
revisar "el vigía dice «En calma» con la app sana" "grep -q 'En calma' /tmp/c8_vigia"
revisar "el vigía dice ALERTA con la app apagada" "grep -q 'ALERTA' /tmp/c8_vigia"
docker compose -f proyectos/mercado-raices.yaml down -v > /dev/null 2>&1

titulo "11 · La plantilla para un proyecto propio"
P=$(mktemp -d)
cp -r "$CLASE/../../proyectos/mercado-raices/." "$P/"
mkdir -p "$P/borde" && cp proyectos/borde/default.conf.template "$P/borde/"
cp proyectos/mi-proyecto.plantilla.yaml "$P/compose.observacion.yaml"
( cd "$P"
  { echo '$ docker compose -f compose.observacion.yaml config -q'; docker compose -f compose.observacion.yaml config -q && echo "(nada: está bien escrito)"
    docker compose -f compose.observacion.yaml up -d --build --wait --quiet-pull > /dev/null 2>&1
    echo; echo '$ curl -i -H "X-Request-ID: mi-prueba-1" http://localhost:8080/productos   (cabeceras)'
    curl -s -D - -o "$NULO" -H "X-Request-ID: mi-prueba-1" http://localhost:8080/productos | tr -d '\r' | grep -iE '^HTTP|^x-request-id'
    echo; echo '$ docker compose -f compose.observacion.yaml logs borde | grep mi-prueba-1'
    docker compose -f compose.observacion.yaml logs --no-log-prefix borde | grep mi-prueba-1
    docker compose -f compose.observacion.yaml down -v > /dev/null 2>&1; } > /tmp/c8_propio 2>&1 )
cat /tmp/c8_propio | guardar 23-proyecto-propio.txt "La plantilla del proyecto propio, probada con una copia de Mercado Raíces"
cat /tmp/c8_propio
revisar "la plantilla del proyecto propio funciona" "grep -q '\"request_id\":\"mi-prueba-1\"' /tmp/c8_propio"
rm -rf "$P"

echo
if [ "$errores" -eq 0 ]; then echo "ENSAYO COMPLETO: todo se comportó como dice la guía."; else echo "ENSAYO CON $errores PROBLEMA(S)."; exit 1; fi
