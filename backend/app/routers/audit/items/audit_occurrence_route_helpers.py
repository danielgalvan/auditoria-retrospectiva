"""Validações compartilhadas pelos endpoints de glosas e ocorrências."""

from fastapi import HTTPException


def _validate_occurrence_item_context(
    nr_seq_conta_proc: int | None,
    nr_seq_conta_mat: int | None,
    nr_seq_proc_partic: int | None,
):
    if nr_seq_conta_mat and (nr_seq_conta_proc or nr_seq_proc_partic):
        raise HTTPException(
            status_code=422,
            detail="Material não pode ser combinado com procedimento ou participante.",
        )
    if nr_seq_proc_partic and not nr_seq_conta_proc:
        raise HTTPException(
            status_code=422,
            detail="Participante exige o procedimento pai da conta.",
        )


def _validate_opinion_item_context(
    nr_seq_conta_proc: int | None,
    nr_seq_conta_mat: int | None,
    nr_seq_proc_partic: int | None,
):
    if (
        sum(
            value is not None
            for value in (nr_seq_conta_proc, nr_seq_conta_mat, nr_seq_proc_partic)
        )
        != 1
    ):
        raise HTTPException(
            status_code=422,
            detail="Informe exatamente um identificador de procedimento, material ou participante.",
        )
