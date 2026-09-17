import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))
from app.database.connection import get_connection

connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
try:
    cursor = connection.cursor()
    cursor.execute("""
        SELECT t.nr_sequencia, c.nr_sequencia, t.nr_id_transacao
          FROM pls_analise_conta_temp t
          JOIN pls_conta c ON c.nr_seq_analise = t.nr_sequencia
         WHERE t.dt_analise >= TRUNC(SYSDATE) - :days
           AND t.nr_id_transacao IS NOT NULL
         ORDER BY t.dt_analise DESC, t.nr_id_transacao DESC
         FETCH FIRST 1 ROW ONLY
    """, days=int(os.getenv("ORACLE_TEST_RECENT_DAYS", "7")))
    row = cursor.fetchone()
    if not row:
        raise SystemExit("Nenhuma auditoria recente com conta e transação foi encontrada.")
    print(json.dumps({"audit": row[0], "account": row[1], "transaction": row[2]}))
finally:
    connection.close()
