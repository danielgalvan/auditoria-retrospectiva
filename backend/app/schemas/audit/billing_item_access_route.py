from pydantic import BaseModel, Field


class BillingItemAccessRoutePayload(BaseModel):
    account_number: int = Field(gt=0)
    procedure_account_id: int = Field(gt=0)
    access_route_code: str = Field(min_length=1, max_length=20)
