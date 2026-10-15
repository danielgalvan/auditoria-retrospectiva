/* Encapsula o ciclo de vida e o histórico das pendências dos itens auditados. */
CREATE OR REPLACE PACKAGE interface_auditoria_pendencias_pck AS
    PROCEDURE obter (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE criar (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        procedimento_p IN NUMBER,
        material_p IN NUMBER,
        participante_p IN NUMBER,
        titulo_p IN VARCHAR2,
        texto_p IN VARCHAR2,
        usuario_p IN VARCHAR2,
        sequencia_p OUT NUMBER
    );
    PROCEDURE alterar (
        analise_p IN NUMBER,
        sequencia_p IN NUMBER,
        titulo_p IN VARCHAR2,
        texto_p IN VARCHAR2,
        usuario_p IN VARCHAR2
    );
    PROCEDURE definir_resolvida (
        analise_p IN NUMBER,
        sequencia_p IN NUMBER,
        resolvida_p IN VARCHAR2,
        usuario_p IN VARCHAR2
    );
    PROCEDURE excluir (
        analise_p IN NUMBER,
        sequencia_p IN NUMBER,
        usuario_p IN VARCHAR2
    );
    PROCEDURE contar_pendentes (analise_p IN NUMBER, quantidade_p OUT NUMBER);
END interface_auditoria_pendencias_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_pendencias_pck AS
    PROCEDURE validar_pendente (analise_p IN NUMBER, sequencia_p IN NUMBER) IS
        resolvida_v CHAR(1);
    BEGIN
        SELECT ie_resolvida
          INTO resolvida_v
          FROM interface_auditoria_pendencia
         WHERE nr_seq_analise = analise_p
           AND nr_seq_pendencia = sequencia_p
           FOR UPDATE;

        IF resolvida_v = 'S' THEN
            RAISE_APPLICATION_ERROR(-20013, 'Reabra a pendência antes de editá-la ou excluí-la.');
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20012, 'Pendência não encontrada nesta auditoria.');
    END validar_pendente;

    PROCEDURE registrar_evento (
        sequencia_p IN NUMBER,
        analise_p IN NUMBER,
        evento_p IN VARCHAR2,
        usuario_p IN VARCHAR2,
        titulo_p IN VARCHAR2,
        texto_p IN VARCHAR2
    ) IS
    BEGIN
        INSERT INTO interface_auditoria_pendencia_evento (
            nr_seq_evento, nr_seq_pendencia, nr_seq_analise, ie_evento,
            nm_usuario, ds_titulo, ds_texto
        ) VALUES (
            interface_auditoria_pendencia_evento_seq.NEXTVAL,
            sequencia_p, analise_p, evento_p, usuario_p, titulo_p, texto_p
        );
    END registrar_evento;

    PROCEDURE obter (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT nr_seq_pendencia,
                   nr_seq_analise,
                   nr_seq_conta,
                   nr_seq_conta_proc,
                   nr_seq_conta_mat,
                   nr_seq_proc_partic,
                   ds_titulo,
                   ds_texto,
                   ie_resolvida,
                   SUBSTR(obter_nome_usuario(nm_usuario_criacao), 1, 255) ds_usuario_criacao,
                   dt_criacao,
                   SUBSTR(obter_nome_usuario(nm_usuario_atualizacao), 1, 255) ds_usuario_atualizacao,
                   dt_atualizacao,
                   SUBSTR(obter_nome_usuario(nm_usuario_resolucao), 1, 255) ds_usuario_resolucao,
                   dt_resolucao
              FROM interface_auditoria_pendencia
             WHERE nr_seq_analise = analise_p
             ORDER BY ie_resolvida, dt_criacao DESC, nr_seq_pendencia DESC;
    END obter;

    PROCEDURE criar (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        procedimento_p IN NUMBER,
        material_p IN NUMBER,
        participante_p IN NUMBER,
        titulo_p IN VARCHAR2,
        texto_p IN VARCHAR2,
        usuario_p IN VARCHAR2,
        sequencia_p OUT NUMBER
    ) IS
    BEGIN
        IF (procedimento_p IS NULL AND material_p IS NULL)
           OR (procedimento_p IS NOT NULL AND material_p IS NOT NULL) THEN
            RAISE_APPLICATION_ERROR(-20010, 'O item precisa ser identificado como procedimento ou material.');
        END IF;
        IF participante_p IS NOT NULL AND procedimento_p IS NULL THEN
            RAISE_APPLICATION_ERROR(-20010, 'Participante exige o procedimento pai do item.');
        END IF;
        IF TRIM(titulo_p) IS NULL OR TRIM(texto_p) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20010, 'Título e texto da pendência são obrigatórios.');
        END IF;

        sequencia_p := interface_auditoria_pendencia_seq.NEXTVAL;
        INSERT INTO interface_auditoria_pendencia (
            nr_seq_pendencia, nr_seq_analise, nr_seq_conta,
            nr_seq_conta_proc, nr_seq_conta_mat, nr_seq_proc_partic,
            ds_titulo, ds_texto, ie_resolvida, nm_usuario_criacao
        ) VALUES (
            sequencia_p, analise_p, conta_p,
            procedimento_p, material_p, participante_p,
            TRIM(titulo_p), TRIM(texto_p), 'N', usuario_p
        );
        registrar_evento(sequencia_p, analise_p, 'CRIADA', usuario_p, TRIM(titulo_p), TRIM(texto_p));
    END criar;

    PROCEDURE alterar (
        analise_p IN NUMBER,
        sequencia_p IN NUMBER,
        titulo_p IN VARCHAR2,
        texto_p IN VARCHAR2,
        usuario_p IN VARCHAR2
    ) IS
    BEGIN
        IF TRIM(titulo_p) IS NULL OR TRIM(texto_p) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20010, 'Título e texto da pendência são obrigatórios.');
        END IF;
        validar_pendente(analise_p, sequencia_p);
        UPDATE interface_auditoria_pendencia
           SET ds_titulo = TRIM(titulo_p),
               ds_texto = TRIM(texto_p),
               nm_usuario_atualizacao = usuario_p,
               dt_atualizacao = SYSTIMESTAMP
         WHERE nr_seq_analise = analise_p
           AND nr_seq_pendencia = sequencia_p
           AND ie_resolvida = 'N';
        registrar_evento(sequencia_p, analise_p, 'EDITADA', usuario_p, TRIM(titulo_p), TRIM(texto_p));
    END alterar;

    PROCEDURE definir_resolvida (
        analise_p IN NUMBER,
        sequencia_p IN NUMBER,
        resolvida_p IN VARCHAR2,
        usuario_p IN VARCHAR2
    ) IS
        resolvida_v CHAR(1);
        titulo_v VARCHAR2(200);
        texto_v VARCHAR2(4000);
    BEGIN
        IF resolvida_p NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20010, 'Situação da pendência inválida.');
        END IF;
        BEGIN
            SELECT ie_resolvida, ds_titulo, ds_texto
              INTO resolvida_v, titulo_v, texto_v
              FROM interface_auditoria_pendencia
             WHERE nr_seq_analise = analise_p
               AND nr_seq_pendencia = sequencia_p
               FOR UPDATE;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(-20012, 'Pendência não encontrada nesta auditoria.');
        END;
        IF resolvida_v = resolvida_p THEN
            RETURN;
        END IF;

        UPDATE interface_auditoria_pendencia
           SET ie_resolvida = resolvida_p,
               nm_usuario_resolucao = CASE WHEN resolvida_p = 'S' THEN usuario_p ELSE nm_usuario_resolucao END,
               dt_resolucao = CASE WHEN resolvida_p = 'S' THEN SYSTIMESTAMP ELSE dt_resolucao END
         WHERE nr_seq_analise = analise_p
           AND nr_seq_pendencia = sequencia_p;
        registrar_evento(
            sequencia_p, analise_p,
            CASE WHEN resolvida_p = 'S' THEN 'RESOLVIDA' ELSE 'REABERTA' END,
            usuario_p, titulo_v, texto_v
        );
    END definir_resolvida;

    PROCEDURE excluir (
        analise_p IN NUMBER,
        sequencia_p IN NUMBER,
        usuario_p IN VARCHAR2
    ) IS
        titulo_v VARCHAR2(200);
        texto_v VARCHAR2(4000);
    BEGIN
        validar_pendente(analise_p, sequencia_p);
        SELECT ds_titulo, ds_texto
          INTO titulo_v, texto_v
          FROM interface_auditoria_pendencia
         WHERE nr_seq_analise = analise_p
           AND nr_seq_pendencia = sequencia_p;
        registrar_evento(sequencia_p, analise_p, 'EXCLUIDA', usuario_p, titulo_v, texto_v);
        DELETE FROM interface_auditoria_pendencia
         WHERE nr_seq_analise = analise_p
           AND nr_seq_pendencia = sequencia_p
           AND ie_resolvida = 'N';
    END excluir;

    PROCEDURE contar_pendentes (analise_p IN NUMBER, quantidade_p OUT NUMBER) IS
    BEGIN
        SELECT COUNT(*)
          INTO quantidade_p
          FROM interface_auditoria_pendencia
         WHERE nr_seq_analise = analise_p
           AND ie_resolvida = 'N';
    END contar_pendentes;
END interface_auditoria_pendencias_pck;
/
