from pydantic import BaseModel


class AuditedCidPayload(BaseModel):
    cid: str


class AuditOccurrenceStatusPayload(BaseModel):
    active: bool


class AuditOccurrenceGlossPayload(BaseModel):
    nr_seq_mot_liberacao: int
    ds_parecer: str
    nr_seq_conta_proc: int | None = None
    nr_seq_conta_mat: int | None = None
    nr_seq_proc_partic: int | None = None


class AuditOccurrenceReleasePayload(AuditOccurrenceGlossPayload):
    nr_id_transacao: int
