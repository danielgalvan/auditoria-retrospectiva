/* Cria a tabela de métricas em instalação nova ou adiciona correlação em tabela existente. */
DECLARE
    v_tabelas NUMBER;
    v_colunas NUMBER;
    v_indices NUMBER;
    v_sequencias NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO v_tabelas
      FROM user_tables
     WHERE table_name = 'INTERFACE_METRICA_ENDPOINT';

    IF v_tabelas = 0 THEN
        EXECUTE IMMEDIATE q'~
            CREATE TABLE interface_metrica_endpoint (
                nr_sequencia NUMBER(10) NOT NULL,
                dt_registro TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
                ds_endpoint VARCHAR2(120) NOT NULL,
                ie_metodo VARCHAR2(10) NOT NULL,
                ie_resultado CHAR(1) NOT NULL,
                nr_duracao_ms NUMBER(12, 3) NOT NULL,
                nr_resultados NUMBER(10),
                ds_erro VARCHAR2(255),
                id_operacao VARCHAR2(36),
                CONSTRAINT pk_interface_metrica_endpoint PRIMARY KEY (nr_sequencia),
                CONSTRAINT ck_interface_metrica_resultado CHECK (ie_resultado IN ('S', 'E'))
            )
        ~';

        SELECT COUNT(*)
          INTO v_sequencias
          FROM user_sequences
         WHERE sequence_name = 'INTERFACE_METRICA_ENDPOINT_SEQ';
        IF v_sequencias = 0 THEN
            EXECUTE IMMEDIATE q'~
                CREATE SEQUENCE interface_metrica_endpoint_seq
                    START WITH 1 INCREMENT BY 1 NOCACHE
            ~';
        END IF;

        EXECUTE IMMEDIATE
            'CREATE INDEX ix_interface_metrica_endpoint_data ON interface_metrica_endpoint (dt_registro, ds_endpoint)';
    ELSE
        SELECT COUNT(*)
          INTO v_colunas
          FROM user_tab_columns
         WHERE table_name = 'INTERFACE_METRICA_ENDPOINT'
           AND column_name = 'ID_OPERACAO';

        IF v_colunas = 0 THEN
            EXECUTE IMMEDIATE
                'ALTER TABLE interface_metrica_endpoint ADD (id_operacao VARCHAR2(36))';
        END IF;
    END IF;

    SELECT COUNT(*)
      INTO v_indices
      FROM user_indexes
     WHERE index_name = 'IX_INTERFACE_METRICA_OPERACAO';

    IF v_indices = 0 THEN
        EXECUTE IMMEDIATE
            'CREATE INDEX ix_interface_metrica_operacao ON interface_metrica_endpoint (id_operacao)';
    END IF;
END;
/
