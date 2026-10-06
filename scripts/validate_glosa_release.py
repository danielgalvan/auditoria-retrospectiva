"""Manual validation on a dedicated fixture. Native Tasy procedures commit writes.

Never run this script against a working analysis or from the ordinary test suite.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.services.user_connection import get_user_connection
from app.services.audit_editability import ensure_audit_editable, get_audit_editability
from app.services.billing_items_data import activate_billing_items
from app.services.audit_occurrences_data import gloss_audit_occurrence, release_audit_occurrence
from app.services.audit_occurrences_data import activate_audit_occurrences, get_audit_occurrences

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--execute-commits", action="store_true", required=True)
parser.add_argument("--audit", type=int, choices=[9885], required=True)
args = parser.parse_args()
session = {"username": "t3590", "establishment": 1}
c = get_user_connection("OPS_Projetos", session)

def snapshot():
    # A separate connection confirms committed native data, not session-local W rows.
    verification = get_user_connection("OPS_Projetos", session)
    try:
        with verification.cursor() as cur:
            cur.execute("select vl_liberado,vl_glosa from pls_conta_proc where nr_sequencia=62801 and nr_seq_conta=13528")
            return list(cur.fetchone())
    finally:
        verification.close()

try:
    ensure_audit_editable(c, args.audit, "t3590")
    group = get_audit_editability(c, args.audit, "t3590")["responsibleGroup"]
    with c.cursor() as cur:
        cur.execute("select count(*) from pls_conta where nr_sequencia=13528 and nr_seq_analise=:audit_number", audit_number=args.audit)
        assert cur.fetchone()[0] == 1, "Account does not belong to the dedicated fixture"
        cur.execute("select count(*) from interface_motivo_auditoria_config where nr_seq_motivo_tasy=38 and cd_estabelecimento=1 and ie_tipo_motivo='S'")
        assert cur.fetchone()[0] == 0, "Temporary release reason already configured; inspect before executing"
    before = snapshot()
    assert before[0] > 0 and (before[1] or 0) == 0, "Fixture must start released without glosa"
    print("before", json.dumps(before, default=str), flush=True)
    transaction = activate_billing_items(c, args.audit, "t3590")
    activate_audit_occurrences(c, args.audit, 13528, group, "t3590", 62801)
    occurrences = get_audit_occurrences(c, args.audit, 13528)
    assert any(row["id"] == "1" for row in occurrences), "Fixture occurrence missing"
    with c.cursor() as cur:
        cur.execute("select nr_sequencia from w_pls_analise_item where nr_seq_analise=:audit_number and nr_id_transacao=:transaction_nr and nr_seq_conta=13528 and nr_seq_conta_proc=62801 and nr_seq_proc_partic is null and ie_tipo_linha='IC'", audit_number=args.audit, transaction_nr=transaction)
        item = cur.fetchone()[0]
        cur.callproc("INTERFACE_CADASTRO_MOTIVO_AUDITORIA_PCK.SALVAR_MOTIVO", [38, 1, "S", "S", "S", None, "N", "t3590"])
    try:
        gloss_audit_occurrence(c, args.audit, 13528, group, 1, 27,
            "Validação técnica autorizada: glosa e liberação na análise 9885.", 62801, None, None, 1, "t3590")
        glossed = snapshot()
        print("after_gloss", json.dumps(glossed, default=str), flush=True)
        assert glossed[0] < before[0] and glossed[1] > (before[1] or 0), "Glosa did not persist"
        transaction = release_audit_occurrence(c, args.audit, 13528, group, item, 38,
            "Validação técnica autorizada: liberação após glosa de teste.", transaction, 62801, None, None, 1, "t3590")
        c.commit()
        released = snapshot()
        print("after_release", json.dumps(released, default=str), flush=True)
        assert released == before, "Released financial values differ from the initial fixture"
        print("Native glosa/release persisted successfully; financial values restored.", flush=True)
    finally:
        c.rollback()
        with c.cursor() as cur:
            cur.execute("delete from interface_motivo_auditoria_config where nr_seq_motivo_tasy=38 and cd_estabelecimento=1 and ie_tipo_motivo='S' and nm_usuario='T3590'")
        c.commit()
        with c.cursor() as cur:
            cur.execute("select count(*) from interface_motivo_auditoria_config where nr_seq_motivo_tasy=38 and cd_estabelecimento=1 and ie_tipo_motivo='S'")
            assert cur.fetchone()[0] == 0, "Temporary configuration was not removed"
finally:
    c.close()

