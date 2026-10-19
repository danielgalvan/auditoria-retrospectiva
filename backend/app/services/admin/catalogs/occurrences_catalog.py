"""Consulta ocorrências ativas e sua classificação no catálogo do Tasy."""

from typing import Any

import oracledb


def get_occurrence_catalog(connection: Any) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_CATALOGO", [output])
        result_cursor = output.getvalue()
        return [_map_catalog_row(row) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_occurrence_rules(
    connection: Any, occurrence_sequence: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_REGRAS",
            [occurrence_sequence, output],
        )
        result_cursor = output.getvalue()
        return [_map_occurrence_rule(row) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_occurrence_rule_filters(
    connection: Any, occurrence_sequence: int, rule_sequence: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_FILTROS",
            [occurrence_sequence, rule_sequence, output],
        )
        result_cursor = output.getvalue()
        return [_map_occurrence_rule_filter(row) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_occurrence_filter_items(
    connection: Any,
    occurrence_sequence: int,
    rule_sequence: int,
    filter_sequence: int,
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_ITENS_FILTRO",
            [occurrence_sequence, rule_sequence, filter_sequence, output],
        )
        result_cursor = output.getvalue()
        return [_map_occurrence_filter_item(row) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_occurrence_configuration(
    connection: Any,
    occurrence_sequence: int,
    occurrence_type: str | None,
    enabled: bool,
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.SALVAR_CONFIGURACAO",
            [
                occurrence_sequence,
                occurrence_type,
                "S" if enabled else "N",
                username,
            ],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        if "ORA-20302" in message:
            raise ValueError("Selecione um tipo válido antes de habilitar a ocorrência.") from error
        if "ORA-20303" in message:
            raise LookupError("A ocorrência ativa não foi encontrada no Tasy.") from error
        if "ORA-20301" in message:
            raise ValueError("Os dados da configuração da ocorrência são inválidos.") from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _map_catalog_row(row: tuple[Any, ...]) -> dict[str, Any]:
    return {
        "sequence": int(row[0]),
        "code": str(row[1] or "").strip(),
        "description": str(row[2] or "").strip(),
        "classification": str(row[3] or "").strip(),
        "occurrenceType": str(row[4] or "").strip() or None,
        "enabled": row[5] == "S",
    }


def _map_occurrence_rule(row: tuple[Any, ...]) -> dict[str, Any]:
    return {
        "sequence": int(row[0]),
        "name": str(row[1] or "").strip(),
        "validFrom": row[2],
        "validTo": row[3],
        "current": row[4] == "S",
    }


def _map_occurrence_rule_filter(row: tuple[Any, ...]) -> dict[str, Any]:
    is_material = str(row[3] or "").strip().upper() == "S"
    is_procedure = str(row[4] or "").strip().upper() == "S"

    if is_material and is_procedure:
        filter_type = "Material e procedimento"
    elif is_material:
        filter_type = "Material"
    elif is_procedure:
        filter_type = "Procedimento"
    else:
        filter_type = "Outros"

    return {
        "sequence": int(row[0]),
        "active": str(row[1] or "").strip().upper() == "A",
        "name": str(row[2] or "").strip(),
        "type": filter_type,
    }


def _map_occurrence_filter_item(row: tuple[Any, ...]) -> dict[str, Any]:
    return {
        "sequence": int(row[0]),
        "type": str(row[1] or "").strip().upper(),
        "procedureCode": str(row[2] or "").strip(),
        "procedureDescription": str(row[3] or "").strip(),
        "procedureGroupCode": str(row[4] or "").strip(),
        "procedureGroup": str(row[5] or "").strip(),
        "specialtyCode": str(row[6] or "").strip(),
        "specialty": str(row[7] or "").strip(),
        "areaCode": str(row[8] or "").strip(),
        "area": str(row[9] or "").strip(),
        "structureCode": str(row[10] or "").strip(),
        "structure": str(row[11] or "").strip(),
        "materialCode": str(row[12] or "").strip(),
        "materialDescription": str(row[13] or "").strip(),
        "expenseType": str(row[14] or "").strip(),
        "expenseTypeDescription": str(row[15] or "").strip(),
        "valueType": str(row[16] or "").strip(),
        "valueTypeDescription": str(row[17] or "").strip(),
        "minimumValue": row[18],
        "maximumValue": row[19],
        "weekday": row[20],
        "weekdayDescription": str(row[21] or "").strip(),
        "holiday": str(row[22] or "").strip(),
        "holidayDescription": str(row[23] or "").strip(),
        "holidayType": str(row[24] or "").strip(),
        "holidayTypeDescription": str(row[25] or "").strip(),
        "startTime": str(row[26] or "").strip(),
        "endTime": str(row[27] or "").strip(),
        "accessRoute": str(row[28] or "").strip(),
        "accessRouteDescription": str(row[29] or "").strip(),
        "highCostProvider": str(row[30] or "").strip(),
        "highCostProviderDescription": str(row[31] or "").strip(),
        "networkType": row[32],
        "networkTypeDescription": str(row[33] or "").strip(),
        "tooth": str(row[34] or "").strip(),
        "toothDescription": str(row[35] or "").strip(),
        "toothFace": str(row[36] or "").strip(),
        "toothFaceDescription": str(row[37] or "").strip(),
        "mouthRegion": str(row[38] or "").strip(),
        "mouthRegionDescription": str(row[39] or "").strip(),
        "technique": str(row[40] or "").strip(),
        "techniqueDescription": str(row[41] or "").strip(),
        "emergencyAddition": str(row[42] or "").strip(),
        "emergencyAdditionDescription": str(row[43] or "").strip(),
        "revenueGroupSequence": row[44],
        "revenueGroup": str(row[45] or "").strip(),
        "serviceGroupSequence": row[46],
        "serviceGroup": str(row[47] or "").strip(),
        "unitValue": str(row[48] or "").strip(),
        "unitValueDescription": str(row[49] or "").strip(),
        "ptuPackage": str(row[50] or "").strip(),
        "ptuPackageDescription": str(row[51] or "").strip(),
        "materialSequence": str(row[52] or "").strip(),
        "materialGroup": str(row[53] or "").strip(),
        "providerTypeDescription": str(row[54] or "").strip(),
        "providerRelationshipTypeDescription": str(row[55] or "").strip(),
        "materialTussDescription": str(row[56] or "").strip(),
    }
