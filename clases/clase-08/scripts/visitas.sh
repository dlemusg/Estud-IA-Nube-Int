#!/usr/bin/env bash
# Clase 8 · Visitas de prueba a CUALQUIER dirección, para que el vigía tenga qué revisar.
# Uso: bash scripts/visitas.sh http://localhost:8080/productos 30      # 30 segundos
source "$(dirname "$0")/comun.sh"
DESTINO="${1:?Uso: bash scripts/visitas.sh URL [SEGUNDOS]}"
fin=$(( $(date +%s) + ${2:-30} ))
codigos=$(mktemp)
while [ "$(date +%s)" -lt "$fin" ]; do
  curl -s -o "$NULO" -w '%{http_code}\n' --max-time 10 "$DESTINO" >> "$codigos"
  sleep 0.3
done
echo "Visitas a $DESTINO terminadas. Códigos:$(sort "$codigos" | uniq -c | awk '{printf " %s×%s", $2, $1}')"
rm -f "$codigos"
