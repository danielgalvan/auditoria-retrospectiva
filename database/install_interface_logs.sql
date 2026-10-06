/* Instala no schema da interface; job de retenção fica desabilitado até aprovação dos prazos. */
@@tables/upgrade_interface_metrica_endpoint_operacao.sql
@@tables/interface_log_evento.sql
@@objects/packages/interface_log_eventos_pck.sql
@@objects/job/interface_log_evento_retention.sql
