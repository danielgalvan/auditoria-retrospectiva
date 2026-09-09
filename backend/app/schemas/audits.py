from pydantic import BaseModel


class AuditedCidPayload(BaseModel):
    cid: str
