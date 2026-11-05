/* Reabre a etapa de Enfermagem anterior, preservando o auditor responsável e a fila médica. */
CREATE OR REPLACE PROCEDURE interface_retornar_analise_enfermagem (
    nr_seq_analise_p             IN NUMBER,
    nr_seq_aud_conta_grupo_p     IN NUMBER,
    nm_usuario_p                 IN VARCHAR2,
    cd_estabelecimento_p         IN NUMBER
) IS
    nr_seq_grupo_medico_w        NUMBER;
    nr_seq_ordem_atual_w         NUMBER;
    nr_seq_grupo_enfermagem_w    NUMBER;
    nm_auditor_enfermagem_w      VARCHAR2(255);
    nr_seq_grupo_inserido_w      NUMBER;
    nr_seq_max_antes_w           NUMBER;
    ie_inicio_retorno_w          VARCHAR2(4000);
    ie_tipo_retorno_w            VARCHAR2(1);
    qt_grupo_medico_w            NUMBER := 0;

    TYPE t_etapa_pendente IS RECORD (
        row_id ROWID,
        sequencia NUMBER,
        ordem NUMBER
    );
    TYPE t_etapas_pendentes IS TABLE OF t_etapa_pendente;
    etapas_pendentes_w t_etapas_pendentes;
BEGIN
    BEGIN
        SELECT grupo.nr_seq_grupo, grupo.nr_seq_ordem
          INTO nr_seq_grupo_medico_w, nr_seq_ordem_atual_w
          FROM pls_auditoria_conta_grupo grupo
         WHERE grupo.nr_sequencia = nr_seq_aud_conta_grupo_p
           AND grupo.nr_seq_analise = nr_seq_analise_p
           AND grupo.dt_liberacao IS NULL
           AND UPPER(TRIM(grupo.nm_auditor_atual)) = UPPER(TRIM(nm_usuario_p))
           FOR UPDATE;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(
                -20852,
                'A etapa médica atual não pertence ao usuário responsável ou já foi alterada.'
            );
    END;

    SELECT COUNT(*)
      INTO qt_grupo_medico_w
      FROM interface_grupo_auditor_config configuracao
     WHERE configuracao.cd_estabelecimento = cd_estabelecimento_p
       AND configuracao.nr_seq_grupo_auditor = nr_seq_grupo_medico_w
       AND configuracao.ie_papel = 'M'
       AND configuracao.ie_situacao = 'A';

    IF qt_grupo_medico_w = 0 THEN
        RAISE_APPLICATION_ERROR(
            -20851,
            'O retorno à Enfermagem só pode ser feito durante a etapa médica.'
        );
    END IF;

    BEGIN
        SELECT grupo.nr_seq_grupo, grupo.nm_auditor_atual
          INTO nr_seq_grupo_enfermagem_w, nm_auditor_enfermagem_w
          FROM (
                SELECT anterior.nr_seq_grupo,
                       anterior.nm_auditor_atual
                  FROM pls_auditoria_conta_grupo anterior
                  JOIN interface_grupo_auditor_config configuracao
                    ON configuracao.nr_seq_grupo_auditor = anterior.nr_seq_grupo
                   AND configuracao.cd_estabelecimento = cd_estabelecimento_p
                   AND configuracao.ie_papel = 'E'
                   AND configuracao.ie_situacao = 'A'
                 WHERE anterior.nr_seq_analise = nr_seq_analise_p
                   AND anterior.nr_seq_ordem < nr_seq_ordem_atual_w
                   AND anterior.dt_liberacao IS NOT NULL
                   AND anterior.nm_auditor_atual IS NOT NULL
                 ORDER BY anterior.nr_seq_ordem DESC, anterior.nr_sequencia DESC
               ) grupo
         WHERE ROWNUM = 1;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(
                -20853,
                'Não foi encontrada uma etapa anterior de Enfermagem com auditor responsável.'
            );
    END;

    SELECT NVL(MAX(grupo.nr_sequencia), 0)
      INTO nr_seq_max_antes_w
      FROM pls_auditoria_conta_grupo grupo
     WHERE grupo.nr_seq_analise = nr_seq_analise_p;

    tasy.pls_inserir_grupo_analise(
        nr_seq_analise_p      => nr_seq_analise_p,
        nr_seq_grupo_p        => nr_seq_grupo_enfermagem_w,
        ds_observacao_p       => 'Retorno à etapa de Enfermagem solicitado pela interface.',
        nr_seq_grupo_atual_p  => nr_seq_grupo_medico_w,
        ie_encaminhar_p       => 'N',
        nm_usuario_p          => nm_usuario_p,
        cd_estabelecimento_p  => cd_estabelecimento_p
    );

    SELECT MAX(grupo.nr_sequencia)
      INTO nr_seq_grupo_inserido_w
      FROM pls_auditoria_conta_grupo grupo
     WHERE grupo.nr_seq_analise = nr_seq_analise_p
       AND grupo.nr_seq_grupo = nr_seq_grupo_enfermagem_w
       AND grupo.nr_sequencia > nr_seq_max_antes_w
       AND grupo.dt_liberacao IS NULL;

    IF nr_seq_grupo_inserido_w IS NULL THEN
        RAISE_APPLICATION_ERROR(
            -20854,
            'O Tasy não criou a nova etapa de Enfermagem.'
        );
    END IF;

    SELECT grupo.ROWID, grupo.nr_sequencia, grupo.nr_seq_ordem
      BULK COLLECT INTO etapas_pendentes_w
      FROM pls_auditoria_conta_grupo grupo
     WHERE grupo.nr_seq_analise = nr_seq_analise_p
       AND grupo.dt_liberacao IS NULL
       AND grupo.nr_seq_ordem >= nr_seq_ordem_atual_w
     ORDER BY grupo.nr_seq_ordem DESC, grupo.nr_sequencia DESC;

    /* Usa sequências negativas temporárias para evitar colisões ao abrir espaço na fila. */
    FOR indice_w IN 1 .. etapas_pendentes_w.COUNT LOOP
        UPDATE pls_auditoria_conta_grupo
           SET nr_seq_ordem = -etapas_pendentes_w(indice_w).sequencia
         WHERE ROWID = etapas_pendentes_w(indice_w).row_id;
    END LOOP;

    FOR indice_w IN 1 .. etapas_pendentes_w.COUNT LOOP
        UPDATE pls_auditoria_conta_grupo
           SET nr_seq_ordem = etapas_pendentes_w(indice_w).ordem + 1
         WHERE ROWID = etapas_pendentes_w(indice_w).row_id;
    END LOOP;

    UPDATE pls_auditoria_conta_grupo
       SET nr_seq_ordem = nr_seq_ordem_atual_w
     WHERE nr_sequencia = nr_seq_grupo_inserido_w;

    tasy.pls_atualizar_grupo_penden(
        nr_seq_analise_p,
        cd_estabelecimento_p,
        nm_usuario_p
    );

    tasy.pls_iniciar_analise_grupo(
        nr_seq_analise_p,
        nr_seq_grupo_enfermagem_w,
        nm_auditor_enfermagem_w,
        ie_inicio_retorno_w,
        ie_tipo_retorno_w
    );

    IF ie_tipo_retorno_w = 'E' THEN
        RAISE_APPLICATION_ERROR(
            -20854,
            NVL(ie_inicio_retorno_w, 'Não foi possível iniciar novamente a etapa de Enfermagem.')
        );
    END IF;
END;
/
