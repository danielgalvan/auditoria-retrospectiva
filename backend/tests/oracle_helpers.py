"""Helpers compartilhados pelos testes que acessam o Oracle real."""

import os

import pytest


def _number(name: str) -> int:
    value = os.getenv(name)
    if not value:
        pytest.skip(f"{name} não definido")
    return int(value)


def _user_session() -> dict[str, object]:
    """Retorna o contexto mínimo usado pelas conexões da API."""
    return {
        "username": os.getenv("ORACLE_TEST_USER", "t3590"),
        "establishment": _number("ORACLE_TEST_ESTABLISHMENT"),
    }
