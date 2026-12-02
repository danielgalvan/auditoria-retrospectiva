"""Regras de resumo da pesquisa de Segunda Consulta."""

from collections.abc import Iterable


def minimum_interval_by_analysis(
    intervals: Iterable[tuple[int, int | None]],
) -> dict[int, int]:
    """Resume em dias o menor intervalo disponível por análise."""
    summaries: dict[int, int] = {}
    for analysis_number, interval_days in intervals:
        if interval_days is None:
            continue
        analysis_number = int(analysis_number)
        interval_days = int(interval_days)
        current = summaries.get(analysis_number)
        if current is None or interval_days < current:
            summaries[analysis_number] = interval_days
    return summaries
