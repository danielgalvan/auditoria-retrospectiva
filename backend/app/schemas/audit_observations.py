from pydantic import BaseModel, Field


class AuditObservationPayload(BaseModel):
    observation: str = Field(min_length=1, max_length=4000)
