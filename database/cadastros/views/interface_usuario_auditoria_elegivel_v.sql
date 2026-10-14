CREATE OR REPLACE VIEW interface_usuario_auditoria_elegivel_v AS
SELECT UPPER(TRIM(up.nm_usuario)) nm_usuario,
       MAX(SUBSTR(obter_nome_usuario(up.nm_usuario), 1, 255)) ds_usuario
  FROM usuario_perfil up
  JOIN usuario u
    ON UPPER(TRIM(u.nm_usuario)) = UPPER(TRIM(up.nm_usuario))
   AND u.ie_situacao = 'A'
  JOIN perfil p
    ON p.cd_perfil = up.cd_perfil
   AND p.ie_situacao = 'A'
 WHERE TRIM(up.nm_usuario) IS NOT NULL
   AND EXISTS (
       SELECT 1
         FROM funcao_perfil fp
        WHERE fp.cd_perfil = p.cd_perfil
          AND fp.cd_funcao = 1284
          AND fp.ie_html5 = 'S'
   )
 GROUP BY UPPER(TRIM(up.nm_usuario));
/
