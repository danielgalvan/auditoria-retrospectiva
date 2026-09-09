from pydantic import BaseModel


class SentAuditMessagePayload(BaseModel):
    account_number: int | None = None
    provider_guide: str = ""
    operator_guide: str = ""
    document_number_1: str = ""
    document_number_2: str = ""
    provider_batch: str = ""
    origin_auditor_type: str = ""
    origin_auditor_code: int | None = None
    origin_council_uf: str = ""
    destination_auditor_type: str = ""
    destination_auditor: str = ""
    destination_council_number: str = ""
    destination_council_uf: str = ""
    message: str = ""
