"""Normalização de valores OUT retornados por oracledb."""


def scalar_out(value):
    """Aceita OUT escalar e os formatos tuple/lista usados por doubles antigos."""
    return value[0] if isinstance(value, (tuple, list)) else value
