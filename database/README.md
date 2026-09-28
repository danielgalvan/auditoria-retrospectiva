# Objetos Oracle

Scripts versionados de tabelas, procedures, packages e outros objetos Oracle utilizados pela aplicação.

Execute os scripts no schema autorizado do Tasy, usando uma ferramenta como Oracle SQL Developer.

Para habilitar a troca de perfil, execute nesta ordem:

1. `tables/interface_ultimo_perfil_auditoria.sql`
2. `objects/packages/interface_perfil_sessao_pck.sql`
3. `objects/packages/interface_auditoria_usuario_pck.sql`

O cadastro `interface_perfil_auditoria_config` e a package
`interface_cadastro_perfil_auditoria_pck` precisam estar instalados antes do package de sessão.
Os scripts não alteram tabelas do core; o último perfil utilizado fica armazenado na tabela da
interface e é revalidado no login.
