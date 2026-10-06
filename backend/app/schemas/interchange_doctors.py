from pydantic import BaseModel


class InterchangeDoctorActivePayload(BaseModel):
    active: bool
