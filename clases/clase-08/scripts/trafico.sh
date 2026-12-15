#!/usr/bin/env bash
# Clase 8 · Simula ciudadanos usando Villa Nube durante un rato.
# Sin tráfico no hay métricas: Prometheus no puede calcular «% de errores» si nadie pide nada.
# Uso:
#   bash scripts/trafico.sh            # 60 segundos
#   bash scripts/trafico.sh 120        # 120 segundos
#   bash scripts/trafico.sh 300 &      # en segundo plano, para seguir usando la terminal
source "$(dirname "$0")/comun.sh"
DURACION="${1:-60}"
fin=$(( $(date +%s) + DURACION ))
codigos=$(mktemp)
n=0
echo "Enviando peticiones a $URL durante $DURACION s (radicar, consultar y algunas con datos malos)…"
while [ "$(date +%s)" -lt "$fin" ]; do
  n=$((n+1))
  radicar >> "$codigos"; echo >> "$codigos"
  codigo "$URL/solicitudes" >> "$codigos"; echo >> "$codigos"
  if [ $((n % 5)) -eq 0 ]; then   # de vez en cuando, un ciudadano se equivoca: eso es un 400, no un error del sistema
    curl -s -o "$NULO" -w '%{http_code}\n' --max-time 15 -X POST "$URL/solicitudes" -H "Content-Type: application/json" -d '{"ciudadano":""}' >> "$codigos"
  fi
  sleep 0.3
done
resumen=$(grep -v '^$' "$codigos" | sort | uniq -c | awk '{printf " %s×%s", $2, $1}')
rm -f "$codigos"
echo "Tráfico terminado. Códigos recibidos:$resumen"
echo "(200/201 = bien · 400 = el ciudadano se equivocó · 5xx = falló el sistema · 000 = no hubo respuesta)"
