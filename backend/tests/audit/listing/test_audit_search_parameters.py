from app.services.audit.listing.audit_search_parameters import build_search_parameters


def test_build_search_parameters_ignores_other_filters_when_audit_number_is_provided():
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
        },
        profile_code=62,
    )

    assert result == (
        "nr_seq_analise=9145;"
        "situacao_analise_rg.ItemIndex=0;"
        "analise_lib_automatic_cb.checked=0;"
        "analise_sem_grup_vin_cb.checked=0;"
        "ie_buscar_guias_atend_cb.checked=0;"
        "nr_seq_ocorrencia=;"
        "ie_tipo_data_rg.ItemIndex=0;"
        "ie_pcmso_cb.checked=0;"
        "ie_beneficiario_pcmso_cb.checked=0;"
        "interface_cd_perfil_ativo=62;"
        "interface_page_number=1;"
        "interface_page_only=N;"
    )


def test_build_search_parameters_omits_empty_dates_when_no_date_filter_is_selected():
    result = build_search_parameters({"batch_number": 772})

    assert "dt_de=" not in result
    assert "dt_ate=" not in result


def test_second_consultation_keeps_group_role_when_filtering_by_audit_number():
    result = build_search_parameters({"nr_seq_analise": 5808, "group_role": "S"})
    assert "nr_seq_analise=5808;" in result
    assert "interface_papel_grupo=S;" in result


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


def test_build_search_parameters_does_not_send_second_consultation_business_filters_to_tasy():
    result = build_search_parameters(
        {
            "attendance_interval_days_from": 15,
            "attendance_interval_days_to": 30,
        }
    )

    assert "attendance_interval" not in result
