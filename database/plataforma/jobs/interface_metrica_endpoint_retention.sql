BEGIN
    DBMS_SCHEDULER.CREATE_JOB(
        job_name        => 'INTERFACE_METRICA_ENDPOINT_RETENTION',
        job_type        => 'PLSQL_BLOCK',
        job_action      => q'[
            BEGIN
                DELETE FROM interface_metrica_endpoint
                WHERE dt_registro < SYSTIMESTAMP - INTERVAL '10' DAY;
                COMMIT;
            END;
        ]',
        start_date      => SYSTIMESTAMP,
        repeat_interval => 'FREQ=DAILY;BYHOUR=03;BYMINUTE=00;BYSECOND=00',
        enabled         => TRUE,
        comments        => 'Mantém 10 dias de métricas de endpoints.'
    );
END;
/
