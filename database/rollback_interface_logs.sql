/* Rollback destrutivo: apaga os eventos persistidos e remove todos os objetos do recurso. */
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
END;
/

DROP PACKAGE interface_log_eventos_pck;
DROP TABLE interface_log_evento PURGE;
DROP SEQUENCE interface_log_evento_seq;

/* A coluna é aditiva e nullable; remova-a apenas no rollback completo da funcionalidade. */
DECLARE
    v_colunas NUMBER;
    v_indices NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_colunas
      FROM user_tab_columns
     WHERE table_name = 'INTERFACE_METRICA_ENDPOINT'
       AND column_name = 'ID_OPERACAO';
    IF v_colunas > 0 THEN
        SELECT COUNT(*)
          INTO v_indices
          FROM user_indexes
         WHERE index_name = 'IX_INTERFACE_METRICA_OPERACAO';
        IF v_indices > 0 THEN
            EXECUTE IMMEDIATE 'DROP INDEX ix_interface_metrica_operacao';
        END IF;
        EXECUTE IMMEDIATE 'ALTER TABLE interface_metrica_endpoint DROP COLUMN id_operacao';
    END IF;
END;
/
