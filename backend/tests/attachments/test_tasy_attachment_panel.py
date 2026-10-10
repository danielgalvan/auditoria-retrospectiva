import json

import pytest
from fastapi import HTTPException

from app.services.attachments.tasy import tasy_attachment_panel as panel


def valid_new_record(audit_number=9885):
    return {
        "dados": {
            "registro": {
                "NR_SEQUENCIA": 51,
                "NR_SEQ_ANALISE": audit_number,
                "DT_ANEXO": {"@class": "java.time.Instant", "tipo": "INSTANT", "value": "2026-10-05T03:00:00Z"},
            },
            "paramsByName": {"NR_SEQ_ANALISE": audit_number, "_schematicObjCode": 1088627},
        }
    }


def test_add_tasy_attachment_runs_prepare_upload_and_insert(monkeypatch):
    urls, payloads = [], []
    monkeypatch.setattr(panel, "_get_schematic_headers", lambda *_: ("https://tasy", {"Authorization": "BEARER x"}))

    def post(url, _headers, payload, **_kwargs):
        urls.append(url)
        payloads.append(payload)
        if payload["acao"] == "NEW_RECORD":
            return json.dumps(valid_new_record()).encode()
        return b'{"dados": {}}'

    monkeypatch.setattr(panel, "_post_tasy_json", post)
    monkeypatch.setattr(panel, "_upload_tasy_attachment", lambda *_args: "tasy-storage://bucket/file.png?file.png")

    sequence = panel.add_tasy_attachment("OPS_Projetos", {}, 9885, "file.png", "invalid", b"bytes")

    assert sequence == 51
    assert len(urls) == 2
    assert payloads[0]["paramsByName"]["NR_SEQ_ANALISE"] == 9885
    assert payloads[1]["acao"] == "INSERT"
    assert payloads[1]["registro"]["DS_ARQUIVO"] == "tasy-storage://bucket/file.png?file.png"
    assert payloads[1]["registro"]["DT_ANEXO"]["value"].endswith(".000Z")
    assert payloads[1]["attachedFile"]["DS_ARQUIVO"]["stored"] == payloads[1]["registro"]["DS_ARQUIVO"]
    assert payloads[1]["registroOld"]["_NEW_RECORD"] is True


@pytest.mark.parametrize("response,expected_detail", [
    ({}, "O Tasy não retornou os dados para criar o anexo."),
    ({"dados": {"registro": {}, "paramsByName": {}}}, "O Tasy retornou a sequência do anexo inválida."),
])
def test_add_tasy_attachment_rejects_incomplete_new_record(monkeypatch, response, expected_detail):
    monkeypatch.setattr(panel, "_get_schematic_headers", lambda *_: ("https://tasy", {}))
    monkeypatch.setattr(panel, "_post_tasy_json", lambda *_args, **_kwargs: json.dumps(response).encode())
    with pytest.raises(HTTPException) as error:
        panel.add_tasy_attachment("OPS_Projetos", {}, 9885, "file.png", "image/png", b"x")
    assert error.value.status_code == 502
    assert error.value.detail == expected_detail


def test_add_tasy_attachment_rejects_other_analysis_and_invalid_json(monkeypatch):
    monkeypatch.setattr(panel, "_get_schematic_headers", lambda *_: ("https://tasy", {}))
    monkeypatch.setattr(panel, "_post_tasy_json", lambda *_args, **_kwargs: json.dumps(valid_new_record(7)).encode())
    with pytest.raises(HTTPException) as error:
        panel.add_tasy_attachment("OPS_Projetos", {}, 9885, "file.png", "image/png", b"x")
    assert error.value.detail == "O Tasy preparou o anexo para outra análise."

    monkeypatch.setattr(panel, "_post_tasy_json", lambda *_args, **_kwargs: b"invalid")
    with pytest.raises(HTTPException) as error:
        panel.add_tasy_attachment("OPS_Projetos", {}, 9885, "file.png", "image/png", b"x")
    assert error.value.status_code == 502


def test_delete_tasy_attachment_deletes_row_even_without_storage_file(monkeypatch):
    urls, payloads = [], []
    record = {"NR_SEQUENCIA": 44, "NR_SEQ_ANALISE": 9885, "DS_ARQUIVO": None, "_hashCode": "internal"}
    monkeypatch.setattr(panel, "_get_schematic_headers", lambda *_: ("https://tasy", {}))

    def post(url, _headers, payload, **_kwargs):
        urls.append(url)
        payloads.append(payload)
        return json.dumps({"dados": [record]}).encode() if payload.get("tipoAtivacao") else b'{}'

    monkeypatch.setattr(panel, "_post_tasy_json", post)
    panel.delete_tasy_attachment("OPS_Projetos", {}, 9885, 44, None)
    assert len(urls) == 2
    assert payloads[0]["recordsPerPage"] == 500
    assert payloads[1]["acao"] == "DELETE"
    assert payloads[1]["registro"] == {"NR_SEQUENCIA": 44, "NR_SEQ_ANALISE": 9885, "DS_ARQUIVO": None}


def test_delete_tasy_attachment_checks_analysis_sequence_and_path(monkeypatch):
    monkeypatch.setattr(panel, "_get_schematic_headers", lambda *_: ("https://tasy", {}))
    monkeypatch.setattr(panel, "_post_tasy_json", lambda *_args, **_kwargs: json.dumps({"dados": [{"NR_SEQUENCIA": 45, "NR_SEQ_ANALISE": 9885, "DS_ARQUIVO": None}]}).encode())
    with pytest.raises(HTTPException) as error:
        panel.delete_tasy_attachment("OPS_Projetos", {}, 9885, 44, None)
    assert error.value.status_code == 404

    with pytest.raises(HTTPException) as error:
        panel.delete_tasy_attachment("OPS_Projetos", {}, 9885, 44, "https://bad/path")
    assert error.value.status_code == 422


def test_delete_tasy_attachment_rejects_malformed_datasource(monkeypatch):
    monkeypatch.setattr(panel, "_get_schematic_headers", lambda *_: ("https://tasy", {}))
    monkeypatch.setattr(panel, "_post_tasy_json", lambda *_args, **_kwargs: b"invalid")
    with pytest.raises(HTTPException) as error:
        panel.delete_tasy_attachment("OPS_Projetos", {}, 9885, 44, None)
    assert error.value.status_code == 502
