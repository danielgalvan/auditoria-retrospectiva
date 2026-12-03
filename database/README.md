# Objetos Oracle

Os scripts são agrupados por domínio (`auditoria`, `cadastros`, `intercambio` e `plataforma`) e,
dentro de cada domínio, por tipo de objeto.

Execute os scripts no schema autorizado do Tasy, usando uma ferramenta como Oracle SQL Developer.

Para instalar o cadastro da equipe do relatório de intercâmbio, execute nesta ordem, pela raiz
`database/`:

1. `intercambio/tables/interface_medico_intercambio_config.sql`
2. `intercambio/tables/interface_enfermeiro_medico_vinculo.sql`
3. `intercambio/views/interface_medico_intercambio_equipe_v.sql`
4. `intercambio/packages/interface_cadastro_medico_intercambio_pck.sql`

Antes da etapa 3, instale `cadastros/tables/interface_usuario_auditoria_config.sql`,
`cadastros/views/interface_usuario_auditoria_elegivel_v.sql` e
`cadastros/packages/interface_cadastro_usuario_auditoria_pck.sql`; a view usa essa configuração
para apresentar o mesmo papel no cadastro e no relatório.

O cadastro **Equipe e Usuários** reúne usuários ativos com a função 1284 liberada em HTML5 e membros
dos grupos de auditoria. Um vínculo só é considerado ativo quando o grupo e o membro estão ativos;
membros inativos continuam visíveis para a Gestão, mas aparecem como sem vínculo ativo. Cada pessoa
tem uma única atribuição de papel, compartilhada entre a interface e o relatório de intercâmbio.
**Visualização** é o padrão para quem tem a função 1284, não pertence a grupo ativo e ainda não possui
outro papel individual. Usuários com papel **Médica** aparecem no relatório; a subaba
**Enfermeiro x Médico** define qual médico fica vinculado a cada enfermeiro, e um médico pode ser
vinculado a mais de um enfermeiro. A rotina não altera tabelas do core do Tasy.

Para instalar a persistência de logs e métricas da interface, execute nesta ordem no schema da interface:

1. `plataforma/tables/interface_metrica_endpoint.sql`
2. `plataforma/tables/interface_log_evento.sql`
3. `plataforma/packages/interface_metrica_endpoint_pck.sql`
4. `plataforma/packages/interface_log_eventos_pck.sql`
5. `plataforma/jobs/interface_metrica_endpoint_retention.sql`
6. `plataforma/jobs/interface_log_evento_retention.sql`

O job de expurgo executa diariamente às 03:00. A retenção aprovada é de 180 dias para
acesso/alteração, 30 dias para integração/erro e 10 dias para desempenho.

Para atualizar a package de consulta da aba Logs, execute diretamente
`plataforma/packages/interface_log_eventos_pck.sql`. O script substitui somente a package e seu body;
preserva as tabelas, a sequência e o job existentes.

As consultas de anexos, intercâmbio e catálogos de mensagens agora ficam em packages dos seus
respectivos domínios. O relatório de intercâmbio é único por análise e reúne os procedimentos de
todas as contas vinculadas. Em um banco existente, torne `NR_SEQ_CONTA` anulável e crie o índice
que garante um relatório sem vínculo por análise:

```sql
ALTER TABLE interface_rel_intercambio
    MODIFY (nr_seq_conta NULL);

CREATE UNIQUE INDEX ux_int_rel_int_analise_nul
    ON interface_rel_intercambio (
        CASE WHEN nr_seq_conta IS NULL THEN nr_seq_analise END
    );
```

Em instalações novas, a coluna anulável e o índice já estão definidos em
`intercambio/tables/interface_rel_intercambio.sql`. Depois, recompile nesta ordem:

1. `auditoria/views/interface_auditoria_protocolo_v.sql`
2. `auditoria/packages/interface_auditoria_contexto_pck.sql`
3. `auditoria/packages/interface_auditoria_protocolos_pck.sql`
4. `auditoria/packages/interface_auditoria_ocorrencias_pck.sql`
5. `auditoria/packages/interface_auditoria_pesquisas_pck.sql`
6. `auditoria/packages/interface_auditoria_honorarios_pck.sql`
7. `auditoria/packages/interface_auditoria_consultas_pck.sql`
8. `intercambio/packages/interface_intercambio_pck.sql`
9. `intercambio/views/interface_medico_intercambio_equipe_v.sql`
10. `intercambio/packages/interface_cadastro_medico_intercambio_pck.sql`
11. `auditoria/packages/interface_auditoria_mensagens_internas_pck.sql`
12. `auditoria/packages/interface_auditoria_mensagens_catalogos_pck.sql`
13. `auditoria/packages/interface_auditoria_anexos_pck.sql`

`interface_auditoria_consultas_pck` mantém as assinaturas existentes para o backend e delega as
consultas aos packages especializados por contexto, protocolos, ocorrências, pesquisas e honorários.
Em bancos existentes, compile os cinco packages especializados antes da fachada.

As permissões de Gestão e edição também são resolvidas no Oracle: `INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_ACESSO`
confirma o acesso gerencial a partir das configurações ativas, e `INTERFACE_AUDITORIA_ACESSO_PCK.PAPEL_PODE_EDITAR`
decide se o papel pode gravar. A API consulta essas decisões e as converte em respostas HTTP.
Para atualizar os bancos existentes após alteração de acesso, recompile
`auditoria/packages/interface_auditoria_acesso_pck.sql` e
`cadastros/packages/interface_cadastro_perfil_auditoria_pck.sql` em OPS e OPS_Projetos.

Para atualizar as consultas de métricas encapsuladas, execute
`plataforma/packages/interface_metrica_endpoint_pck.sql`; nenhuma tabela ou job precisa ser recriado.

Para preparar o armazenamento das preferências da interface em uma instalação nova, execute:

1. `auditoria/tables/interface_preferencia_auditoria.sql`
2. `auditoria/packages/interface_preferencia_auditoria_pck.sql`

O script da tabela já inclui os contextos de listagem, itens faturados e detalhes da conta.
Na package, os contextos de itens faturados e detalhes da conta aceitam somente layout
no escopo de usuário; essa combinação é validada em consultas, gravações e exclusões.
A resolução automática da listagem aplica a precedência usuário, perfil e área dentro
da package; itens faturados e detalhes da conta consultam somente o escopo do usuário.
Em bancos existentes, recompile `auditoria/packages/interface_preferencia_auditoria_pck.sql`.

Os filtros pessoais dos cadastros usam `cadastros/tables/interface_preferencia_filtro_cadastro.sql` e
`cadastros/packages/interface_preferencia_filtro_cadastro_pck.sql`. Os contextos incluem a Equipe
(E) e seus vínculos (V), motivos TISS de glosa (T), ocorrências (O), além de classificações (C),
grupos (G), perfis (P) e motivos de glosa/liberação (N/S). A tabela já contempla esses contextos.

Para instalar o catálogo habilitável de motivos TISS de glosa, execute:

1. `cadastros/tables/interface_motivo_glosa_tiss_config.sql`
2. `cadastros/views/interface_motivo_glosa_tiss_elegivel_v.sql`
3. `cadastros/packages/interface_cadastro_motivo_glosa_tiss_pck.sql`

O catálogo segue a versão retornada por `PLS_OBTER_VERSAO_TISS`, inclui motivos sem vínculo
específico de versão e mantém a habilitação da interface separada do cadastro TISS.
A view centraliza a regra de elegibilidade usada na consulta e na validação ao habilitar motivos.
O campo `IE_OBRIGA_PARECER` configura se cada motivo exige parecer ao aplicar uma glosa.

Para consultar e configurar ocorrências em Cadastros > Ocorrências, execute nesta ordem:

1. `cadastros/tables/interface_ocorrencia_config.sql`
2. `cadastros/tables/interface_ocorrencia_info.sql`
3. `cadastros/packages/interface_cadastro_ocorrencia_pck.sql`

A consulta lista os registros ativos de `PLS_OCORRENCIA` com a classificação vinculada em
`PLS_OCORRENCIA_CLASSIF`. A tabela auxiliar registra o tipo (Alerta ou Protocolo) e a habilitação;
ocorrências sem configuração são consideradas desabilitadas. A habilitação exige que um tipo esteja
selecionado. Nenhuma tabela do core do Tasy é alterada.
O procedimento `OBTER_REGRAS` consulta `PLS_OC_CTA_COMBINADA` pela ocorrência selecionada e retorna
nome da regra, início e fim da vigência, além da situação vigente calculada pela data atual do Oracle.
Ao selecionar uma regra, `OBTER_FILTROS` consulta `PLS_OC_CTA_FILTRO` vinculada a ela e retorna o
filtro, sua situação e se é material (`IE_FILTRO_MAT`) ou procedimento (`IE_FILTRO_PROC`).
Ao selecionar um filtro, `OBTER_ITENS_FILTRO` carrega os registros vinculados em
`PLS_OC_CTA_FILTRO_PROC` ou `PLS_OC_CTA_FILTRO_MAT`, além das descrições e dos valores de consulta
do detalhe. Para estrutura de material, o Tasy não possui `CD_ESTRUTURA` em
`PLS_ESTRUTURA_MATERIAL`: a interface apresenta `CD_EXTERNO` e, quando estiver vazio, usa
`NR_SEQUENCIA` como identificação da estrutura.
A subaba Anexos consulta os registros existentes em `PLS_OCORRENCIA_ANEXO` por meio de
`INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_ANEXOS` e `OBTER_CAMINHO_ANEXO`; os arquivos ficam no
storage do Tasy e são vinculados à ocorrência. A mesma package centraliza a inclusão, alteração e
exclusão desses vínculos; o backend cuida do upload/download e da remoção dos arquivos no storage.
`PLS_OCORRENCIA_ANEXO.DS_ANEXO` aceita até 255 caracteres; a package valida esse limite antes de
persistir o caminho retornado pelo storage.
Em Cadastros, a tela permite incluir, renomear, alterar a data, substituir o arquivo e excluir
anexos. A janela de protocolos continua somente para consulta e carrega todos os anexos da
ocorrência, sem filtro por data de atendimento.
Para ocorrências do tipo Protocolo, `INTERFACE_OCORRENCIA_INFO` guarda descrição técnica,
indicações, critérios de liberação, critérios de remuneração, critérios de remuneração de
intercâmbio e referências, além dos respectivos controles de exibição. `DT_INICIO` e
`NM_USUARIO_CRIACAO` preservam a criação; `DT_REVISAO` e `NM_USUARIO_REVISAO` registram a última
alteração. A interface mostra na consulta do protocolo somente os textos marcados para visualizar;
nessa consulta, o conteúdo é apresentado apenas para leitura. Os logins de criação e revisão são
mantidos para rastreabilidade, e a consulta apresenta os nomes resolvidos por `OBTER_NOME_USUARIO`.

Para aplicar essa configuração à tela de glosas e ocorrências, recompile:

1. `auditoria/packages/interface_auditoria_ocorrencias_pck.sql`
2. `auditoria/packages/interface_auditoria_consultas_pck.sql`
3. `auditoria/packages/interface_auditoria_itens_pck.sql`
4. `auditoria/packages/interface_auditoria_honorarios_pck.sql`

As glosas permanecem visíveis, e as ocorrências são listadas somente quando habilitadas com o tipo
Alerta. As contagens de alertas nos itens, contas e honorários aplicam o mesmo filtro; glosas sem
vínculo com uma ocorrência do catálogo continuam contadas.

Se a tabela já estiver instalada e ainda não possuir essa coluna, atualize-a antes de compilar a
package. Execute os comandos diretamente no schema da interface:

```sql
ALTER TABLE interface_motivo_glosa_tiss_config
    ADD (ie_obriga_parecer CHAR(1) DEFAULT 'N' NOT NULL);

ALTER TABLE interface_motivo_glosa_tiss_config
    ADD CONSTRAINT ck_int_motivo_glosa_tiss_par
    CHECK (ie_obriga_parecer IN ('S', 'N'));

COMMENT ON COLUMN interface_motivo_glosa_tiss_config.ie_obriga_parecer IS
    'S = exige parecer ao aplicar a glosa; N = parecer opcional.';
```

Em instalações novas, a coluna e a restrição já são criadas pelo script da tabela acima.

Esta tabela e o package são objetos da interface; não criam nem alteram objetos do core do Tasy.

Para armazenar as configurações globais da interface, execute:

1. cadastros/tables/interface_configuracao.sql
2. cadastros/packages/interface_configuracao_pck.sql

O parâmetro **Tipo Despesa para Honorários** lista os grupos ativos de `GRUPO_RECEITA` e armazena
o `NR_SEQUENCIA` selecionado. A classificação compara esse valor com `PROCEDIMENTO.NR_SEQ_GRUPO_REC`.
Após alterar a configuração, compile `auditoria/packages/interface_auditoria_itens_pck.sql`,
`auditoria/packages/interface_auditoria_honorarios_pck.sql` e
`auditoria/packages/interface_auditoria_consultas_pck.sql` para atualizar a classificação das abas
Procedimentos e Honorários.

A opção Mostrar Valores na Auditoria fica habilitada por padrão até que seja alterada em
Cadastros > Configurações. A tela de decisão do item informa a quantidade liberada e calcula a
quantidade glosada. O motivo de liberação é selecionado na tela do item; o motivo padrão de glosa
fica configurado para a glosa automática de itens pendentes ao finalizar a etapa de Enfermagem. As
configurações de papel em Cadastros > Perfis e Cadastros > Equipe e Usuários permanecem independentes; quando existe
um papel individual, ele prevalece sobre o papel do perfil ativo. O cadastro unificado considera a
união de usuários ativos (`USUARIO.IE_SITUACAO = 'A'`) associados a perfil ativo que libera a função
1284 em HTML5 e membros ativos dos grupos de auditoria. A tela informa os dois vínculos para ajudar a
Gestão a identificar se falta liberar a função ou associar a pessoa a um grupo. **Visualização** não
tem acesso a Logs, Cadastros ou ações de alteração.
O acesso **Trocar Perfil** fica visível por padrão e pode ser ocultado em Cadastros > Configurações.

Para habilitar a atribuição de papéis por usuário em uma instalação com os cadastros de perfil já
instalados, execute nesta ordem:

1. `cadastros/tables/interface_usuario_auditoria_config.sql`
2. `cadastros/views/interface_usuario_auditoria_elegivel_v.sql`
3. `cadastros/packages/interface_cadastro_usuario_auditoria_pck.sql`
4. `cadastros/packages/interface_cadastro_perfil_auditoria_pck.sql`

A tabela aceita os papéis Gestão (G), Enfermagem (E), Médica (M) e Visualização (V). O controle de
acesso a Cadastros considera papéis Gestão ativos nos dois cadastros. A view
`interface_usuario_auditoria_elegivel_v` centraliza a regra de usuário ativo,
vínculo em `USUARIO_PERFIL`, perfil ativo e função 1284 habilitada em HTML5. O cadastro unificado
também consulta os membros ativos dos grupos. Enfermagem e Médica exigem vínculo a grupo; Visualização
é padrão para usuários elegíveis pela função e sem vínculo de grupo. Configure os papéis em Cadastros >
Equipe e Usuários; a aba Perfis continua independente.

Para habilitar a troca de perfil, execute nesta ordem:

1. `plataforma/tables/interface_ultimo_perfil_auditoria.sql`
2. `plataforma/packages/interface_perfil_sessao_pck.sql`
3. `auditoria/packages/interface_auditoria_usuario_pck.sql`

As tabelas e a view de configuração por usuário, assim como `interface_perfil_auditoria_config`,
precisam estar instaladas antes do package de sessão. A API de troca lista os perfis com papel ativo
ou todos os perfis elegíveis quando existe papel configurado para o usuário.
Usuários elegíveis sem vínculo de grupo recebem Visualização por padrão e também podem trocar de perfil.
Os scripts não alteram tabelas do core; o último perfil utilizado fica armazenado na tabela da
interface e é revalidado no login.

Para atualizar a busca nativa e expor o CD_PRESTADOR no filtro/tabela, com as tabelas de
configuração de perfis, classificações e grupos já instaladas, execute nesta ordem:

1. `auditoria/packages/interface_auditoria_pesquisas_pck.sql`
2. `auditoria/packages/interface_auditoria_consultas_pck.sql`
3. `auditoria/packages/interface_auditoria_busca_resultado_pck.sql`
4. `cadastros/packages/interface_cadastro_usuario_auditoria_pck.sql`
5. `auditoria/packages/interface_auditoria_busca_listagem_pck.sql`
6. `auditoria/procedures/interface_obter_tb_busca_listagem.sql`

A procedure pública mantém o nome e a assinatura usados pelo backend. O código do perfil ativo é
enviado como metadado interno da sessão, removido antes da chamada nativa. O status “Em etapa anterior
à auditoria técnica” é retornado apenas para Gestão; o papel é resolvido pelo usuário quando houver
configuração individual e, na ausência dela, pelo perfil ativo. A busca considera os grupos das classificações ativas no Tasy
e habilitadas na interface para o estabelecimento, aplicando também os filtros pelo papel do grupo.
O fluxo continua independente de
`INTERFACE_AUDITORIA_LISTAGEM_PCK`, pois carrega os dados pela rotina nativa do Tasy.
O autocomplete retorna CD_PRESTADOR. Na pesquisa, o package da interface resolve esse código para
PLS_PRESTADOR.NR_SEQUENCIA no estabelecimento da sessão e só então o envia à rotina nativa do Tasy.
O cursor também retorna CD_PRESTADOR para a tabela, sem expor NR_SEQUENCIA na interface.
No autocomplete de beneficiários, o package usa o índice existente `PESFISI_I9` quando há pelo menos
dez correspondências por prefixo; com menos correspondências, mantém a busca por trecho para não
restringir o que o usuário consegue localizar. A carteirinha é consultada depois do limite de dez,
aproveitando o índice existente `PLSSECA_I2`; nenhum índice do core foi criado.
Na listagem principal, a ordenação padrão e os critérios personalizados são executados no Oracle antes
da paginação; o cursor devolve a quantidade total como última coluna. As páginas seguintes reaproveitam
a transação materializada e não repetem a carga nativa do Tasy. Os critérios aceitos são validados pelo
backend e mapeados para expressões SQL permitidas, com valores vazios no fim e desempate estável pela
ordem padrão. A consulta calcula funções de exibição e subconsultas de carteirinha/código do prestador
somente para as linhas da página; os campos usados na ordenação continuam sendo calculados no conjunto
filtrado quando necessário.
As métricas persistidas distinguem pesquisa inicial, páginas e ordenação personalizada; a resposta HTTP
inclui `Server-Timing` para separar preparação da conexão, chamada ao Oracle, gravação do evento de
auditoria e duração total da rota.

Para habilitar a consulta de anexos da análise e das contas, compile
`auditoria/packages/interface_auditoria_anexos_pck.sql`. A package retorna os metadados e o caminho
Tasy do anexo para o backend buscar o conteúdo no serviço de arquivos. Não há criação ou alteração
de tabelas.

Para instalar as mensagens internas em um banco novo, execute nesta ordem:

1. `auditoria/tables/interface_mensagem_interna_aud.sql`
2. `auditoria/tables/interface_mensagem_interna_dest_aud.sql`
3. `auditoria/tables/interface_mensagem_interna_grupo_dest_aud.sql`
4. `auditoria/tables/interface_mensagem_interna_grupo_membro_aud.sql`
5. `auditoria/packages/interface_auditoria_mensagens_internas_pck.sql`
6. `auditoria/packages/interface_auditoria_mensagens_catalogos_pck.sql`

A tabela de destinatários mantém a fotografia individual de mensagens diretas e dos registros
anteriores a esta alteração. As duas tabelas de grupo registram cada grupo destinatário, seus
integrantes elegíveis no momento do envio e a primeira confirmação de leitura do grupo. Em ambientes
existentes, execute os dois arquivos de tabela novos e recompile a package; não é necessário recriar
as tabelas de mensagens existentes.

Para instalar a conferência opcional dos itens, execute os arquivos individuais nesta ordem, pela
raiz `database/`:

1. `auditoria/tables/interface_auditoria_item_check.sql`
2. `auditoria/packages/interface_auditoria_item_check_pck.sql`
3. `auditoria/procedures/interface_assumir_auditoria.sql`
4. `auditoria/procedures/interface_desvincular_auditoria.sql`
5. `auditoria/procedures/interface_desfazer_finalizacao_analise.sql`
6. `auditoria/procedures/interface_encaminhar_auditoria_grupo.sql`
7. `auditoria/procedures/interface_finalizar_analise_grupo.sql`
8. `auditoria/packages/interface_auditoria_acoes_pck.sql`

Para registrar e acompanhar pendências nos itens da análise, execute:

1. `auditoria/tables/interface_auditoria_pendencia.sql`
2. `auditoria/tables/interface_auditoria_pendencia_evento.sql`
3. `auditoria/packages/interface_auditoria_pendencias_pck.sql`
4. `auditoria/procedures/interface_assumir_auditoria.sql`
5. `auditoria/procedures/interface_desvincular_auditoria.sql`
6. `auditoria/procedures/interface_desfazer_finalizacao_analise.sql`
7. `auditoria/procedures/interface_encaminhar_auditoria_grupo.sql`
8. `auditoria/procedures/interface_finalizar_analise_grupo.sql`
9. `auditoria/packages/interface_auditoria_acoes_pck.sql`

O cadastro guarda título, texto, situação e autoria. O histórico imutável registra criação, edição,
resolução, reabertura e exclusão. Pendências resolvidas continuam visíveis e precisam ser reabertas
antes de editar ou excluir. O grupo de Enfermagem pode finalizar sua etapa com pendências abertas
para encaminhá-las ao grupo médico; os demais papéis precisam resolvê-las antes de finalizar.

A conferência é informativa, por análise e transação; itens de honorários ficam fora. Ela não
bloqueia a finalização. Glosas confirmadas marcam os itens automaticamente e a reversão remove essa
marcação. Para atualizar um banco existente, recompile nesta ordem:

1. `auditoria/packages/interface_auditoria_item_check_pck.sql`
2. `auditoria/procedures/interface_finalizar_analise_grupo.sql`
3. `auditoria/packages/interface_auditoria_acoes_pck.sql`

As regras de editabilidade, responsável atual, encaminhamento e decisão de acesso ficam em
`INTERFACE_AUDITORIA_VISIBILIDADE_PCK`. As validações da finalização e da associação procedimento/
material de pendências ficam nas packages `INTERFACE_AUDITORIA_ACOES_PCK` e
`INTERFACE_AUDITORIA_PENDENCIAS_PCK`. Ao atualizar um banco existente com esta revisão, recompile:

1. `auditoria/packages/interface_auditoria_pendencias_pck.sql`
2. `auditoria/packages/interface_auditoria_visibilidade_pck.sql`
3. `auditoria/packages/interface_auditoria_acoes_pck.sql`

Para habilitar o retorno da etapa médica ao mesmo grupo e auditor da etapa de Enfermagem anterior,
execute nesta ordem:

1. `auditoria/procedures/interface_retornar_analise_enfermagem.sql`
2. `auditoria/packages/interface_auditoria_visibilidade_pck.sql`
3. `auditoria/packages/interface_auditoria_acoes_pck.sql`

O parâmetro global `QUANTIDADE_GLOSA_INFORMADA` permite escolher entre informar quantidade
glosada e quantidade liberada. Na finalização de um grupo de Enfermagem, itens pendentes recebem a
decisão padrão oposta, com o motivo correspondente configurado na interface. A tela do item exibe
os dois valores e permite informar o selecionado. Para atualizar bancos existentes, recompile nesta
ordem:

1. `cadastros/packages/interface_configuracao_pck.sql`
2. `auditoria/packages/interface_auditoria_motivos_pck.sql`
3. `auditoria/packages/interface_auditoria_glosa_ocorrencias_pck.sql`
4. `auditoria/packages/interface_auditoria_glosas_itens_pck.sql`
5. `auditoria/packages/interface_auditoria_glosas_pck.sql` (fachada compatível)
6. `auditoria/procedures/interface_finalizar_analise_grupo.sql`

Para a aba Anexos de Cadastros > Ocorrências, recompile
`cadastros/packages/interface_cadastro_ocorrencia_pck.sql`. Para o retorno atualizado do tipo de
conta no relatório de intercâmbio, recompile `intercambio/packages/interface_intercambio_pck.sql`.

Para decisões e glosas da auditoria antecipada de guias, instale os objetos na seguinte ordem:

1. `auditoria/tables/interface_aud_guia_decisao.sql`
2. `auditoria/packages/interface_auditoria_autorizacoes_pck.sql`
3. `auditoria/procedures/interface_finalizar_analise_grupo.sql`
4. `auditoria/procedures/interface_desfazer_finalizacao_analise.sql`

As decisões da auditoria antecipada são persistidas nas três tabelas criadas pelo primeiro script.
O encerramento do grupo de enfermagem marca as decisões como finalizadas; desfazer a finalização
reabre os registros da mesma análise. A consulta da cobrança vincula a autorização pelo número da
guia e pelos identificadores de guia dos itens de `PLS_CONTA_PROC` e `PLS_CONTA_MAT`. A edição da
decisão copiada para a cobrança grava um registro de fluxo `C`, vinculado à análise antecipada de
origem, e mantém inalterada a decisão finalizada de fluxo `A`.

As consultas restantes de itens faturados, histórico de item, honorários e auditoria antecipada
também são centralizadas nas packages Oracle. Para atualizar bancos existentes, recompile:

1. `auditoria/packages/interface_auditoria_itens_pck.sql`
2. `auditoria/packages/interface_auditoria_honorarios_pck.sql`
3. `auditoria/packages/interface_auditoria_ocorrencias_pck.sql`
4. `auditoria/packages/interface_auditoria_autorizacoes_pck.sql`

Para persistir o estado dos lotes de decisão em Oracle e compartilhar o bloqueio de edição entre
workers e instâncias da API, instale nesta ordem:

1. `auditoria/tables/interface_auditoria_lote_decisao.sql`
2. `auditoria/packages/interface_auditoria_lote_decisao_pck.sql`
3. Recompile `auditoria/packages/interface_auditoria_glosas_pck.sql`, que inclui a decisão atômica
   de cada item do lote.

O registro guarda o progresso, contagens e amostras públicas de falha. Lotes ainda na
fila há mais de uma hora e execuções sem atualização há mais de 12 horas são marcados como falha;
resultados concluídos ou com falha são retidos por um dia. A ordem e a dependência entre itens pai e
participantes continuam coordenadas pela API; as regras de operação, quantidade, glosa TISS e
escrita da decisão de cada item ficam na package Oracle. O executor limita a concorrência por
processo, e o bloqueio de uma análise é compartilhado pelo Oracle.

Para validar os objetos em um banco de integração, execute o teste
`backend/tests/oracle/audit/test_oracle_billing_item_batch_progress_integration.py` selecionando a
conexão `OPS`; repita selecionando `OPS_Projetos` para conferir as duas bases.

## Critérios de auditoria e finalização gerencial

Para instalar o cadastro de critérios e a finalização por critério, execute nesta ordem:

1. `cadastros/tables/interface_criterio_auditoria.sql`
2. `cadastros/tables/interface_criterio_auditoria_procedimento.sql`
3. `cadastros/packages/interface_cadastro_criterio_auditoria_pck.sql`
4. Recompile `auditoria/packages/interface_auditoria_acoes_pck.sql`

Os critérios podem comparar valor calculado ou liberado (o valor glosado fica fora) ou combinar
procedimentos selecionados como qualquer um (OU) ou todos (E), considerando as contas da análise.
Critérios por procedimento já existentes recebem OU como padrão. O operador Entre inclui os dois limites.
A finalização considera somente grupos ainda não finalizados vinculados a classificações técnicas
ativas em Cadastros > Grupos. A ação gerencial ignora pendências abertas da interface; a liberação
automática segue a rotina comum e permanece limitada aos itens marcados `IE_PEND_GRUPO = 'S'` em
grupos configurados com papel Enfermagem.

## Finalização da Segunda Consulta

A ação INTERFACE_AUDITORIA_ACOES_PCK.FINALIZAR mantém o parâmetro ie_consistir_pendencias_p = S por padrão. A rota de decisão da Segunda Consulta envia N, permitido apenas para grupos configurados com o papel S. Isso dispensa as consistências nativas do Tasy nessa etapa para encaminhar a análise ao próximo grupo. As pendências próprias da interface continuam bloqueando a finalização. Aplicar a procedure e o package atualizados em OPS e OPS_Projetos.

Para acompanhar decisões em lote da Segunda Consulta entre processos da API, instale
`auditoria/tables/interface_aud_seg_cons_lote.sql` em OPS e OPS_Projetos. A tabela mantém uma
linha por análise, atualiza o progresso a cada guia e registra as falhas detalhadas por guia em
JSON. O histórico terminal é retido por um dia; lotes em execução não são removidos. Esse
armazenamento e seu executor são independentes do lote de itens faturados.
Se uma execução permanecer sem atualização por 12 horas, a consulta de progresso a marca como
interrompida e mantém os resultados parciais já gravados.
`INTERFACE_AUD_SEG_CONS_LOTE_PCK.EXECUTAR_ANALISE` controla no Oracle a sequência de aplicar a
decisão a cada guia, persistir a decisão da interface, acumular falhas, atualizar o progresso e
finalizar o grupo somente quando todas as guias forem processadas sem falha. O mesmo package registra
os lotes, controla estados e expiração, e fornece o progresso. O Python apenas agenda uma tarefa por
análise e traduz o resultado para o contrato HTTP.

### Situação dos itens e honorários

Crie `auditoria/views/interface_aud_item_situacao_v.sql` antes de compilar
`interface_auditoria_itens_pck.sql` e `interface_auditoria_honorarios_pck.sql`.

### Dependências dos pacotes de ocorrências e autorizações

- Compile `cadastros/packages/interface_cad_ocor_anexos_pck.sql` antes de `interface_cadastro_ocorrencia_pck.sql`.
- Compile `auditoria/packages/interface_aud_autor_estado_pck.sql` antes de `interface_auditoria_autorizacoes_pck.sql`.

### Motivos da Segunda Consulta

Compile `auditoria/packages/interface_aud_seg_cons_mot_pck.sql` depois de
`interface_auditoria_motivos_pck.sql` e antes de `interface_auditoria_glosas_itens_pck.sql`.

### Regras da busca e da ficha de Segunda Consulta

As regras de elegibilidade, comparação de intervalos, seleção de guias, histórico de atendimentos,
especialidades/cooperados, autorização da ficha, persistência da decisão e motivo padrão são
calculadas pelos packages Oracle. Para atualizar as bases existentes, compile os arquivos abaixo
em **OPS e OPS_Projetos**, na ordem indicada:

1. `auditoria/tables/interface_aud_seg_cons_decisao.sql` (se ainda não estiver instalada)
2. `auditoria/packages/interface_auditoria_motivos_pck.sql`
3. `auditoria/packages/interface_auditoria_prestador_pck.sql`
4. `auditoria/packages/interface_aud_seg_cons_hist_pck.sql`
5. `auditoria/packages/interface_aud_seg_cons_busca_pck.sql`
6. `auditoria/packages/interface_aud_seg_cons_dec_pck.sql`
7. `auditoria/packages/interface_aud_seg_cons_mot_pck.sql`
8. `auditoria/packages/interface_auditoria_itens_pck.sql`
9. `auditoria/packages/interface_auditoria_glosas_itens_pck.sql`
10. `auditoria/packages/interface_auditoria_glosas_pck.sql`
11. `auditoria/packages/interface_auditoria_acoes_pck.sql`
12. `auditoria/packages/interface_auditoria_acesso_pck.sql`
13. `auditoria/packages/interface_aud_seg_cons_lote_pck.sql`
14. `auditoria/packages/interface_auditoria_autorizacoes_pck.sql`
15. `auditoria/packages/interface_auditoria_ocorrencias_pck.sql`
16. `cadastros/packages/interface_cadastro_criterio_auditoria_pck.sql`

O serviço Python continua responsável por validar o formato da requisição, chamar os packages,
adaptar os cursores para o contrato HTTP, ordenar/paginar a resposta e acompanhar tarefas
assíncronas. A comparação das regras de negócio é responsabilidade do Oracle. As consultas SQL
executadas diretamente pela API, se existentes em outros domínios, não exigem compilação; somente
objetos Oracle alterados nesta lista precisam ser recompilados.


Para atualizar os predicados compartilhados de grupos técnicos e honorários, execute as views antes das packages dependentes, em OPS e OPS_Projetos:

1. `cadastros/views/interface_grupos_auditoria_tecnica_v.sql`
2. `auditoria/views/interface_procedimento_honorario_v.sql`
3. `cadastros/packages/interface_cadastro_criterio_auditoria_pck.sql`
4. `auditoria/packages/interface_auditoria_listagem_pck.sql`
5. `auditoria/packages/interface_auditoria_visibilidade_pck.sql`
6. `auditoria/packages/interface_auditoria_itens_pck.sql`
7. `auditoria/packages/interface_auditoria_honorarios_pck.sql`
8. `auditoria/packages/interface_auditoria_autorizacoes_pck.sql`

`INTERFACE_GRUPOS_AUDITORIA_TECNICA_V` concentra o vínculo do grupo ativo às classificações Tasy e à habilitação da interface; cada consulta pode aplicar filtros adicionais, como estabelecimento. `INTERFACE_PROCEDIMENTO_HONORARIO_V` centraliza o grupo de receita definido por `GRUPO_RECEITA_HONORARIOS`.
