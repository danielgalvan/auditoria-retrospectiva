# Logs da interface — eventos e regras

**Estado:** definição dos eventos/regras, persistência Oracle, serviço comum, instrumentação dos principais fluxos e consulta paginada na aba Logs implementados. A consulta é exclusiva para o papel Gestão e limitada ao estabelecimento e ambiente da sessão. O job de retenção segue desabilitado; os prazos abaixo ainda são propostas.

**Persistência Oracle:** tabela, sequência, índices, package e job foram criados no schema OPS_Projetos em 06/10/2026. A nova assinatura de consulta por ambiente deve ser compilada diretamente por `database/plataforma/packages/interface_log_eventos_pck.sql`. O job de retenção foi criado desabilitado enquanto os prazos propostos abaixo aguardam aprovação.

## Serviço comum do backend

O módulo `backend/app/services/observability/audit_event_logging.py` é a porta comum para gravar os eventos tipados na package Oracle `INTERFACE_LOG_EVENTOS_PCK.REGISTRAR_EVENTO`. Ele abre uma conexão curta e independente, confirma a transação do evento e não propaga falhas de gravação para a operação de negócio. Uma falha gera apenas uma mensagem genérica no log técnico, sem anexar a exceção bruta.

O serviço obtém usuário, perfil e estabelecimento somente da sessão mantida no backend. Gera UUID de operação no servidor; fluxos com mais de um evento podem usar o contexto `audit_operation()` para compartilhar o mesmo identificador. Não aceita UUID de correlação vindo diretamente do browser.

Categoria, resultado, origem, ação, método HTTP, códigos, duração e contagem são validados. Endpoint não recebe query string e IDs numéricos/UUIDs de caminho são generalizados. O JSON de detalhes aceita somente `changed_fields`, códigos técnicos permitidos, contagens, extensão e sistema de integração; campos desconhecidos invalidam a gravação. `error_summary` deve ser mensagem genérica fixa, não texto de exceção.

Os logs operacionais em memória permanecem separados para diagnóstico interno. A tela `/logs` lê somente os eventos persistidos pela package Oracle; o endpoint antigo de leitura/limpeza da fila em memória foi removido.

## Instrumentação dos fluxos (atividade 4)

Os routers registram eventos Oracle após a confirmação da operação de negócio. A gravação passa pelo serviço comum e não altera o resultado da operação caso a tabela/package de logs esteja temporariamente indisponível.

| Fluxo | Eventos instrumentados |
|---|---|
| Sessão e autenticação | `login_succeeded`, `login_failed`, `logout`, `session_expired`, `session_replaced`, `profile_changed` |
| Navegação e consulta relevante | `screen_opened` com códigos fixos permitidos pelo backend, `analysis_opened`, `audit_search_performed` |
| Ciclo da análise | `audit_assumed`, `audit_assumption_released`, `audit_forwarded`, `audit_finalized`, `audit_finalization_undone` |
| Itens e ocorrências | `occurrence_status_changed`, `item_glossed`, `item_released` |
| Mensagens | Criação, atualização, resposta, liberação, substituição, cancelamento e confirmação de leitura; somente sequências/códigos, sem o conteúdo textual |
| Anexos | Inclusão, exclusão, preview e solicitação de download; sem conteúdo, nome ou caminho do arquivo, registrando apenas a sequência e, quando disponível, a extensão |
| Cadastros e configuração | Alterações individuais/em lote em motivos, classificações, grupos e perfis; sem copiar descrições ou textos configurados |
| Relatório de intercâmbio e observações | Alteração de prestador, gravação/exclusão do relatório e inclusão/alteração/exclusão de observações; os textos livres não são persistidos no log |
| Falhas transversais da API | Respostas HTTP 403, 502 e demais 5xx são resumidas como acesso negado, falha de integração ou falha técnica, sem corpo de resposta nem exceção bruta |

O middleware cria um `operation_id` no servidor para cada request. Eventos explícitos e métricas de endpoint gerados durante o mesmo request reutilizam esse identificador; o browser não pode escolher ou sobrescrever o UUID. A navegação enviada pelo frontend contém apenas um código de tela de uma lista fechada, sem registrar URLs, parâmetros ou identificadores dinâmicos. Consultas automáticas usadas para compor a tela não geram, por si só, eventos de acesso.

As chamadas de autenticação registram tentativa concluída sem senha, bearer token, cookie ou nome informado pelo usuário. O evento de expiração só é escrito quando a API detecta a sessão vencida. Falhas de escrita na trilha são tratadas de modo isolado para preservar a operação principal.

**Limites atuais:** o visualizador consulta a package Oracle, aplica filtros e paginação e não oferece limpeza manual. Em banco existente, compile `database/plataforma/packages/interface_log_eventos_pck.sql` para atualizar a assinatura do filtro de ambiente. A definição final de retenção e a ativação do job de expurgo continuam pendentes.

## 1. Inventário do que existe

### Log operacional da aplicação

`backend/app/services/observability/application_logs.py` guarda eventos em uma fila em memória com limite de 500 entradas. O conteúdo desaparece em reinício e não é compartilhado entre processos. Categorias implementadas: `error`, `change`, `query`, `procedure` e `access`.

As chamadas encontradas estão concentradas em:

| Arquivo/fluxo | Eventos atuais |
|---|---|
| `audit_listing.py` | Consulta da lista de auditorias; filtros, quantidade e duração. |
| `audit_search.py` | Chamada à procedure de pesquisa e resultado da pesquisa; parâmetros e contexto Oracle. |
| `billing_items.py` | Consulta de itens e falhas ao carregar itens. |
| `audit_account.py` | Beneficiário não encontrado. |
| `audit_history.py` | Guias anteriores não encontradas. |

Na trilha operacional em memória não foram encontradas chamadas efetivas com as categorias `change` ou `access`, apesar de existirem no tipo e na tela. Os novos eventos de negócio/acesso vão para Oracle e ainda não alimentam essa tela.

### Métricas

`interface_metrica_endpoint` persiste métricas de alguns endpoints e o job Oracle atual retém 10 dias. Essa tabela mede volume/duração/erro agregado por endpoint; não constitui um histórico de ações de cada usuário.

### Logs de mensagens Tasy

O pacote de mensagens consulta os registros nativos de transmissão do Tasy. Devem continuar como histórico próprio, acessível pela tela de mensagens. O novo log poderá registrar que alguém consultou ou executou uma ação na mensagem, mas não duplicará todo o payload/transporte do Tasy.

### Acesso e lacunas relevantes

- A rota `/logs` exige sessão e bloqueia no backend qualquer papel diferente de Gestão.
- O link Logs aparece na sidebar somente para o papel Gestão; a validação no backend continua sendo a proteção efetiva.
- A API não expõe mais endpoints para listar ou limpar logs em memória.
- A trilha operacional em memória ainda inclui parâmetros de busca, detalhes livres, erros e nomes de procedures; ela não tem a allowlist do serviço de eventos Oracle.
- O backend agora gera `operation_id` para relacionar eventos Oracle e métricas da mesma request. Esse identificador não é propagado do browser até o Tasy.
- `login_failed` é registrado na trilha Oracle sem username informado no formulário. Login e senha não são copiados para o evento.

## 2. Vocabulário proposto

Usar códigos estáveis em `snake_case`; os rótulos traduzidos pertencem à interface. Categorias propostas:

| Código | Uso |
|---|---|
| `ACCESS` | Autenticação, navegação relevante, abertura de recurso e negativa de acesso. |
| `CHANGE` | Comando de negócio que altera dados ou estado. |
| `INTEGRATION` | Etapa ou resultado de integração com Oracle, Tasy ou storage. |
| `ERROR` | Falha técnica ou funcional que precisa de diagnóstico. |
| `PERFORMANCE` | Duração/resultados técnicos. Preferir a tabela atual de métricas para agregados, associando-a ao identificador da operação quando possível. |

Categorias atuais `query` e `procedure` não serão ações de auditoria por si só. Para não registrar atividade excessiva, as consultas automáticas de montagem de página ficam fora do log de acesso. Se uma pesquisa ou leitura for relevante para auditoria, registrar um evento de produto com ação e recurso claros.

### Catálogo inicial de eventos

| Ação | Categoria | Quando registrar |
|---|---|---|
| `login_succeeded`, `login_failed` | `ACCESS` | Uma vez por tentativa concluída; nunca incluir senha ou token. |
| `logout`, `session_expired`, `session_replaced` | `ACCESS` | Encerramento explícito, expiração detectada e substituição após novo login válido. |
| `profile_changed` | `ACCESS` | Troca confirmada, com perfil anterior e novo. |
| `screen_opened` | `ACCESS` | Entrada em tela principal após navegação explícita; não em re-render nem polling. |
| `analysis_opened` | `ACCESS` | Abertura confirmada de uma análise, com seu identificador. |
| `audit_search_performed` | `ACCESS` | Pesquisa concluída; somente duração e quantidade de resultados, sem filtros. |
| `access_denied` | `ACCESS` | Operação bloqueada por autorização ou editabilidade. |
| `attachment_previewed`, `attachment_download_requested` | `ACCESS` | Backend entregou conteúdo de preview ou resposta de download. Não afirmar que o navegador salvou/usuário leu. |
| `audit_assumed`, `audit_forwarded`, `audit_finalized` | `CHANGE` | Comando confirmado pelo sistema/Tasy. |
| `audit_assumption_released`, `audit_finalization_undone` | `CHANGE` | Desvinculação ou desfazimento confirmado. |
| `provider_changed` | `CHANGE` | Alteração confirmada; registrar código anterior/novo, sem dados desnecessários do prestador. |
| `item_glossed`, `item_released` | `CHANGE` | Resultado financeiro confirmado; registrar conta/item, motivo e valores financeiros alterados permitidos. |
| `message_created`, `message_updated`, `message_response_created`, `message_released`, `message_replaced`, `message_cancelled`, `message_read_confirmed` | `CHANGE` | Ação confirmada; referenciar sequência da mensagem. Payload textual não é copiado por padrão. |
| `attachment_added`, `attachment_deleted` | `CHANGE` | Inclusão/exclusão confirmada no painel do Tasy. Para falhas HTTP 5xx, o middleware registra evento técnico genérico; ainda não há evento explícito de resultado parcial de storage. |
| `catalog_record_changed`, `catalog_bulk_changed` | `CHANGE` | Cadastro confirmado; códigos dos registros e campos alterados, sem texto livre por padrão. |
| `occurrence_status_changed` | `CHANGE` | Ativação/inativação confirmada de ocorrência. |
| `audit_observation_created/updated/deleted`, `account_observation_created/updated/deleted` | `CHANGE` | Operação confirmada; não copiar o texto da observação. |
| `interchange_report_saved`, `interchange_report_deleted` | `CHANGE` | Gravação/exclusão confirmada do relatório de intercâmbio. |
| `integration_succeeded`, `integration_failed`, `integration_partial` | `INTEGRATION` | Uma etapa de Oracle/Tasy/storage, ligada à operação que a iniciou. |
| `operation_failed` | `ERROR` | Falha com impacto funcional, fora das respostas esperadas de validação. |

Na instrumentação atual, respostas 502 geram `integration_failed` genérico no middleware; ações de negócio bem-sucedidas são registradas como `CHANGE`. Ainda não há um evento `integration_succeeded` por chamada individual nem um evento tipado de resultado parcial de storage.

Não registrar acessos para cada endpoint de leitura usado para compor uma mesma página. Um evento de navegação representa a intenção do usuário; evento de alteração é confirmado pelo backend após conhecer o resultado real.

## 3. Contrato comum proposto

Campos de topo, tipados e indexáveis:

| Campo | Obrigatório | Regra |
|---|---|---|
| `event_id` | Sim | Identificador único do registro. |
| `operation_id` | Sim | UUID de correlação compartilhado nas etapas da operação. Gerado/validado pelo backend; não confiar cegamente em valor enviado pelo browser. |
| `occurred_at` | Sim | Data/hora do Oracle (`SYSTIMESTAMP`) para padronizar a ordenação. |
| `category`, `action`, `outcome` | Sim | Vocabulário controlado. Resultados: `STARTED`, `SUCCEEDED`, `FAILED`, `PARTIAL`, `DENIED`. Evitar `STARTED` isolado quando não houver evento terminal relacionado. |
| `actor_username` | Condicional | Usuário da sessão para ação autenticada. Em falha pré-autenticação, registrar somente identificador de usuário informado se a política aprovar. |
| `profile_code`, `establishment_code`, `environment_code` | Condicional | Contexto obtido da sessão/configuração do servidor. |
| `resource_type`, `resource_id` | Recomendado | Tipo e identificador técnico, por exemplo `analysis/9885`, `account/13528`, `attachment/51`. |
| `source` | Sim | `frontend`, `backend`, `oracle`, `tasy` ou `storage`. |
| `http_method`, `http_status`, `duration_ms` | Quando aplicável | Dados técnicos normalizados; endpoint sem query string/token. |
| `error_code`, `error_stage`, `error_summary` | Em erro | Código/etapa e mensagem saneada com tamanho limitado. Sem traceback completo na trilha de negócio. |
| `details` | Opcional | Documento JSON de esquema por evento, validado contra allowlist e com tamanho máximo definido na implementação. |

Usuário, perfil e estabelecimento devem vir do backend/sessão autenticada. O nome legível poderá ser resolvido na consulta; não precisa ser copiado em todo evento. Não gravar identificador bruto do cookie da sessão.

## 4. Política de dados proposta

### Permitido por padrão

- Códigos técnicos de usuário, perfil, estabelecimento, análise, conta, item, mensagem e anexo.
- Ação, resultado, etapas, duração, código HTTP/Oracle/Tasy saneado.
- Código do motivo selecionado, quantidades/valores necessários para explicar uma alteração e contagem de resultados.
- Nomes de arquivo apenas se aprovados na política; preferir sequência e extensão, pois nomes podem conter dados pessoais.

### Não registrar

- Senhas, bearer tokens, cookies, IDs de sessão, cabeçalhos de autorização/CSRF.
- Bytes, URL de storage assinada ou conteúdo de anexos.
- SQL montado com binds, objetos de sessão completos ou payload integral de request/response.
- Texto integral de parecer, observação, mensagem ou justificativa por padrão.
- Dados de beneficiário/paciente, documento, CID ou conteúdo clínico em parâmetros livres.

Para alteração de texto, registrar por padrão que o campo mudou, tamanho e, se aprovado, hash não reversível; não guardar o valor anterior/novo integralmente. A necessidade de auditar conteúdo específico requer decisão explícita de acesso, retenção e proteção.

Os logs operacionais atuais incluem parâmetros livres, `str(error)` e contexto de procedures. Antes da persistência, esses campos precisam ser substituídos por evento tipado/allowlist; não migrar a estrutura livre diretamente para Oracle.

## 5. Consulta e autorização

- A consulta é verificada no backend em cada chamada e permitida somente quando o papel ativo na sessão é `Gestão`. A sidebar oculta o link para os demais papéis, mas não é usada como controle de segurança.
- Não foi criado privilégio Oracle separado `LOGS_READ`/`LOGS_ADMIN`; a autorização utiliza a classificação de papel já mantida na sessão.
- Administradores operacionais podem gerir retenção, mas acesso/expurgo também deve ser registrado.
- A package restringe as linhas pelo ambiente configurado no backend e pelo estabelecimento da sessão. Não há filtro de tela que amplie esses escopos.
- A consulta é paginada e filtrável por período, usuário, perfil, categoria, ação, resultado, tipo/identificador de recurso e `operation_id`.
- O endpoint responde no formato `{ items, total, offset, limit }`, com até 100 eventos por chamada. A tela usa páginas de 50 e períodos máximos de 366 dias.
- A ação de limpeza manual foi retirada. O expurgo continua responsabilidade do job Oracle, que permanece desabilitado até a aprovação da retenção.

**Decisão aplicada nesta fase:** papel Gestão pode consultar. Se a organização quiser uma permissão mais restrita ou escopo ampliado, a autorização do backend precisará migrar para um privilégio dedicado.

## 6. Retenção proposta

Separar prazos por propósito em vez de aplicar os 10 dias de métricas a todo histórico:

| Registro | Proposta inicial | Observação |
|---|---:|---|
| Acesso e alteração | 180 dias | Prazo operacional inicial, sujeito à política institucional de auditoria/privacidade. |
| Integração e erro detalhado | 30 dias | Reduz exposição e volume; sumarização pode permanecer por mais tempo. |
| Métricas agregadas atuais | Manter 10 dias | Já é a retenção configurada no job existente. |

Expurgo automático por lote, monitorado e sem exclusão manual ampla pela interface. Se existir política institucional ou normativa com outro prazo, ela prevalece.

**Decisão pendente:** aprovar os prazos e se dados de acesso/alteração precisam de retenção maior para auditoria formal.

## Decisões para fechar antes da próxima fase

1. Aprovar/ajustar os prazos sugeridos: 180 dias, 30 dias e os atuais 10 dias de métricas.
2. Confirmar que textos de parecer/mensagem não serão guardados integralmente (proposta: sim, exceto campos aprovados depois).
3. `screen_opened` cobre telas principais; diálogos e subabas não geram eventos. Preview/download de anexo e abertura de análise têm ações próprias.
4. Login negado não armazena username nem endereço IP. Alterar essa política exige decisão explícita de privacidade.
