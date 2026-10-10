/* Responsável por enviar uma mensagem de auditoria ao fluxo Tasy. */
CREATE OR REPLACE PROCEDURE interface_enviar_mensagem_auditoria (
    p_nr_seq_envio       IN  NUMBER,
    p_nm_usuario         IN  VARCHAR2,
    p_cd_estabelecimento IN  NUMBER,
    p_nr_seq_transm      OUT NUMBER,
    p_ie_status          OUT VARCHAR2,
    p_ds_retorno         OUT CLOB
) IS
    v_status_atual  pls_auditoria_envio.ie_status%TYPE;
    v_json_envio    CLOB;
    v_payload       CLOB;
    v_retorno       VARCHAR2(4000);
BEGIN
    SELECT ie_status
      INTO v_status_atual
      FROM pls_auditoria_envio
     WHERE nr_sequencia = p_nr_seq_envio;

    IF v_status_atual <> 'P' THEN
        RAISE_APPLICATION_ERROR(-20001, 'Somente mensagens pendentes podem ser enviadas.');
    END IF;

    PTU_AUDITORIA_COBRANCA_PCK.OBTER_JSON_ENVIAR(
        p_nr_seq_envio,
        p_nm_usuario,
        p_cd_estabelecimento,
        v_json_envio,
        p_nr_seq_transm
    );

    v_payload := '{"dsJsonEnvio": ' || v_json_envio
        || ', "nrSeqEnvio": ' || p_nr_seq_envio
        || ', "nrSeqTransacao": ' || p_nr_seq_transm
        || ', "nmUsuario": "' || p_nm_usuario || '"'
        || ', "cdEstabelecimento": ' || p_cd_estabelecimento || '}';

    BEGIN
        SELECT bifrost.send_integration_content(
            'api.auditoria.cobranca.envio.delphi.event',
            v_payload,
            p_nm_usuario
        )
          INTO v_retorno
          FROM dual;
    EXCEPTION
        WHEN OTHERS THEN
            v_retorno := 'Erro: ' || SQLERRM;
    END;

    IF INSTR(UPPER(v_retorno), 'NACK') > 0
       AND INSTR(UPPER(v_retorno), 'ERRO:') = 0 THEN
        v_retorno := REGEXP_REPLACE(v_retorno, 'NACK[[:space:]]*', 'Erro: ', 1, 1, 'i');
    END IF;

    IF INSTR(UPPER(v_retorno), 'ERRO:') > 0
       OR INSTR(UPPER(v_retorno), 'ERROR:') > 0 THEN
        p_ie_status := 'E';
    ELSE
        p_ie_status := 'S';
    END IF;

    PTU_AUDITORIA_COBRANCA_PCK.GERA_LOG_ENVIO_BACKEND(
        p_nr_seq_envio,
        p_nr_seq_transm,
        NULL,
        v_retorno || CHR(10) || CHR(10) || v_json_envio,
        p_ie_status,
        p_nm_usuario,
        p_cd_estabelecimento
    );

    p_ds_retorno := v_retorno;
END interface_enviar_mensagem_auditoria;
/
