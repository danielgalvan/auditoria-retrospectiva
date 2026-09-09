from pydantic import BaseModel, Field


class InternalAuditMessagePayload(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
