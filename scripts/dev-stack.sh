#!/usr/bin/env bash
#
# dev-stack.sh — arranca/para el stack completo de CypherDream v2 (demo local).
#
# Levanta, en orden y esperando a que cada pieza esté lista:
#   1. Servicios Docker: PostgreSQL 16, Kubo y IPFS Cluster (docker-compose.yml).
#   2. Índice del catálogo: migración y API en 127.0.0.1:3002.
#   3. Cadena local Hardhat en 127.0.0.1:8545 y despliegue del contrato.
#   4. Cliente nuevo (Vite) en http://localhost:5173.
#
# La configuración se toma de `.env` en la raíz del repo (si no existe, se crea
# a partir de `.env.example`). Tras el despliegue, el script añade a ese mismo
# `.env` la dirección del contrato y las variables `VITE_*`.
#
# Uso:
#   ./scripts/dev-stack.sh            # = up
#   ./scripts/dev-stack.sh up
#   ./scripts/dev-stack.sh status
#   ./scripts/dev-stack.sh logs [hardhat|catalog|vite]
#   ./scripts/dev-stack.sh down        # para app y contenedores (conserva datos)
#   ./scripts/dev-stack.sh down --wipe # además borra los volúmenes (datos)
#
# Requisitos: Node.js 20+ (con `process.loadEnvFile`), npm y Docker con el
# daemon en marcha. Las dependencias de los subproyectos se instalan solas si
# faltan.
#
# Notas de estado actual:
#   - El contrato se despliega con `--network localhost` (el script `npm run
#     deploy` apunta a la red en proceso; ver anomalía A-60).
#   - Los procesos se lanzan desacoplados (setsid); sus logs y PIDs quedan en
#     .dev-stack/. Este directorio está ignorado por git.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUNTIME="$ROOT/.dev-stack"
LOGS="$RUNTIME/logs"
PIDS="$RUNTIME/pids"

log() { printf '\033[1;36m[dev-stack]\033[0m %s\n' "$*"; }
ok()  { printf '\033[1;32m[dev-stack]\033[0m %s\n' "$*"; }
err() { printf '\033[1;31m[dev-stack]\033[0m %s\n' "$*" >&2; }

# Cargar la configuración local (.env en la raíz). Si falta, se crea desde
# .env.example para que cualquiera pueda arrancar sin configurar nada.
ENV_FILE="$ROOT/.env"
ENV_EXAMPLE="$ROOT/.env.example"
if [ ! -f "$ENV_FILE" ]; then
  if [ -f "$ENV_EXAMPLE" ]; then
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    log "No existía .env; creado a partir de .env.example."
  else
    err "Falta $ENV_FILE y $ENV_EXAMPLE."
    exit 1
  fi
fi
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

HARDHAT_PORT="${HARDHAT_PORT:-8545}"
CATALOG_PORT="${CATALOG_API_PORT:-3002}"
VITE_PORT="${VITE_PORT:-5173}"
CHAIN_ID="${CHAIN_ID:-31337}"
RPC_URL="${RPC_URL:-http://127.0.0.1:${HARDHAT_PORT}}"
DATABASE_URL="${DATABASE_URL:-postgres://demo:demo@127.0.0.1:5432/indice}"

need() {
  command -v "$1" >/dev/null 2>&1 || { err "Falta '$1' en el PATH."; exit 1; }
}

require_docker() {
  need docker
  docker compose version >/dev/null 2>&1 || { err "Falta 'docker compose' (v2)."; exit 1; }
  if ! docker info >/dev/null 2>&1; then
    err "El daemon de Docker no está disponible. Arráncalo y vuelve a intentarlo."
    err "  p. ej.:  sudo service docker start   (o)   sudo dockerd >/tmp/dockerd.log 2>&1 &"
    exit 1
  fi
}

is_port_open() {
  (exec 3<>"/dev/tcp/127.0.0.1/$1") >/dev/null 2>&1
}

wait_for_port() {
  local port="$1" name="$2" tries="${3:-120}" i
  for ((i = 0; i < tries; i++)); do
    is_port_open "$port" && return 0
    sleep 1
  done
  err "Timeout esperando $name en 127.0.0.1:${port}."
  return 1
}

wait_for_rpc() {
  local tries="${1:-120}" i
  for ((i = 0; i < tries; i++)); do
    if curl -fsS -X POST -H 'Content-Type: application/json' \
      --data '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}' \
      "$RPC_URL" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  err "Timeout esperando el RPC de Hardhat en $RPC_URL."
  return 1
}

wait_for_http() {
  local url="$1" name="$2" tries="${3:-120}" i
  for ((i = 0; i < tries; i++)); do
    curl -fsS "$url" >/dev/null 2>&1 && return 0
    sleep 1
  done
  err "Timeout esperando $name ($url)."
  return 1
}

ensure_deps() {
  local dir="$1"
  if [ ! -d "$dir/node_modules" ]; then
    log "Instalando dependencias en $dir ..."
    if [ -f "$dir/package-lock.json" ]; then
      ( cd "$dir" && npm ci )
    else
      ( cd "$dir" && npm install )
    fi
  fi
}

# set_env_var <fichero> <CLAVE> <valor>: fija CLAVE=valor en el fichero sin
# duplicar la entrada (reemplaza la existente o la añade al final).
set_env_var() {
  local file="$1" key="$2" value="$3" tmp
  tmp="$(mktemp)"
  awk -v k="$key" -v v="$value" '
    index($0, k "=") == 1 { print k "=" v; found = 1; next }
    { print }
    END { if (!found) print k "=" v }
  ' "$file" >"$tmp"
  mv "$tmp" "$file"
}

start_bg() {
  # start_bg <name> <workdir> <cmd...>
  local name="$1" dir="$2"
  shift 2
  local logfile="$LOGS/$name.log"
  (
    cd "$dir"
    setsid "$@" >"$logfile" 2>&1 </dev/null &
    echo $! >"$PIDS/$name.pid"
  )
  sleep 0.4
  local pid
  pid="$(cat "$PIDS/$name.pid")"
  if ! kill -0 "$pid" 2>/dev/null; then
    err "No arrancó '$name'. Últimas líneas de $logfile:"
    tail -n 25 "$logfile" >&2 || true
    exit 1
  fi
  log "$name arrancado (pid $pid, log $logfile)"
}

pid_running() {
  local f="$PIDS/$1.pid"
  [ -f "$f" ] || return 1
  local pid
  pid="$(cat "$f")"
  kill -0 "$pid" 2>/dev/null
}

preflight_ports() {
  local busy=0
  for pair in "${HARDHAT_PORT}:Hardhat" "${CATALOG_PORT}:catalog-api" "${VITE_PORT}:Vite"; do
    local port="${pair%%:*}" name="${pair##*:}"
    if is_port_open "$port"; then
      err "El puerto ${port} (${name}) ya está en uso."
      busy=1
    fi
  done
  if [ "$busy" -eq 1 ]; then
    err "Pare el stack anterior con: ./scripts/dev-stack.sh down"
    exit 1
  fi
}

compose() {
  ( cd "$ROOT" && docker compose "$@" )
}

up() {
  need node
  need npm
  require_docker
  mkdir -p "$LOGS" "$PIDS"

  preflight_ports

  ensure_deps "$ROOT/blockchain"
  ensure_deps "$ROOT/catalog-api"
  ensure_deps "$ROOT/client-v2"

  log "Levantando servicios Docker (PostgreSQL, Kubo, IPFS Cluster) ..."
  compose up -d --wait postgres kubo ipfs-cluster
  ok "Servicios Docker listos."

  log "Aplicando migración del índice ..."
  ( cd "$ROOT/catalog-api" && npm run migrate )

  log "Arrancando nodo Hardhat en ${RPC_URL} ..."
  start_bg hardhat "$ROOT/blockchain" npx hardhat node
  wait_for_rpc

  log "Desplegando el contrato en el nodo local (--network localhost) ..."
  local deploy_log="$LOGS/deploy.log"
  ( cd "$ROOT/blockchain" && npx hardhat run scripts/deploy.ts --network localhost ) \
    | tee "$deploy_log"
  local address
  address="$(grep -oE 'Marketplace deployed at: 0x[0-9a-fA-F]{40}' "$deploy_log" \
    | grep -oE '0x[0-9a-fA-F]{40}' | tail -n 1 || true)"
  if [ -z "${address:-}" ]; then
    err "No se pudo leer la dirección desplegada. Revisa $deploy_log"
    exit 1
  fi
  ok "Contrato desplegado en $address"

  log "Añadiendo la dirección del contrato y las variables VITE_* a .env ..."
  set_env_var "$ENV_FILE" VITE_CONTRACT_ADDRESS "$address"
  set_env_var "$ENV_FILE" VITE_CHAIN_ID "$CHAIN_ID"
  set_env_var "$ENV_FILE" VITE_RPC_URL "$RPC_URL"

  log "Arrancando catalog-api en 127.0.0.1:${CATALOG_PORT} ..."
  start_bg catalog "$ROOT/catalog-api" \
    env RPC_URL="$RPC_URL" \
    MARKETPLACE_ADDRESS="$address" \
    CHAIN_ID="$CHAIN_ID" \
    DATABASE_URL="$DATABASE_URL" \
    CATALOG_API_PORT="$CATALOG_PORT" \
    npm start
  wait_for_http "http://127.0.0.1:${CATALOG_PORT}/catalog-api/health" "catalog-api"

  log "Arrancando el cliente Vite en http://localhost:${VITE_PORT} ..."
  start_bg vite "$ROOT/client-v2" npm run dev -- --strictPort --port "$VITE_PORT"
  wait_for_port "$VITE_PORT" "Vite"

  cat <<EOF

$(ok "Stack de CypherDream v2 arriba.")

  Cliente:      http://localhost:${VITE_PORT}
  Catálogo API: http://127.0.0.1:${CATALOG_PORT}/catalog-api/health
  RPC (chain):  ${RPC_URL}  (chainId ${CHAIN_ID})
  Contrato:     ${address}

  Red en MetaMask: RPC ${RPC_URL}, chainId ${CHAIN_ID}.
  Cuentas de prueba: mnemónico público
    "test test test test test test test test test test test junk"
  (claves completas en ${LOGS}/hardhat.log).

  Configuración: .env (raíz; el script añade VITE_CONTRACT_ADDRESS)
  Logs:  ${LOGS}/
  Estado: ./scripts/dev-stack.sh status
  Parar:  ./scripts/dev-stack.sh down
EOF
}

down() {
  local wipe=false
  [ "${1:-}" = "--wipe" ] && wipe=true
  mkdir -p "$PIDS"

  local names=(hardhat catalog vite) name pid
  for name in "${names[@]}"; do
    local f="$PIDS/$name.pid"
    [ -f "$f" ] || continue
    pid="$(cat "$f")"
    if kill -0 "$pid" 2>/dev/null; then
      log "Parando $name (pgid $pid) ..."
      kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
    fi
  done

  sleep 1
  for name in "${names[@]}"; do
    local f="$PIDS/$name.pid"
    [ -f "$f" ] || continue
    pid="$(cat "$f")"
    if kill -0 "$pid" 2>/dev/null; then
      kill -KILL -- "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
    fi
    rm -f "$f"
  done

  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    if $wipe; then
      log "Parando contenedores y borrando volúmenes (datos) ..."
      compose down --volumes
    else
      log "Parando contenedores (se conservan los datos) ..."
      compose down
    fi
  else
    log "Docker no disponible; solo se pararon los procesos de la app."
  fi

  ok "Stack parado."
}

status() {
  local name state
  for name in hardhat catalog vite; do
    if pid_running "$name"; then
      state="up (pid $(cat "$PIDS/$name.pid"))"
    else
      state="down"
    fi
    printf '  %-8s %s\n' "$name" "$state"
  done
  echo "  Puertos:"
  for pair in "${HARDHAT_PORT}:Hardhat" "${CATALOG_PORT}:catalog-api" "${VITE_PORT}:Vite"; do
    local port="${pair%%:*}" label="${pair##*:}"
    if is_port_open "$port"; then
      printf '    %-5s %s  (abierto)\n' "$port" "$label"
    else
      printf '    %-5s %s  (cerrado)\n' "$port" "$label"
    fi
  done
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    echo "  Docker:"
    compose ps || true
  fi
}

logs() {
  local which="${1:-}"
  mkdir -p "$LOGS"
  if [ -n "$which" ]; then
    [ -f "$LOGS/$which.log" ] || { err "No existe $LOGS/$which.log"; exit 1; }
    tail -n 100 -f "$LOGS/$which.log"
  else
    tail -n 40 -f "$LOGS/hardhat.log" "$LOGS/catalog.log" "$LOGS/vite.log"
  fi
}

usage() {
  sed -n '2,31p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

cmd="${1:-up}"
case "$cmd" in
  up)      up ;;
  down)    shift; down "${1:-}" ;;
  status)  status ;;
  logs)    shift; logs "${1:-}" ;;
  -h|--help|help) usage ;;
  *) err "Comando desconocido: $cmd"; echo; usage; exit 1 ;;
esac
