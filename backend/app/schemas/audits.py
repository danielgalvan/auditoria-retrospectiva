from pydantic import BaseModel


class AuditedCidPayload(BaseModel):
    cid: str


class AuditOccurrenceStatusPayload(BaseModel):
    active: bool
