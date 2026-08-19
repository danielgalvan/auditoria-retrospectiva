#!/bin/bash

echo "========================================"
echo "   AUDITORIA RETROSPECTIVA"
echo "========================================"
echo ""

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

FRONTEND_PATH="$ROOT/frontend"
BACKEND_PATH="$ROOT/backend"

echo "Iniciando Frontend..."

(
    cd "$FRONTEND_PATH" || exit 1
    npm run dev
) &

FRONTEND_PID=$!

echo "Frontend iniciado."
echo ""

echo "Iniciando Backend..."

(
    cd "$BACKEND_PATH" || exit 1
    if [ -f ".venv/bin/activate" ]; then
        source ".venv/bin/activate"
    else
        source ".venv/Scripts/activate"
    fi
    python run.py
) &

BACKEND_PID=$!

echo "Backend iniciado."
echo ""

echo "========================================"
echo "   SERVICOS INICIADOS"
echo "========================================"
echo ""
echo "Frontend: http://localhost:5173"
echo "Backend:  http://localhost:5174"
echo "Swagger:  http://localhost:5174/docs"
echo ""

wait $FRONTEND_PID $BACKEND_PID
