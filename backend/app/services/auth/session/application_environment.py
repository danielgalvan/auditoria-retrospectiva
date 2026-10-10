"""Helpers for the normalized application environment used by audit events."""

import os
import re


def get_audit_environment() -> str:
    """Return a safe, normalized environment label for audit storage and queries."""
    environment = os.getenv("APP_ENV", "development").strip().upper()
    return environment if re.fullmatch(r"[A-Z0-9_-]{1,40}", environment) else "DEVELOPMENT"
