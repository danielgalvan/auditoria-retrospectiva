/* Prazos aprovados para expurgo automático dos logs da interface. */
BEGIN
    BEGIN
        DBMS_SCHEDULER.DROP_JOB(
            job_name => 'INTERFACE_LOG_EVENTO_RETENTION',
            force => TRUE
        );
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLCODE <> -27475 THEN
                RAISE;
            END IF;
    END;

    DBMS_SCHEDULER.CREATE_JOB(
        job_name        => 'INTERFACE_LOG_EVENTO_RETENTION',
        job_type        => 'PLSQL_BLOCK',
        job_action      => q'[
            DECLARE
                v_total NUMBER;
            BEGIN
                interface_log_eventos_pck.expurgar_eventos(
                    dias_acesso_p => 180,
                    dias_diagnostico_p => 30,
                    dias_desempenho_p => 10,
                    tamanho_lote_p => 5000,
                    total_excluido_p => v_total
                );
                COMMIT;
            END;
        ]',
        start_date      => SYSTIMESTAMP,
        repeat_interval => 'FREQ=DAILY;BYHOUR=03;BYMINUTE=00;BYSECOND=00',
        enabled         => TRUE,
        comments        => 'Expurga diariamente logs: acesso/alteração 180d, integração/erro 30d, desempenho 10d.'
    );
END;
/
