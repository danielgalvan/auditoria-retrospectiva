/* Centraliza a regra de visibilidade e edição da auditoria. */
/* Considera status, grupo técnico, responsável e decisão de início para retornar bloqueio e mensagem. */
CREATE OR REPLACE PACKAGE interface_auditoria_visibilidade_pck AS
    /* Calcula se a auditoria pode ser editada pelo usuário atual. */
    PROCEDURE obter_editabilidade (
        nr_seq_analise_p       IN  NUMBER,
        nm_usuario_p           IN  VARCHAR2,
        ie_inicio_analise_p    IN  VARCHAR2,
        c1                     OUT SYS_REFCURSOR
    );
END interface_auditoria_visibilidade_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_visibilidade_pck AS
    PROCEDURE obter_editabilidade (
        nr_seq_analise_p       IN  NUMBER,
        nm_usuario_p           IN  VARCHAR2,
        ie_inicio_analise_p    IN  VARCHAR2,
        c1                     OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN c1 FOR
            WITH grupos_tecnicos AS (
                SELECT grupo.nr_sequencia
                  FROM pls_grupo_auditor grupo
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                 WHERE grupo.ie_situacao = 'A'
            ),
            grupos_usuario AS (
                SELECT DISTINCT membro.nr_seq_grupo
                  FROM pls_membro_grupo_aud membro
                 WHERE membro.ie_situacao = 'A'
                   AND (
                       UPPER(membro.nm_usuario_exec) = UPPER(nm_usuario_p)
                       OR UPPER(membro.nm_usuario) = UPPER(nm_usuario_p)
                       OR EXISTS (
                           SELECT 1
                             FROM pessoa_usuarios_v usuario
                            WHERE usuario.cd_pessoa_fisica = membro.cd_pessoa_fisica
                              AND UPPER(usuario.nm_usuario) = UPPER(nm_usuario_p)
                       )
                   )
            ),
            situacoes AS (
                SELECT CASE
                    WHEN grupo.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_tecnicos)
                      OR (
                          grupo.nr_seq_grupo IS NULL
                          AND NOT EXISTS (
                              SELECT 1
                                FROM pls_auditoria_conta_grupo pendente
                               WHERE pendente.nr_seq_analise = analise.nr_sequencia
                                 AND pendente.dt_liberacao IS NULL
                          )
                      ) THEN NVL(temp.ds_status, SUBSTR(obter_valor_dominio(3783, analise.ie_status), 1, 255))
                    WHEN EXISTS (
                        SELECT 1
                          FROM pls_auditoria_conta_grupo tecnico
                         WHERE tecnico.nr_seq_analise = analise.nr_sequencia
                           AND tecnico.nr_seq_grupo IN (
                               SELECT nr_sequencia FROM grupos_tecnicos
                           )
                           AND tecnico.dt_liberacao IS NOT NULL
                    ) THEN 'Auditoria técnica finalizada'
                    ELSE 'Em etapa anterior à auditoria técnica'
                END ds_status,
                CASE
                    WHEN grupo.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_tecnicos)
                      OR (
                          grupo.nr_seq_grupo IS NULL
                          AND NOT EXISTS (
                              SELECT 1 FROM pls_auditoria_conta_grupo pendente
                               WHERE pendente.nr_seq_analise = analise.nr_sequencia
                                 AND pendente.dt_liberacao IS NULL
                          )
                      ) THEN NVL(temp.ie_status, analise.ie_status)
                    WHEN EXISTS (
                        SELECT 1
                          FROM pls_auditoria_conta_grupo tecnico
                         WHERE tecnico.nr_seq_analise = analise.nr_sequencia
                           AND tecnico.nr_seq_grupo IN (
                               SELECT nr_sequencia FROM grupos_tecnicos
                           )
                           AND tecnico.dt_liberacao IS NOT NULL
                    ) THEN 'AUDITORIA_TECNICA_FINALIZADA'
                    ELSE 'ETAPA_ANTERIOR_AUDITORIA_TECNICA'
                END ie_status,
                grupo.nr_seq_grupo,
                grupo.nr_sequencia nr_seq_aud_conta_grupo,
                grupo.nm_auditor_atual
                  FROM pls_analise_conta analise
                  LEFT JOIN pls_analise_conta_temp temp
                    ON temp.nr_sequencia = analise.nr_sequencia
                   AND temp.nr_id_transacao = (
                       SELECT MAX(atual.nr_id_transacao)
                         FROM pls_analise_conta_temp atual
                        WHERE atual.nr_sequencia = analise.nr_sequencia
                   )
                  LEFT JOIN pls_auditoria_conta_grupo grupo
                    ON grupo.nr_seq_analise = analise.nr_sequencia
                   AND grupo.nr_seq_grupo = NVL(temp.nr_seq_grupo_auditor, analise.nr_seq_grupo_auditor)
                 WHERE analise.nr_sequencia = nr_seq_analise_p
            ),
            situacao_atual AS (
                SELECT * FROM (
                    SELECT situacoes.*
                      FROM situacoes
                     ORDER BY CASE ie_status
                         WHEN 'AUDITORIA_TECNICA_FINALIZADA' THEN 1
                         WHEN 'ETAPA_ANTERIOR_AUDITORIA_TECNICA' THEN 2
                         WHEN 'T' THEN 3 ELSE 4 END
                ) WHERE ROWNUM = 1
            ),
            finalizacao_usuario AS (
                SELECT nr_sequencia, nr_seq_grupo FROM (
                    SELECT finalizado.nr_sequencia,
                           finalizado.nr_seq_grupo,
                           ROW_NUMBER() OVER (ORDER BY finalizado.dt_liberacao DESC, finalizado.nr_sequencia DESC) rn
                      FROM pls_auditoria_conta_grupo finalizado
                     WHERE finalizado.nr_seq_analise = nr_seq_analise_p
                       AND finalizado.dt_liberacao IS NOT NULL
                       AND UPPER(finalizado.nm_usuario) = UPPER(nm_usuario_p)
                       AND finalizado.nr_seq_grupo IN (SELECT nr_seq_grupo FROM grupos_usuario)
                ) WHERE rn = 1
            ),
            permissoes AS (
                SELECT situacao_atual.*,
                       finalizacao_usuario.nr_sequencia nr_seq_finalizacao_usuario,
                       finalizacao_usuario.nr_seq_grupo nr_seq_grupo_finalizacao_usuario,
                       CASE WHEN situacao_atual.nr_seq_grupo IN (SELECT nr_seq_grupo FROM grupos_usuario) THEN 'S' ELSE 'N' END ie_usuario_pertence_grupo,
                       CASE WHEN situacao_atual.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_tecnicos) THEN 'S' ELSE 'N' END ie_grupo_tecnico
                  FROM situacao_atual
                  LEFT JOIN finalizacao_usuario ON 1 = 1
            ),
            decisoes AS (
                SELECT permissoes.*,
                       CASE
                           WHEN (ie_status = 'A' OR UPPER(ds_status) = 'EM AUDITORIA' OR UPPER(ds_status) = 'AGUARDANDO AUDITORIA')
                            AND nr_seq_grupo IS NOT NULL
                            AND ie_usuario_pertence_grupo = 'N'
                           THEN 'USER_NOT_IN_RESPONSIBLE_GROUP'
                           WHEN (ie_status = 'A' OR UPPER(ds_status) = 'EM AUDITORIA')
                            AND nm_auditor_atual IS NOT NULL
                            AND UPPER(nm_auditor_atual) <> UPPER(nm_usuario_p)
                           THEN 'USER_NOT_RESPONSIBLE'
                           WHEN (UPPER(ds_status) = 'AGUARDANDO AUDITORIA' OR ((ie_status = 'A' OR UPPER(ds_status) = 'EM AUDITORIA') AND nm_auditor_atual IS NULL))
                            AND nr_seq_grupo IS NOT NULL
                            AND ie_usuario_pertence_grupo = 'S'
                            AND ie_inicio_analise_p = 'N'
                           THEN 'ANALYSIS_NOT_STARTED'
                       END ie_motivo
                  FROM permissoes
            )
            SELECT ds_status,
                   ie_status,
                   nr_seq_grupo,
                   nr_seq_aud_conta_grupo,
                   nm_auditor_atual,
                   nr_seq_finalizacao_usuario,
                   nr_seq_grupo_finalizacao_usuario,
                   ie_usuario_pertence_grupo,
                   ie_grupo_tecnico,
                   CASE
                       WHEN ie_status IN ('T', 'L', 'AUDITORIA_TECNICA_FINALIZADA', 'ETAPA_ANTERIOR_AUDITORIA_TECNICA') THEN 'S'
                       WHEN ie_motivo IS NOT NULL THEN 'S' ELSE 'N'
                   END ie_somente_leitura,
                   NVL(ie_motivo, '') ie_motivo,
                   CASE ie_motivo
                       WHEN 'USER_NOT_IN_RESPONSIBLE_GROUP' THEN CASE WHEN nr_seq_finalizacao_usuario IS NOT NULL THEN 'Você finalizou sua análise e ela não pode mais ser editada. Para reabri-la, use a opção Desfazer finalização.' WHEN UPPER(ds_status) = 'AGUARDANDO AUDITORIA' THEN 'Você não pertence ao grupo responsável por esta análise e não poderá assumi-la ou editá-la.' ELSE 'Você não pertence ao grupo responsável por esta análise e não pode editá-la.' END
                       WHEN 'USER_NOT_RESPONSIBLE' THEN 'Você não é o responsável por esta análise e não pode editá-la.'
                       WHEN 'ANALYSIS_NOT_STARTED' THEN 'A análise não foi iniciada e está disponível somente para consulta.'
                       ELSE ''
                   END ds_mensagem,
                   CASE WHEN (UPPER(ds_status) = 'AGUARDANDO AUDITORIA' OR ((ie_status = 'A' OR UPPER(ds_status) = 'EM AUDITORIA') AND nm_auditor_atual IS NULL)) AND nr_seq_grupo IS NOT NULL AND ie_usuario_pertence_grupo = 'S' THEN 'S' ELSE 'N' END ie_requer_confirmacao_inicio,
                   CASE WHEN ie_status IN ('T', 'L', 'AUDITORIA_TECNICA_FINALIZADA') THEN 'S' ELSE 'N' END ie_analise_finalizada,
                   CASE WHEN nm_auditor_atual IS NOT NULL AND UPPER(nm_auditor_atual) = UPPER(nm_usuario_p) THEN 'S' ELSE 'N' END ie_usuario_responsavel,
                   CASE
                       WHEN ie_motivo IS NULL
                        AND ie_grupo_tecnico = 'S'
                        AND ie_usuario_pertence_grupo = 'S'
                        AND (ie_status = 'G' OR UPPER(ds_status) = 'AGUARDANDO AUDITORIA')
                       THEN 'S'
                       WHEN ie_motivo IS NULL
                        AND ie_grupo_tecnico = 'S'
                        AND ie_usuario_pertence_grupo = 'S'
                        AND (ie_status = 'A' OR UPPER(ds_status) = 'EM AUDITORIA')
                        AND nm_auditor_atual IS NULL
                       THEN 'S'
                       WHEN ie_motivo IS NULL
                        AND (ie_status = 'A' OR UPPER(ds_status) = 'EM AUDITORIA')
                        AND nm_auditor_atual IS NOT NULL
                        AND UPPER(nm_auditor_atual) = UPPER(nm_usuario_p)
                       THEN 'S'
                       ELSE 'N'
                   END ie_pode_encaminhar,
                   CASE
                       WHEN ie_motivo IS NULL
                        AND (ie_status = 'A' OR UPPER(ds_status) = 'EM AUDITORIA')
                        AND nm_auditor_atual IS NOT NULL
                        AND UPPER(nm_auditor_atual) = UPPER(nm_usuario_p)
                       THEN 'S'
                       ELSE 'N'
                   END ie_requer_decisao_responsavel,
                   CASE
                       WHEN EXISTS (
                           SELECT 1
                             FROM pls_grupo_auditor grupo_medico
                             JOIN interface_grupo_auditor_config configuracao_medica
                               ON configuracao_medica.nr_seq_grupo_auditor = grupo_medico.nr_sequencia
                              AND configuracao_medica.nr_seq_classificacao = grupo_medico.nr_seq_classificacao
                              AND configuracao_medica.cd_estabelecimento = grupo_medico.cd_estabelecimento
                              AND configuracao_medica.ie_papel = 'M'
                              AND configuracao_medica.ie_situacao = 'A'
                            WHERE grupo_medico.nr_sequencia = d.nr_seq_grupo
                              AND grupo_medico.ie_situacao = 'A'
                       ) THEN 'S'
                       ELSE 'N'
                   END ie_grupo_medico
              FROM decisoes d;
    END obter_editabilidade;
END interface_auditoria_visibilidade_pck;
/
