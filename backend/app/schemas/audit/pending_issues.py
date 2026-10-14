from pydantic import BaseModel, Field


class PendingIssueCreate(BaseModel):
    nr_seq_conta_proc: int | None = Field(default=None, gt=0)
    nr_seq_conta_mat: int | None = Field(default=None, gt=0)
    nr_seq_proc_partic: int | None = Field(default=None, gt=0)
    titulo: str = Field(min_length=1, max_length=200)
    texto: str = Field(min_length=1, max_length=4000)


class PendingIssueUpdate(BaseModel):
    titulo: str = Field(min_length=1, max_length=200)
    texto: str = Field(min_length=1, max_length=4000)


class PendingIssueResolution(BaseModel):
    resolvida: bool
