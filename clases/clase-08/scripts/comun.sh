# Clase 8 · funciones compartidas por los scripts (no se ejecuta solo: los otros scripts lo cargan)

# En Git Bash (Windows) evita que las rutas que empiezan por / se conviertan en rutas de Windows
export MSYS_NO_PATHCONV=1

CLASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LAB="$CLASE/laboratorio"
URL="${URL:-http://localhost:8080}"
IMAGEN="villa-nube:clase-08"
RED_OBS="villa-nube-obs_observacion"

ok()    { printf '  ✔ %s\n' "$1"; }
mal()   { printf '  ✘ %s\n' "$1"; }
titulo(){ printf '\n== %s ==\n' "$1"; }

# py ARCHIVO [argumentos]  → corre un ayudante de scripts/py/ DENTRO de un contenedor de la API.
# Así no necesitas Python instalado: basta Docker. Lee lo que le llegue por la entrada estándar.
py() {
  local archivo="$CLASE/scripts/py/$1"; shift
  local red=()
  # La red del laboratorio solo existe si está encendido (metricas.sh y alertas.sh la necesitan)
  docker network inspect "$RED_OBS" >/dev/null 2>&1 && red=(--network "$RED_OBS")
  docker run --rm -i "${red[@]}" -e PROMETHEUS=http://prometheus:9090 \
    "$IMAGEN" python -c "$(cat "$archivo")" "$@"
}

# NULO: el «agujero negro» donde curl tira lo que no queremos ver.
# En Git Bash, curl es un programa de Windows y no entiende /dev/null (y como MSYS_NO_PATHCONV=1,
# Git Bash ya no lo traduce): allá se llama NUL. En Linux y macOS es /dev/null.
# Regla de estos scripts: curl nunca escribe en un archivo; lo que haya que guardar sale por la
# salida estándar y lo guarda bash con > (bash sí entiende las rutas como /tmp).
if command -v cygpath >/dev/null 2>&1; then NULO=NUL; else NULO=/dev/null; fi

# codigo URL [opciones de curl]  → solo el código HTTP
codigo() { curl -s -o "$NULO" -w '%{http_code}' --max-time 10 "$@"; }

# radicar  → radica una solicitud de prueba (sin datos reales) y devuelve el código HTTP
radicar() {
  curl -s -o "$NULO" -w '%{http_code}' --max-time 15 -X POST "$URL/solicitudes" \
    -H "Content-Type: application/json" "$@" \
    -d "{\"ciudadano\":\"Ciudadana de prueba\",\"tipo\":\"certificado_residencia\",\"fecha_documento\":\"$(date +%F)\"}"
}

# esperar_listo  → espera hasta 90 s a que la API responda /listo a través del balanceador
esperar_listo() {
  for _ in $(seq 1 90); do
    [ "$(codigo "$URL/listo")" = "200" ] && return 0
    sleep 1
  done
  return 1
}
