import json

import pytest
from fastapi import HTTPException

from app.services.attachments.tasy import occurrence_attachment_panel as panel


def occurrence_record(sequence=51, occurrence_sequence=119):
    return {
        "NR_SEQUENCIA": sequence,
        "NR_SEQ_OCORRENCIA": occurrence_sequence,
        "NM_ANEXO": "Protocolo antigo",
        "DT_ANEXO": {
            "@class": "java.time.Instant",
            "tipo": "INSTANT",
            "value": "2026-10-19T03:00:00Z",
        },
        "DS_ANEXO": "tasy-storage://bucket/file.pdf?file.pdf",
        "_hashCode": "record-hash",
    }


def setup_panel(monkeypatch, datasource_record=None):
    urls, payloads = [], []
    monkeypatch.setattr(
        panel,
        "_get_schematic_headers",
        lambda *_: ("https://tasy", {"Authorization": "BEARER x"}),
    )
    if datasource_record is not None:
        datasource_response = {"dados": [datasource_record]}
    else:
        datasource_response = None

    def post(url, _headers, payload, **_kwargs):
        urls.append(url)
        payloads.append(payload)
        if payload.get("acao") == "NEW_RECORD":
            return json.dumps(
                {
                    "dados": {
                        "registro": {
                            "NR_SEQUENCIA": 51,
                            "NR_SEQ_OCORRENCIA": 119,
                            "DT_ANEXO": {
                                "@class": "java.time.Instant",
                                "tipo": "INSTANT",
                                "value": "2026-10-19T03:00:00Z",
                            },
                        },
                        "paramsByName": {"NR_SEQ_OCORRENCIA": 119},
                    }
                }
            ).encode()
        if payload.get("tipoAtivacao") == 3:
            return json.dumps(datasource_response or {"dados": []}).encode()
        return b'{"dados": {}}'

    monkeypatch.setattr(panel, "_post_tasy_json", post)
    monkeypatch.setattr(
        panel,
        "_upload_tasy_attachment",
        lambda *_: "tasy-storage://bucket/new-file.pdf?new-file.pdf",
    )
    return urls, payloads


def test_add_occurrence_attachment_uses_its_tasy_panel_and_storage_column(monkeypatch):
    urls, payloads = setup_panel(monkeypatch)

    sequence = panel.add_tasy_occurrence_attachment(
        "OPS_Projetos",
        {"token_data": {"access_token": "token"}},
        119,
        "manual.pdf",
        "Manual da ocorrência",
        "application/pdf",
        b"pdf-bytes",
        "2026-10-19",
    )

    assert sequence == 51
    assert "/dbpanels/1062407/new-record?view-code=92805" in urls[0]
    assert payloads[0]["paramsByName"]["NR_SEQ_OCORRENCIA"] == 119
    assert payloads[1]["acao"] == "INSERT"
    assert payloads[1]["tableName"] == "PLS_OCORRENCIA_ANEXO"
    assert payloads[1]["registro"]["NM_ANEXO"] == "Manual da ocorrência"
    assert payloads[1]["registro"]["DS_ANEXO"].startswith("tasy-storage://")
    assert payloads[1]["registro"]["DT_ANEXO"]["value"] == "2026-10-19T03:00:00.000Z"
    assert (
        payloads[1]["attachedFile"]["DS_ANEXO"]["stored"]
        == payloads[1]["registro"]["DS_ANEXO"]
    )


def test_update_occurrence_attachment_persists_metadata_for_matching_record(
    monkeypatch,
):
    urls, payloads = setup_panel(monkeypatch, occurrence_record())

    panel.update_tasy_occurrence_attachment(
        "OPS_Projetos",
        {"token_data": {"access_token": "token"}},
        119,
        51,
        "tasy-storage://bucket/file.pdf?file.pdf",
        "Manual revisado",
        "2026-10-20",
    )

    assert len(urls) == 2
    assert payloads[1]["acao"] == "UPDATE"
    assert payloads[1]["registro"]["NM_ANEXO"] == "Manual revisado"
    assert payloads[1]["registro"]["DT_ANEXO"]["value"] == "2026-10-20T03:00:00.000Z"
    assert payloads[1]["registroOld"]["NM_ANEXO"] == "Protocolo antigo"
    assert "attachedFile" not in payloads[1]


def test_delete_occurrence_attachment_uses_panel_delete_and_checks_scope(monkeypatch):
    urls, payloads = setup_panel(monkeypatch, occurrence_record())

    panel.delete_tasy_occurrence_attachment(
        "OPS_Projetos",
        {"token_data": {"access_token": "token"}},
        119,
        51,
        "tasy-storage://bucket/file.pdf?file.pdf",
    )

    assert urls[0].endswith("criteria-code=60688&view-code=92805")
    assert "/dbpanels/1062407/delete?view-code=92805" in urls[1]
    assert payloads[1]["acao"] == "DELETE"
    assert payloads[1]["records"][0]["NR_SEQ_OCORRENCIA"] == 119
    assert "_hashCode" not in payloads[1]["registro"]


def test_update_occurrence_attachment_rejects_record_outside_occurrence(monkeypatch):
    setup_panel(monkeypatch, occurrence_record(51, occurrence_sequence=764))

    with pytest.raises(HTTPException) as error:
        panel.update_tasy_occurrence_attachment(
            "OPS_Projetos",
            {"token_data": {"access_token": "token"}},
            119,
            51,
            "tasy-storage://bucket/file.pdf?file.pdf",
            "Manual revisado",
        )

    assert error.value.status_code == 404
