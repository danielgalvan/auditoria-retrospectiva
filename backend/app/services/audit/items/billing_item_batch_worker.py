"""Executor limitado para lotes longos de decisões Tasy."""

from concurrent.futures import Future, ThreadPoolExecutor
from typing import Callable


# Cada processo limita sua própria concorrência. O bloqueio por análise fica no
# Oracle e é compartilhado entre processos e instâncias.
_BATCH_EXECUTOR = ThreadPoolExecutor(
    max_workers=2, thread_name_prefix="audit-billing-batch"
)


def submit_billing_item_batch(task: Callable[[], None]) -> Future:
    return _BATCH_EXECUTOR.submit(task)
