"""Registro em memória dos eventos operacionais da aplicação.

O módulo centraliza os formatos para que, futuramente, erros, alterações,
consultas e acessos possam ser persistidos em uma tabela de auditoria.
"""

from collections import deque
from datetime import datetime, timezone
from inspect import currentframe
from pathlib import Path
import re
from threading import Lock
from typing import Any, Literal

LogCategory = Literal["error", "change", "query", "procedure", "access"]
_logs: deque[dict[str, Any]] = deque(maxlen=500)
_lock = Lock()


def render_sql_with_parameters(sql: str, parameters: dict[str, Any]) -> str:
    """Gera uma versão apenas para diagnóstico da SQL com os binds aplicados."""
    rendered = sql
    for name, value in parameters.items():
        rendered = re.sub(rf":{re.escape(name)}\b", lambda _: str(value), rendered)
    return rendered


def record_log(
    category: LogCategory,
    event: str,
    message: str,
    details: dict[str, Any] | None = None,
) -> None:
    """Registra um evento sem informações pessoais, credenciais ou tokens."""
    caller = currentframe().f_back
    source = None
    if caller:
        backend_root = Path(__file__).resolve().parents[2]
        source_file = Path(caller.f_code.co_filename).resolve()
        try:
            source_file = source_file.relative_to(backend_root)
        except ValueError:
            pass
        source = f"{source_file.as_posix()}:{caller.f_lineno}"

    entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "category": category,
        "event": event,
        "message": message,
        "details": {**(details or {}), "backendSource": source},
    }
    with _lock:
        _logs.appendleft(entry)


def get_logs(
    category: LogCategory | None = None, limit: int = 100
) -> list[dict[str, Any]]:
    with _lock:
        entries = list(_logs)

    if category:
        entries = [entry for entry in entries if entry["category"] == category]
    return entries[: max(1, min(limit, 500))]


def clear_logs(category: LogCategory | None = None) -> int:
    """Remove os logs da categoria informada ou todos os eventos em memória."""
    with _lock:
        if category is None:
            removed_count = len(_logs)
            _logs.clear()
            return removed_count

        current_entries = list(_logs)
        _logs.clear()
        _logs.extend(
            entry for entry in current_entries if entry["category"] != category
        )
        return len(current_entries) - len(_logs)
