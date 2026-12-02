import json

from app.services.audit.items import second_consultation_batch as batch


class FakeVariable:
    def __init__(self):
        self.value = None

    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, response=None):
        self.response = response or {}
        self.calls = []

    def var(self, *_args, **_kwargs):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        for index, value in self.response.items():
            parameters[index].setvalue(0, value)

    def close(self):
        pass


class FakeConnection:
    def __init__(self, response=None):
        self.cursor_instance = FakeCursor(response)

    def cursor(self):
        return self.cursor_instance


def make_session():
    return {"username": "t3590", "profile_role": "G", "establishment": 1}


def allow_analysis_access(monkeypatch, *, group_sequence=203):
    monkeypatch.setattr(
        batch,
        "_analysis_access_result",
        lambda *_args: (group_sequence, None),
    )


def test_preflight_skips_finalized_analysis_and_keeps_pending_guides(monkeypatch):
    statuses = {
        5848: {
            "statusCode": "T",
            "isFinalized": True,
            "responsibleGroup": 203,
        },
        5890: {
            "statusCode": "A",
            "isFinalized": False,
            "responsibleGroup": 203,
            "reasonCode": "",
        },
    }
    monkeypatch.setattr(
        batch,
        "get_audit_editability",
        lambda _connection, audit_number, *_args: statuses[audit_number],
    )
    monkeypatch.setattr(batch, "get_start_analysis_decision", lambda *_args: "")
    monkeypatch.setattr(batch, "get_audit_access_mode", lambda *_args: "E")
    monkeypatch.setattr(
        batch,
        "get_second_consultation_edit_code",
        lambda _connection, audit_number, *_args: (
            "FINALIZED" if audit_number == 5848 else "OK"
        ),
    )

    eligible, results = batch.preflight_second_consultation_batch(
        object(),
        targets={
            5848: [{"guideSequence": 101, "guideNumber": 443}],
            5890: [{"guideSequence": 202, "guideNumber": 464}],
        },
        session=make_session(),
    )

    assert eligible == [(5890, 203, [{"guideSequence": 202, "guideNumber": 464}])]
    assert results[0]["status"] == "skipped"
    assert results[0]["analysisNumber"] == 5848


def test_analysis_execution_is_delegated_to_oracle(monkeypatch):
    allow_analysis_access(monkeypatch)
    connection = FakeConnection(
        {
            8: "SUCCEEDED",
            9: None,
            10: 3,
            11: 3,
            12: 6,
            13: "[]",
        }
    )
    guides = [
        {"guideSequence": 301, "guideNumber": 471},
        {"guideSequence": 302, "guideNumber": 472},
        {"guideSequence": 303, "guideNumber": 473},
    ]

    result = batch.execute_second_consultation_analysis(
        connection,
        batch_id="batch-1",
        audit_number=5890,
        guides=guides,
        decision="liberar",
        session=make_session(),
    )

    procedure, parameters = connection.cursor_instance.calls[0]
    assert procedure == "INTERFACE_AUD_SEG_CONS_LOTE_PCK.EXECUTAR_ANALISE"
    assert parameters[:6] == [
        "batch-1",
        5890,
        203,
        1,
        "t3590",
        "liberar",
    ]
    assert json.loads(parameters[6].getvalue()) == guides
    assert result == {
        "analysisNumber": 5890,
        "status": "succeeded",
        "attemptedGuides": 3,
        "processedGuides": 3,
        "processedItems": 6,
    }


def test_analysis_execution_maps_oracle_guide_failures(monkeypatch):
    allow_analysis_access(monkeypatch)
    failures = [{"guideNumber": "482", "reason": "ORA-20029: motivo ausente."}]
    connection = FakeConnection(
        {
            8: "FAILED",
            9: "Uma ou mais guias não puderam ser processadas; o grupo não foi finalizado.",
            10: 3,
            11: 2,
            12: 2,
            13: json.dumps(failures),
        }
    )

    result = batch.execute_second_consultation_analysis(
        connection,
        batch_id="batch-2",
        audit_number=5891,
        guides=[
            {"guideSequence": 401, "guideNumber": 481},
            {"guideSequence": 402, "guideNumber": 482},
            {"guideSequence": 403, "guideNumber": 483},
        ],
        decision="glosar",
        session=make_session(),
    )

    assert result["status"] == "failed"
    assert result["attemptedGuides"] == 3
    assert result["processedGuides"] == 2
    assert result["processedItems"] == 2
    assert result["failures"] == failures


def test_analysis_execution_maps_oracle_finalization_failure(monkeypatch):
    allow_analysis_access(monkeypatch)
    connection = FakeConnection(
        {
            8: "FAILED",
            9: "A decisão foi aplicada aos itens, mas o grupo não foi finalizado: Falta concluir CID.",
            10: 1,
            11: 1,
            12: 2,
            13: "[]",
        }
    )

    result = batch.execute_second_consultation_analysis(
        connection,
        batch_id="batch-3",
        audit_number=5892,
        guides=[{"guideSequence": 501, "guideNumber": 491}],
        decision="liberar",
        session=make_session(),
    )

    assert result["status"] == "failed"
    assert result["processedGuides"] == 1
    assert result["processedItems"] == 2
    assert result["reason"].endswith("Falta concluir CID.")
