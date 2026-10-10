#!/bin/bash

set -euo pipefail

echo "========================================"
echo "   AUDITORIA RETROSPECTIVA"
echo "========================================"
echo ""

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_PATH="$ROOT/frontend"
BACKEND_PATH="$ROOT/backend"
FRONTEND_PORT=""
BACKEND_PORT=""

# A sessão local do backend fica em memória. Desabilitar o reload evita que
# alterações de arquivos encerrem todas as sessões enquanto a aplicação roda.
export APP_RELOAD="${APP_RELOAD:-false}"
export SESSION_IDLE_TIMEOUT_SECONDS="${SESSION_IDLE_TIMEOUT_SECONDS:-43200}"
export APP_HOST="${APP_HOST:-127.0.0.1}"

if [ -f "$BACKEND_PATH/.venv/bin/activate" ]; then
    source "$BACKEND_PATH/.venv/bin/activate"
elif [ -f "$BACKEND_PATH/.venv/Scripts/activate" ]; then
    source "$BACKEND_PATH/.venv/Scripts/activate"
else
    echo "ERRO: o ambiente virtual do backend não foi encontrado."
    exit 1
fi

port_is_available() {
    local port="$1"
    python -c 'import socket, sys; s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1) if hasattr(socket, "SO_EXCLUSIVEADDRUSE") else None; s.bind(("127.0.0.1", int(sys.argv[1]))); s.close()' "$port" >/dev/null 2>&1
}

find_available_port() {
    local first_port="$1"
    local last_port="$2"
    local excluded_port="${3:-}"
    local port
    for ((port = first_port; port <= last_port; port++)); do
        if [ "$port" != "$excluded_port" ] && port_is_available "$port"; then
            printf '%s' "$port"
            return 0
        fi
    done
    return 1
}

if ! FRONTEND_PORT="$(find_available_port 5173 5190)"; then
    echo "ERRO: não há porta livre para o frontend entre 5173 e 5190."
    exit 1
fi

if ! BACKEND_PORT="$(find_available_port 5174 5190 "$FRONTEND_PORT")"; then
    echo "ERRO: não há porta livre para o backend entre 5174 e 5190."
    exit 1
fi

export APP_PORT="$BACKEND_PORT"
export VITE_API_URL="http://localhost:$BACKEND_PORT"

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

echo "Iniciando Frontend em http://localhost:$FRONTEND_PORT..."
(
    cd "$FRONTEND_PATH"
    npm run dev -- --host 127.0.0.1 --port "$FRONTEND_PORT" --strictPort
) &
FRONTEND_PID=$!

echo "Iniciando Backend em http://localhost:$BACKEND_PORT..."
(
    cd "$BACKEND_PATH"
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
