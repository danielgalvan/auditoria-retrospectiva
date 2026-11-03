from typing import Literal

from pydantic import BaseModel


class OccurrenceConfigurationPayload(BaseModel):
    occurrence_type: Literal["A", "P"] | None
    enabled: bool
