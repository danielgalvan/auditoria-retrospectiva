/* Mantém um relatório de intercâmbio por análise, com procedimentos de toda a análise. */
/* Persiste cabeçalho, procedimentos e detalhes; disponibiliza cursores para consulta e exportação. */
CREATE OR REPLACE PACKAGE interface_intercambio_pck AS
    /* Retorna o cabeçalho do relatório associado à análise. */
    PROCEDURE obter_cabecalho(nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Retorna os procedimentos vinculados ao relatório salvo. */
    PROCEDURE obter_procedimentos(nr_seq_relatorio_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Retorna os detalhes complementares respondidos na análise. */
    PROCEDURE obter_detalhes(nr_seq_rel_aud_int_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Salva o payload completo do relatório e retorna seu identificador. */
    PROCEDURE salvar_relatorio(nr_seq_analise_p IN NUMBER, ds_payload_p IN CLOB, nm_usuario_p IN VARCHAR2, ie_papel_p IN VARCHAR2, nr_seq_relatorio_p OUT NUMBER);
    /* Exclui o relatório da análise e seus registros dependentes. */
    PROCEDURE excluir_relatorio(nr_seq_analise_p IN NUMBER, ie_excluido_p OUT VARCHAR2);
    /* Consulta os dados agregados de todas as contas da análise. */
    PROCEDURE obter_intercambio_analise (nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Consulta os procedimentos de todas as contas da análise. */
    PROCEDURE obter_intercambio_procedimentos (nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_intercambio_origens (c1 OUT SYS_REFCURSOR);
    PROCEDURE pesquisar_intercambio_procedimentos (ie_origem_p IN VARCHAR2, termo_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);

END interface_intercambio_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_intercambio_pck AS
    c_campos_detalhe CONSTANT VARCHAR2(4000) := ',NR_SEQ_GRUPO_MEMBRO_MED,IE_PROCED_PRINC_AUT,DS_PROCED_PRINC_AUT,DT_PROCED_PRINC_AUT,IE_ALT_PROCED_ATEND,DS_ALT_PROCED_ATEND,DT_ALT_PROCED_ATEND,IE_QUIMIO_DIFERENTE_UTIL,DS_QUIMIO_DIFERENTE_UTIL,DT_QUIMIO_DIFERENTE_UTIL,IE_ALT_CIRURGICO_ADIC_PROC,DS_ALT_CIRURGICO_ADIC_PROC,DT_ALT_CIRURGICO_ADIC_PROC,IE_ALT_CIRURGICO_EXC_PROC,DS_ALT_CIRURGICO_EXC_PROC,DT_ALT_CIRURGICO_EXC_PROC,IE_ALT_CIRURGICO_MOD_TEC,DS_ALT_CIRURGICO_MOD_TEC,DT_ALT_CIRURGICO_MOD_TEC,IE_ALT_CIRURGICO_ADIC_OPME,DS_ALT_CIRURGICO_ADIC_OPME,DT_ALT_CIRURGICO_ADIC_OPME,IE_ALT_CIRURGICO_EXC_OPME,DS_ALT_CIRURGICO_EXC_OPME,DT_ALT_CIRURGICO_EXC_OPME,DS_INDICACAO_CLINICA,DS_EVOLUCAO_CLINICA,DS_JUSTIFICATIVA,IE_ANTIBIOTICO,DS_ANTIBIOTICO,DS_ANTIBIOTICO_POSOLOGIA,IE_ANTIFUNGICO,DS_ANTIFUNGICO,DS_ANTIFUNGICO_POSOLOGIA,IE_IMUNOBIOLOGICO,DS_IMUNOBIOLOGICO,DS_IMUNOBIO_POSOLOGIA,IE_SANGUE,DS_SANGUE,DS_SANGUE_POSOLOGIA,IE_OPME_PROC,DS_OPME_PROC,DS_OPME_PROC_POSOLOGIA,IE_NUTRICAO_PROC,DS_NUTRICAO_PROC,DS_NUTRICAO_PROC_POSOLOGIA,IE_TERAPIA_RENAL,DS_TERAPIA_RENAL,DS_TERAPIA_RENAL_POSOLOGIA,IE_CURATIVO_ESPEC,DS_CURATIVO_ESPEC,DS_CURATIVO_ESPEC_POSOLOGIA,IE_GASOTERAPIA,DS_GASOTERAPIA,DS_GASOTERAPIA_POSOLOGIA,IE_ANATOMOPATOLOGICO,DS_ANATOMOPATOLOGICO,DS_ANATOMOP_POSOLOGIA,IE_OXIGENIO_HIPER,DS_OXIGENIO_HIPER,DS_OXIGENIO_HIPER_POSOLOGIA,DS_ACAO_AUDITORIA,';

    FUNCTION data_hora(p_valor VARCHAR2) RETURN DATE IS
    BEGIN
        RETURN CASE WHEN TRIM(p_valor) IS NULL THEN NULL ELSE TO_DATE(REPLACE(SUBSTR(p_valor, 1, 16), ' ', 'T'), 'YYYY-MM-DD"T"HH24:MI') END;
    END;
    FUNCTION data_simples(p_valor VARCHAR2) RETURN DATE IS
    BEGIN
        RETURN CASE WHEN TRIM(p_valor) IS NULL THEN NULL ELSE TO_DATE(SUBSTR(p_valor, 1, 10), 'YYYY-MM-DD') END;
    END;
    FUNCTION campo_detalhe_valido(p_campo VARCHAR2) RETURN BOOLEAN IS
    BEGIN RETURN INSTR(c_campos_detalhe, ',' || UPPER(p_campo) || ',') > 0; END;

    PROCEDURE validar_medico_relatorio(
        nr_seq_analise_p IN NUMBER,
        ie_papel_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2,
        nr_seq_medico_p IN NUMBER
    ) IS
        v_medico_atual NUMBER;
        v_medico_par NUMBER;
    BEGIN
        IF UPPER(TRIM(ie_papel_p)) <> 'E' THEN
            RETURN;
        END IF;

        SELECT MAX(detalhe.nr_seq_grupo_membro_med)
          INTO v_medico_atual
          FROM interface_rel_intercambio relatorio
          JOIN w_pls_analise_rel_aud_int detalhe
            ON detalhe.nr_sequencia = relatorio.nr_seq_rel_aud_int
         WHERE relatorio.nr_seq_analise = nr_seq_analise_p
           AND relatorio.nr_seq_conta IS NULL;

        IF v_medico_atual = nr_seq_medico_p THEN
            RETURN;
        END IF;

        BEGIN
            SELECT medico.nr_sequencia
              INTO v_medico_par
              FROM interface_medico_intercambio_equipe_v enfermeiro
              JOIN interface_enfermeiro_medico_vinculo vinculo
                ON vinculo.nr_seq_enfermeiro = enfermeiro.nr_sequencia
               AND vinculo.ie_ativo = 'S'
              JOIN interface_medico_intercambio_equipe_v medico
                ON medico.nr_sequencia = vinculo.nr_seq_medico
               AND medico.rn = 1
               AND medico.ie_papel = 'M'
             WHERE enfermeiro.rn = 1
               AND enfermeiro.ie_papel = 'E'
               AND UPPER(TRIM(enfermeiro.nm_usuario_exec)) =
                   UPPER(TRIM(nm_usuario_p));
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(
                    -20061,
                    'Não há médico par habilitado para seu usuário na aba Equipe.'
                );
        END;

        IF nr_seq_medico_p IS NULL OR nr_seq_medico_p <> v_medico_par THEN
            RAISE_APPLICATION_ERROR(
                -20062,
                'Selecione o médico par habilitado para seu usuário.'
            );
        END IF;
    END validar_medico_relatorio;

    PROCEDURE obter_cabecalho(nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT nr_sequencia, ie_conta_parcial, dt_periodo_inicio, dt_periodo_fim, nm_beneficiario, nr_requisicao, cd_beneficiario, dt_internacao, dt_alta, ds_idade, nr_seq_rel_aud_int FROM interface_rel_intercambio WHERE nr_seq_analise = nr_seq_analise_p AND nr_seq_conta IS NULL;
    END;
    PROCEDURE obter_procedimentos(nr_seq_relatorio_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT rel_proc.nr_seq_rel_aud_proc, proc.ie_origem_proced, proc.cd_procedimento, SUBSTR(procedimento.ds_procedimento, 1, 255), proc.dt_procedimento FROM interface_rel_intercambio_proc rel_proc JOIN w_pls_analise_rel_aud_proc proc ON proc.nr_sequencia = rel_proc.nr_seq_rel_aud_proc LEFT JOIN procedimento ON procedimento.ie_origem_proced = proc.ie_origem_proced AND procedimento.cd_procedimento = proc.cd_procedimento WHERE rel_proc.nr_seq_relatorio = nr_seq_relatorio_p ORDER BY proc.nr_sequencia;
    END;
    PROCEDURE obter_detalhes(nr_seq_rel_aud_int_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT NR_SEQ_GRUPO_MEMBRO_MED, IE_PROCED_PRINC_AUT, DS_PROCED_PRINC_AUT, DT_PROCED_PRINC_AUT, IE_ALT_PROCED_ATEND, DS_ALT_PROCED_ATEND, DT_ALT_PROCED_ATEND, IE_QUIMIO_DIFERENTE_UTIL, DS_QUIMIO_DIFERENTE_UTIL, DT_QUIMIO_DIFERENTE_UTIL, IE_ALT_CIRURGICO_ADIC_PROC, DS_ALT_CIRURGICO_ADIC_PROC, DT_ALT_CIRURGICO_ADIC_PROC, IE_ALT_CIRURGICO_EXC_PROC, DS_ALT_CIRURGICO_EXC_PROC, DT_ALT_CIRURGICO_EXC_PROC, IE_ALT_CIRURGICO_MOD_TEC, DS_ALT_CIRURGICO_MOD_TEC, DT_ALT_CIRURGICO_MOD_TEC, IE_ALT_CIRURGICO_ADIC_OPME, DS_ALT_CIRURGICO_ADIC_OPME, DT_ALT_CIRURGICO_ADIC_OPME, IE_ALT_CIRURGICO_EXC_OPME, DS_ALT_CIRURGICO_EXC_OPME, DT_ALT_CIRURGICO_EXC_OPME, DS_INDICACAO_CLINICA, DS_EVOLUCAO_CLINICA, DS_JUSTIFICATIVA, IE_ANTIBIOTICO, DS_ANTIBIOTICO, DS_ANTIBIOTICO_POSOLOGIA, IE_ANTIFUNGICO, DS_ANTIFUNGICO, DS_ANTIFUNGICO_POSOLOGIA, IE_IMUNOBIOLOGICO, DS_IMUNOBIOLOGICO, DS_IMUNOBIO_POSOLOGIA, IE_SANGUE, DS_SANGUE, DS_SANGUE_POSOLOGIA, IE_OPME_PROC, DS_OPME_PROC, DS_OPME_PROC_POSOLOGIA, IE_NUTRICAO_PROC, DS_NUTRICAO_PROC, DS_NUTRICAO_PROC_POSOLOGIA, IE_TERAPIA_RENAL, DS_TERAPIA_RENAL, DS_TERAPIA_RENAL_POSOLOGIA, IE_CURATIVO_ESPEC, DS_CURATIVO_ESPEC, DS_CURATIVO_ESPEC_POSOLOGIA, IE_GASOTERAPIA, DS_GASOTERAPIA, DS_GASOTERAPIA_POSOLOGIA, IE_ANATOMOPATOLOGICO, DS_ANATOMOPATOLOGICO, DS_ANATOMOP_POSOLOGIA, IE_OXIGENIO_HIPER, DS_OXIGENIO_HIPER, DS_OXIGENIO_HIPER_POSOLOGIA, DS_ACAO_AUDITORIA FROM w_pls_analise_rel_aud_int WHERE nr_sequencia = nr_seq_rel_aud_int_p;
    END;

    PROCEDURE salvar_relatorio(nr_seq_analise_p IN NUMBER, ds_payload_p IN CLOB, nm_usuario_p IN VARCHAR2, ie_papel_p IN VARCHAR2, nr_seq_relatorio_p OUT NUMBER) IS
        v_json JSON_OBJECT_T := JSON_OBJECT_T.parse(ds_payload_p); v_detalhes JSON_OBJECT_T; v_chaves JSON_KEY_LIST; v_rel_aud_int NUMBER;
        v_campo VARCHAR2(128); v_valor VARCHAR2(32767); v_set VARCHAR2(32767) := ''; v_sql VARCHAR2(32767); v_indice PLS_INTEGER := 0; v_ie_conta_parcial VARCHAR2(1); v_periodo_inicio DATE; v_periodo_fim DATE; v_internacao DATE; v_alta DATE; v_beneficiario VARCHAR2(255); v_requisicao VARCHAR2(255); v_cd_beneficiario VARCHAR2(255); v_idade VARCHAR2(255); v_medico_novo NUMBER;
        TYPE valores_t IS TABLE OF VARCHAR2(32767) INDEX BY PLS_INTEGER; v_valores valores_t; v_cursor INTEGER; v_ignorado INTEGER;
    BEGIN
        IF v_json.has('details') THEN
            v_detalhes := v_json.get_object('details');
            IF v_detalhes.has('NR_SEQ_GRUPO_MEMBRO_MED') THEN
                v_medico_novo := v_detalhes.get_number('NR_SEQ_GRUPO_MEMBRO_MED');
            END IF;
        END IF;
        validar_medico_relatorio(
            nr_seq_analise_p,
            ie_papel_p,
            nm_usuario_p,
            v_medico_novo
        );
        v_beneficiario:=v_json.get_string('nm_beneficiario'); v_requisicao:=v_json.get_string('nr_requisicao'); v_cd_beneficiario:=v_json.get_string('cd_beneficiario'); v_idade:=v_json.get_string('ds_idade'); v_ie_conta_parcial := CASE WHEN v_json.get_boolean('ie_conta_parcial') THEN 'S' ELSE 'N' END; v_periodo_inicio:=data_hora(v_json.get_string('dt_periodo_inicio')); v_periodo_fim:=data_hora(v_json.get_string('dt_periodo_fim')); v_internacao:=data_hora(v_json.get_string('dt_internacao')); v_alta:=data_hora(v_json.get_string('dt_alta'));
        SELECT MAX(nr_sequencia) INTO nr_seq_relatorio_p FROM interface_rel_intercambio WHERE nr_seq_analise = nr_seq_analise_p AND nr_seq_conta IS NULL;
        IF nr_seq_relatorio_p IS NULL THEN
            SELECT interface_rel_intercambio_seq.NEXTVAL INTO nr_seq_relatorio_p FROM dual;
            INSERT INTO interface_rel_intercambio (nr_sequencia,nr_seq_analise,nr_seq_rel_aud_int,ie_conta_parcial,dt_periodo_inicio,dt_periodo_fim,nm_beneficiario,nr_requisicao,cd_beneficiario,dt_internacao,dt_alta,ds_idade,ie_situacao,nm_usuario,dt_criacao,dt_atualizacao) VALUES (nr_seq_relatorio_p,nr_seq_analise_p,NULL,v_ie_conta_parcial,v_periodo_inicio,v_periodo_fim,v_beneficiario,v_requisicao,v_cd_beneficiario,v_internacao,v_alta,v_idade,'S',nm_usuario_p,SYSDATE,SYSDATE);
        ELSE
            UPDATE interface_rel_intercambio SET ie_conta_parcial=v_ie_conta_parcial,dt_periodo_inicio=v_periodo_inicio,dt_periodo_fim=v_periodo_fim,nm_beneficiario=v_beneficiario,nr_requisicao=v_requisicao,cd_beneficiario=v_cd_beneficiario,dt_internacao=v_internacao,dt_alta=v_alta,ds_idade=v_idade,ie_situacao='S',nm_usuario=nm_usuario_p,dt_atualizacao=SYSDATE WHERE nr_sequencia=nr_seq_relatorio_p;
        END IF;
        SELECT nr_seq_rel_aud_int INTO v_rel_aud_int FROM interface_rel_intercambio WHERE nr_sequencia=nr_seq_relatorio_p;
        IF v_json.has('details') THEN
            v_detalhes:=v_json.get_object('details'); v_chaves:=v_detalhes.get_keys;
            IF v_chaves.COUNT > 0 THEN
            IF v_rel_aud_int IS NULL THEN SELECT w_pls_analise_rel_aud_int_seq.NEXTVAL INTO v_rel_aud_int FROM dual; INSERT INTO w_pls_analise_rel_aud_int(nr_sequencia,dt_atualizacao,nm_usuario,dt_atualizacao_nrec,nm_usuario_nrec,nr_seq_analise,ds_timezone) VALUES(v_rel_aud_int,SYSDATE,nm_usuario_p,SYSDATE,nm_usuario_p,nr_seq_analise_p,'America/Sao_Paulo'); UPDATE interface_rel_intercambio SET nr_seq_rel_aud_int=v_rel_aud_int WHERE nr_sequencia=nr_seq_relatorio_p; END IF;
            FOR i IN 1..v_chaves.count LOOP
                v_campo:=UPPER(v_chaves(i));
                IF campo_detalhe_valido(v_campo) THEN
                    v_indice:=v_indice+1; v_valor:=CASE WHEN v_campo='NR_SEQ_GRUPO_MEMBRO_MED' THEN TO_CHAR(v_detalhes.get_number(v_chaves(i))) ELSE v_detalhes.get_string(v_chaves(i)) END;
                    IF v_campo LIKE 'IE_%' THEN v_valor:=CASE LOWER(v_valor) WHEN 'yes' THEN 'S' WHEN 'no' THEN 'N' ELSE v_valor END; END IF;
                    v_valores(v_indice):=v_valor; v_set:=v_set||CASE WHEN v_set IS NULL THEN '' ELSE ',' END||v_campo||'='||CASE WHEN v_campo LIKE 'DT_%' THEN 'TO_DATE(:'||v_indice||',''YYYY-MM-DD'')' ELSE ':'||v_indice END;
                END IF;
            END LOOP;
            IF v_indice>0 THEN
                v_sql:='UPDATE w_pls_analise_rel_aud_int SET '||v_set||',dt_atualizacao=SYSDATE,nm_usuario=:'||(v_indice+1)||' WHERE nr_sequencia=:'||(v_indice+2); v_cursor:=DBMS_SQL.open_cursor; DBMS_SQL.parse(v_cursor,v_sql,DBMS_SQL.native);
                FOR i IN 1..v_indice LOOP DBMS_SQL.bind_variable(v_cursor,':'||i,v_valores(i)); END LOOP; DBMS_SQL.bind_variable(v_cursor,':'||(v_indice+1),nm_usuario_p); DBMS_SQL.bind_variable(v_cursor,':'||(v_indice+2),v_rel_aud_int); v_ignorado:=DBMS_SQL.execute(v_cursor); DBMS_SQL.close_cursor(v_cursor);
            END IF;
            END IF;
        END IF;
        DELETE FROM w_pls_analise_rel_aud_proc WHERE nr_sequencia IN (SELECT nr_seq_rel_aud_proc FROM interface_rel_intercambio_proc WHERE nr_seq_relatorio=nr_seq_relatorio_p); DELETE FROM interface_rel_intercambio_proc WHERE nr_seq_relatorio=nr_seq_relatorio_p;
        FOR p IN (SELECT ie_origem_proced,cd_procedimento,dt_procedimento FROM JSON_TABLE(ds_payload_p,'$.procedures[*]' COLUMNS(ie_origem_proced NUMBER PATH '$.ie_origem_proced',cd_procedimento NUMBER PATH '$.cd_procedimento',dt_procedimento VARCHAR2(30) PATH '$.dt_procedimento'))) LOOP
            DECLARE v_proc NUMBER; v_dt DATE; BEGIN v_dt:=data_simples(p.dt_procedimento); SELECT w_pls_analise_rel_aud_proc_seq.NEXTVAL INTO v_proc FROM dual; INSERT INTO w_pls_analise_rel_aud_proc(nr_sequencia,dt_atualizacao,nm_usuario,dt_atualizacao_nrec,nm_usuario_nrec,nr_seq_analise,cd_procedimento,ie_origem_proced,dt_procedimento,nr_seq_maximo,ds_timezone) VALUES(v_proc,SYSDATE,nm_usuario_p,SYSDATE,nm_usuario_p,nr_seq_analise_p,p.cd_procedimento,p.ie_origem_proced,v_dt,NULL,'America/Sao_Paulo'); INSERT INTO interface_rel_intercambio_proc(nr_sequencia,nr_seq_relatorio,nr_seq_rel_aud_proc,nm_usuario,dt_criacao,dt_atualizacao) VALUES(int_rel_intercambio_proc_seq.NEXTVAL,nr_seq_relatorio_p,v_proc,nm_usuario_p,SYSDATE,SYSDATE); END;
        END LOOP;
    EXCEPTION WHEN OTHERS THEN IF DBMS_SQL.is_open(v_cursor) THEN DBMS_SQL.close_cursor(v_cursor); END IF; RAISE; END;

    PROCEDURE excluir_relatorio(nr_seq_analise_p IN NUMBER,ie_excluido_p OUT VARCHAR2) IS v_relatorio NUMBER; v_rel_aud_int NUMBER; BEGIN
        SELECT MAX(nr_sequencia) INTO v_relatorio FROM interface_rel_intercambio WHERE nr_seq_analise=nr_seq_analise_p AND nr_seq_conta IS NULL; IF v_relatorio IS NULL THEN ie_excluido_p:='N'; RETURN; END IF;
        SELECT MAX(nr_seq_rel_aud_int) INTO v_rel_aud_int FROM interface_rel_intercambio WHERE nr_sequencia=v_relatorio; DELETE FROM w_pls_analise_rel_aud_proc WHERE nr_sequencia IN (SELECT nr_seq_rel_aud_proc FROM interface_rel_intercambio_proc WHERE nr_seq_relatorio=v_relatorio); DELETE FROM interface_rel_intercambio_proc WHERE nr_seq_relatorio=v_relatorio; IF v_rel_aud_int IS NOT NULL THEN DELETE FROM w_pls_analise_rel_aud_int WHERE nr_sequencia=v_rel_aud_int; END IF; DELETE FROM interface_rel_intercambio WHERE nr_sequencia=v_relatorio; ie_excluido_p:='S';
    END;
    PROCEDURE obter_intercambio_analise (nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT COUNT(conta.nr_sequencia),
                   CASE
                       WHEN COUNT(DISTINCT CASE WHEN conta.ie_status = 'A' THEN 'A' ELSE 'P' END) = 1
                       THEN CASE MAX(CASE WHEN conta.ie_status = 'A' THEN 'A' ELSE 'P' END)
                           WHEN 'A' THEN 'S'
                           ELSE 'N'
                       END
                   END ie_conta_parcial,
                   MIN(conta.dt_inicio_faturamento), MAX(conta.dt_fim_faturamento),
                   MIN(conta.dt_entrada), MAX(conta.dt_alta),
                   CASE WHEN COUNT(DISTINCT conta.nr_seq_guia) <= 1 THEN MAX(conta.nr_seq_guia) END,
                   CASE WHEN COUNT(DISTINCT seg.cd_cad_benef) <= 1 THEN MAX(seg.cd_cad_benef) END,
                   CASE WHEN COUNT(DISTINCT SUBSTR(pls_obter_dados_segurado(conta.nr_seq_segurado, 'N'), 1, 255)) <= 1 THEN MAX(SUBSTR(pls_obter_dados_segurado(conta.nr_seq_segurado, 'N'), 1, 255)) END,
                   CASE WHEN COUNT(DISTINCT SUBSTR(pls_obter_idade_segurado(conta.nr_seq_segurado, SYSDATE, 'D'), 1, 30)) <= 1 THEN MAX(SUBSTR(pls_obter_idade_segurado(conta.nr_seq_segurado, SYSDATE, 'D'), 1, 30)) END
              FROM pls_conta conta
              LEFT JOIN pls_segurado seg ON seg.nr_sequencia = conta.nr_seq_segurado
             WHERE conta.nr_seq_analise = nr_seq_analise_p;
    END;

    PROCEDURE obter_intercambio_procedimentos (nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT item.cd_procedimento,procedimento.ds_procedimento,item.dt_item,item.ie_origem_proced,SUBSTR(NVL(obter_valor_dominio(30,item.ie_origem_proced),''),1,255) FROM w_pls_analise_item item LEFT JOIN procedimento ON procedimento.cd_procedimento=item.cd_procedimento AND procedimento.ie_origem_proced=item.ie_origem_proced WHERE item.nr_seq_analise=nr_seq_analise_p AND item.nr_id_transacao=nr_id_transacao_p AND item.ie_tipo_despesa='1' AND item.ie_tipo_linha='IC' AND item.nr_seq_conta_proc IS NOT NULL AND item.nr_seq_proc_partic IS NULL ORDER BY item.nr_seq_conta,item.nr_ordem_1,item.nr_ordem_2;
    END;

    PROCEDURE obter_intercambio_origens (c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT vl_dominio,ds_valor_dominio FROM valor_dominio WHERE cd_dominio=30 AND ie_situacao='A' AND vl_dominio IN ('1','5','4','2','3','7','8') ORDER BY ds_valor_dominio;
    END;

    PROCEDURE pesquisar_intercambio_procedimentos (ie_origem_p IN VARCHAR2, termo_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT cd_procedimento,ds_procedimento FROM procedimento WHERE ie_origem_proced=ie_origem_p AND ie_situacao='A' AND (UPPER(ds_procedimento) LIKE '%'||UPPER(termo_p)||'%' OR UPPER(cd_procedimento) LIKE '%'||UPPER(termo_p)||'%') ORDER BY ds_procedimento,cd_procedimento FETCH FIRST 20 ROWS ONLY;
    END;

END interface_intercambio_pck;
/
