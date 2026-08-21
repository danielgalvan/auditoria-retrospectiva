#!/bin/bash

set -euo pipefail

echo "========================================"
echo "   AUDITORIA RETROSPECTIVA"
echo "========================================"
echo ""

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_PATH="$ROOT/frontend"
BACKEND_PATH="$ROOT/backend"
FRONTEND_PORT=5173
BACKEND_PORT=5174

# A sessão local do backend fica em memória. Desabilitar o reload evita que
# alterações de arquivos encerrem todas as sessões enquanto a aplicação roda.
export APP_RELOAD="${APP_RELOAD:-false}"
export SESSION_IDLE_TIMEOUT_SECONDS="${SESSION_IDLE_TIMEOUT_SECONDS:-43200}"
export APP_HOST="${APP_HOST:-127.0.0.1}"
export APP_PORT="$BACKEND_PORT"

port_owner() {
    local port="$1"
    powershell.exe -NoProfile -Command "\$connection = Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if (\$connection) { \$connection.OwningProcess }" | tr -d '\r'
}

require_free_port() {
    local port="$1"
    local service="$2"
    local pid
    # No Git Bash, a consulta sem resultado pode retornar código diferente de
    # zero. Isso significa apenas que não há listener na porta.
    pid="$(port_owner "$port" || true)"

    if [ -n "$pid" ]; then
        echo "ERRO: a porta $port, necessária para $service, já está em uso (processo $pid)."
        echo "Feche a instância anterior da aplicação e execute este arquivo novamente."
        exit 1
    fi
}

FRONTEND_PID=""
BACKEND_PID=""

cleanup() {
    local exit_code=$?
    trap - EXIT INT TERM

    # No Windows, npm e Python podem criar subprocessos. taskkill /T encerra
    # toda a árvore iniciada por este script e evita portas presas ao fechar.
    [ -n "$FRONTEND_PID" ] && taskkill.exe //PID "$FRONTEND_PID" //T //F >/dev/null 2>&1 || true
    [ -n "$BACKEND_PID" ] && taskkill.exe //PID "$BACKEND_PID" //T //F >/dev/null 2>&1 || true
    wait "$FRONTEND_PID" 2>/dev/null || true
    wait "$BACKEND_PID" 2>/dev/null || true
    exit "$exit_code"
}

trap cleanup EXIT INT TERM

require_free_port "$FRONTEND_PORT" "o frontend"
require_free_port "$BACKEND_PORT" "o backend"

echo "Iniciando Frontend em http://localhost:$FRONTEND_PORT..."
(
    cd "$FRONTEND_PATH"
    npm run dev -- --host 127.0.0.1 --port "$FRONTEND_PORT" --strictPort
) &
FRONTEND_PID=$!

echo "Iniciando Backend em http://localhost:$BACKEND_PORT..."
(
    cd "$BACKEND_PATH"
    if [ -f ".venv/bin/activate" ]; then
        source ".venv/bin/activate"
    else
        source ".venv/Scripts/activate"
    fi
    python run.py
) &
BACKEND_PID=$!

echo ""
echo "========================================"
echo "   SERVIÇOS INICIADOS"
echo "========================================"
echo ""
echo "Frontend: http://localhost:$FRONTEND_PORT"
echo "Backend:  http://localhost:$BACKEND_PORT"
echo "Swagger:  http://localhost:$BACKEND_PORT/docs"
echo ""
echo "Para encerrar os dois serviços, pressione Ctrl+C nesta janela."
echo ""

wait "$FRONTEND_PID" "$BACKEND_PID"
