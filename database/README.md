# Objetos Oracle

Scripts versionados de tabelas, procedures, packages e outros objetos Oracle utilizados pela aplicação.

Execute os scripts no schema autorizado do Tasy, usando uma ferramenta como Oracle SQL Developer.

Para instalar o cadastro de médicos do relatório de intercâmbio, execute nesta ordem, pela raiz
`database/`:

1. `tables/interface_medico_intercambio_config.sql`
2. `objects/packages/interface_cadastro_medico_intercambio_pck.sql`
3. `objects/packages/interface_auditoria_consultas_pck.sql`

Os médicos começam desabilitados; habilite-os pela aba **Médico Intercâmbio** em Cadastros. A rotina
não altera tabelas do core do Tasy.

Para instalar a persistência dos logs da interface, execute nesta ordem no schema da interface:

1. `tables/upgrade_interface_metrica_endpoint_operacao.sql` — cria a tabela de métricas se necessário
   ou adiciona `ID_OPERACAO` sem remover registros existentes.
2. `tables/interface_log_evento.sql`
3. `objects/packages/interface_log_eventos_pck.sql`
4. `objects/job/interface_log_evento_retention.sql`

O job de expurgo executa diariamente às 03:00. A retenção aprovada é de 180 dias para
acesso/alteração, 30 dias para integração/erro e 10 dias para desempenho.

O script `rollback_interface_logs.sql` é destrutivo: apaga os eventos e remove os objetos e a coluna
de correlação opcional de métricas. Não o execute como atualização normal.

Para atualizar uma instalação existente para a consulta da aba Logs, execute
`upgrade_interface_log_eventos_pck.sql` pela raiz `database/`. Esse script recompila somente a
package, incluindo o filtro pelo ambiente da aplicação; não recria tabela, sequência nem job.

Para preparar o armazenamento das preferências da interface em uma instalação nova, execute:

1. `tables/interface_preferencia_auditoria.sql`
2. `objects/packages/interface_preferencia_auditoria_pck.sql`

Se a tabela já existir, execute a migração `tables/upgrade_interface_preferencia_auditoria_context.sql`
antes de recompilar `objects/packages/interface_preferencia_auditoria_pck.sql`. A migração mantém
os registros existentes no contexto da listagem de auditorias; a tabela de itens faturados usa um
contexto separado, sem colisão de preferências por usuário.

Esta tabela e o package são objetos da interface; não criam nem alteram objetos do core do Tasy.

Para habilitar a troca de perfil, execute nesta ordem:

1. `tables/interface_ultimo_perfil_auditoria.sql`
2. `objects/packages/interface_perfil_sessao_pck.sql`
3. `objects/packages/interface_auditoria_usuario_pck.sql`

O cadastro `interface_perfil_auditoria_config` e a package
`interface_cadastro_perfil_auditoria_pck` precisam estar instalados antes do package de sessão.
Os scripts não alteram tabelas do core; o último perfil utilizado fica armazenado na tabela da
interface e é revalidado no login.

Para atualizar a busca nativa e expor o CD_PRESTADOR no filtro/tabela, com as tabelas de
configuração de perfis, classificações e grupos já instaladas, execute nesta ordem:

1. `objects/packages/interface_auditoria_consultas_pck.sql`
2. `objects/packages/interface_auditoria_busca_resultado_pck.sql`
3. `objects/packages/interface_auditoria_busca_listagem_pck.sql`
4. `objects/procedures/interface_obter_tb_busca_listagem.sql`

A procedure pública mantém o nome e a assinatura usados pelo backend. O código do perfil ativo é
enviado como metadado interno da sessão, removido antes da chamada nativa; o package valida o
perfil para a regra atual de acesso às etapas anteriores. A busca considera os grupos das
classificações ativas no Tasy e habilitadas na interface para o estabelecimento, aplicando também
os filtros pelo papel do grupo. O fluxo continua independente de
`INTERFACE_AUDITORIA_LISTAGEM_PCK`, pois carrega os dados pela rotina nativa do Tasy.
O autocomplete retorna CD_PRESTADOR. Na pesquisa, o package da interface resolve esse código para
PLS_PRESTADOR.NR_SEQUENCIA no estabelecimento da sessão e só então o envia à rotina nativa do Tasy.
O cursor também retorna CD_PRESTADOR para a tabela, sem expor NR_SEQUENCIA na interface.

Para habilitar a consulta de anexos da análise, recompile
`objects/packages/interface_auditoria_consultas_pck.sql`. A package retorna os metadados e o
caminho Tasy do anexo para o backend buscar o conteúdo no serviço de arquivos. Não há criação ou
alteração de tabelas.

Para instalar as mensagens internas em um banco novo, execute nesta ordem:

1. `tables/interface_mensagem_interna_aud.sql`
2. `tables/interface_mensagem_interna_dest_aud.sql`
3. `objects/packages/interface_auditoria_mensagens_internas_pck.sql`

A segunda tabela mantém a fotografia dos destinatários no momento da liberação e a confirmação
individual de leitura. Em ambientes existentes, os scripts de atualização local ficam em
`database/ajustes/` e não são versionados.

Para instalar a conferência dos itens antes da finalização, execute os arquivos individuais nesta
ordem, pela raiz `database/`:

1. `tables/interface_auditoria_item_check.sql`
2. `objects/packages/interface_auditoria_item_check_pck.sql`
3. `objects/procedures/interface_finalizar_analise_grupo.sql`
4. `objects/packages/interface_auditoria_acoes_pck.sql`

A conferência é por análise e transação; itens de honorários ficam fora. A finalização também
valida a lista no Oracle. Para atualizar um banco já instalado com a marcação em lote, recompile
`objects/packages/interface_auditoria_item_check_pck.sql`.
