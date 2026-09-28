from pydantic import BaseModel, Field


class SwitchProfilePayload(BaseModel):
    profile_code: int = Field(gt=0)
