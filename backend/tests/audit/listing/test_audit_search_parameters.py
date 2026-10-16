from app.services.audit.listing.audit_search_parameters import build_search_parameters


def test_build_search_parameters_replicates_audit_number_and_date_behavior():
    result = build_search_parameters(
        {
            "nr_seq_analise": 9145,
            "guide_type": "3",
            "responsible_group": 151,
            "group_role": "E",
            "batch_number": 772,
            "batch_protocol": 1001,
            "provider_protocol": "001051834",
            "beneficiary_code": "00320000051987210",
            "provider_code": "27014",
            "status_codes": ["A", "G"],
            "analysis_situation": 1,
            "audit_username": "t3590",
            "analysis_origin_scope": "local",
            "operator_guide": "220",
            "date_filter": "1",
            "date_from": "2026-08-01",
            "date_to": "2026-08-30",
        }
    )

    assert "nr_seq_analise=9145" in result
    assert "ie_tipo_guia=3" in result
    assert "nr_seq_lote_analise=772" in result
    assert "nr_seq_protocolo=1001" in result
    assert "nr_protocolo_prestador=001051834" in result
    assert "nr_seq_grupo_auditor_atual=151" in result
    assert "interface_papel_grupo=E" in result
    assert "interface_cd_prestador=27014" in result
    assert "nr_seq_prestador=27014" not in result
    assert "cd_usuario_plano=00320000051987210" in result
    assert "cd_guia=220" in result
    assert "ds_status=and IE_STATUS in ('A','G')" in result
    assert "situacao_analise_rg.ItemIndex=1" in result
    assert "nm_usuario_audit=t3590" in result
    assert "ie_origem_analise_in=1,2,4,5,6,7,8" in result
    assert "situacao_analise_rg.ItemIndex=0" not in result
    assert "analise_lib_automatic_cb.checked=0" in result
    assert result.count("ie_tipo_data_rg.ItemIndex=1") == 2
    assert "dt_de=1/8/2026" in result
    assert "dt_ate=30/8/2026" in result


def test_build_search_parameters_omits_empty_dates_when_no_date_filter_is_selected():
    result = build_search_parameters({"batch_number": 772})

    assert "dt_de=" not in result
    assert "dt_ate=" not in result


def test_build_search_parameters_serializes_no_current_group_filter():
    result = build_search_parameters({"group_role": "N"})

    assert "interface_papel_grupo=N" in result


def test_build_search_parameters_serializes_other_groups_filter():
    result = build_search_parameters({"group_role": "O"})

    assert "interface_papel_grupo=O" in result


def test_build_search_parameters_sends_generated_audit_status_codes_separately():
    result = build_search_parameters(
        {
            "status_codes": [
                "AUDITORIA_TECNICA_FINALIZADA",
                "ETAPA_ANTERIOR_AUDITORIA_TECNICA",
            ],
        }
    )

    assert "ie_tipo_situacao=AUDITORIA_TECNICA_FINALIZADA" in result
    assert "ie_tipo_situacao=ETAPA_ANTERIOR_AUDITORIA_TECNICA" not in result
    assert "ds_status=" not in result


def test_build_search_parameters_keeps_native_and_generated_statuses_together():
    result = build_search_parameters(
        {"status_codes": ["A", "AUDITORIA_TECNICA_FINALIZADA"]}
    )

    assert "ds_status=and IE_STATUS in ('A')" in result
    assert "ie_tipo_situacao=AUDITORIA_TECNICA_FINALIZADA" in result


def test_build_search_parameters_does_not_serialize_the_legacy_manager_flag():
    result = build_search_parameters(
        {
            "is_management_profile": False,
            "status_codes": ["ETAPA_ANTERIOR_AUDITORIA_TECNICA"],
        }
    )

    assert "ie_usuario_gestor=" not in result
    assert "ie_tipo_situacao=ETAPA_ANTERIOR_AUDITORIA_TECNICA" not in result


def test_build_search_parameters_accepts_date_values_from_the_main_screen():
    result = build_search_parameters(
        {
            "date_filter": "receivedDate",
            "date_from": "2026-08-01",
            "date_to": "2026-08-30",
        }
    )

    assert result.count("ie_tipo_data_rg.ItemIndex=4") == 1
    assert "dt_de=1/8/2026" in result
    assert "dt_ate=30/8/2026" in result


def test_build_search_parameters_maps_interchange_beneficiary_scope():
    result = build_search_parameters({"analysis_origin_scope": "interchange"})

    assert "ie_origem_analise=3" in result


def test_build_search_parameters_uses_custom_index_for_analysis_deadline():
    result = build_search_parameters(
        {
            "date_filter": "deadlineDate",
            "date_from": "2026-08-01",
            "date_to": "2026-08-30",
        }
    )

    assert result.count("ie_tipo_data_rg.ItemIndex=5") == 1
    assert "dt_de=1/8/2026" in result
    assert "dt_ate=30/8/2026" in result
