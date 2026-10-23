"""Consulta e alteração da via de acesso de procedimentos de honorários."""

from typing import Any

import oracledb


def get_billing_item_access_routes(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT a.vl_dominio,
                   SUBSTR(a.ds_valor_dominio, 1, 255)
              FROM valor_dominio_v a
             WHERE a.cd_dominio = 1268
               AND a.vl_dominio <> 'B'
               AND a.ie_situacao = 'A'
             ORDER BY 2
            """
        )
        return [
            {"code": str(code).strip(), "description": str(description).strip()}
            for code, description in cursor.fetchall()
        ]
    finally:
        cursor.close()


def update_billing_item_access_route(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    account_number: int,
    procedure_account_id: int,
    group_sequence: int,
    establishment: int,
    access_route_code: str,
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT COUNT(1)
              FROM valor_dominio_v
             WHERE cd_dominio = 1268
               AND vl_dominio <> 'B'
               AND ie_situacao = 'A'
               AND vl_dominio = :access_route_code
            """,
            access_route_code=access_route_code,
        )
        if cursor.fetchone()[0] == 0:
            raise ValueError("A via de acesso selecionada não está disponível.")

        cursor.execute(
            """
            SELECT COUNT(1)
              FROM w_pls_analise_item item
              JOIN pls_conta_proc procedimento_conta
                ON procedimento_conta.nr_sequencia = item.nr_seq_conta_proc
              JOIN procedimento proc
                ON proc.cd_procedimento = procedimento_conta.cd_procedimento
              JOIN interface_configuracao configuracao
                ON configuracao.cd_configuracao = 'GRUPO_RECEITA_HONORARIOS'
               AND proc.nr_seq_grupo_rec = TO_NUMBER(configuracao.vl_configuracao)
             WHERE item.nr_seq_analise = :audit_number
               AND item.nr_id_transacao = :transaction_id
               AND item.nr_seq_conta = :account_number
               AND item.nr_seq_conta_proc = :procedure_account_id
               AND item.ie_tipo_despesa = '1'
               AND item.ie_tipo_linha = 'IC'
            """,
            audit_number=audit_number,
            transaction_id=transaction_id,
            account_number=account_number,
            procedure_account_id=procedure_account_id,
        )
        if cursor.fetchone()[0] == 0:
            raise ValueError(
                "O procedimento não pertence aos honorários desta análise."
            )

        cursor.callproc(
            "TASY.PLS_ALTERAR_VIA_ACESSO_MANUAL",
            [
                procedure_account_id,
                audit_number,
                group_sequence,
                access_route_code,
                establishment,
                username,
            ],
        )
    except oracledb.DatabaseError:
        connection.rollback()
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
