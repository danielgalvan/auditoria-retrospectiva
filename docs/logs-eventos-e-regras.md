# Logs da interface — eventos e regras

**Estado:** definição dos eventos/regras, persistência Oracle e serviço comum do backend implementados. A instrumentação dos fluxos, a autorização de consulta e a ativação do job de retenção continuam pendentes. Os prazos e decisões ainda abertos abaixo seguem como propostas.

**Persistência Oracle:** tabela, sequência, índices, package e job foram criados no schema OPS_Projetos em 06/10/2026. Package e body estão válidos. O job de retenção foi criado desabilitado enquanto os prazos propostos abaixo aguardam aprovação.

## Serviço comum do backend

O módulo `backend/app/services/audit_event_logging.py` é a porta comum para gravar os eventos tipados na package Oracle `INTERFACE_LOG_EVENTOS_PCK.REGISTRAR_EVENTO`. Ele abre uma conexão curta e independente, confirma a transação do evento e não propaga falhas de gravação para a operação de negócio. Uma falha gera apenas uma mensagem genérica no log técnico, sem anexar a exceção bruta.

O serviço obtém usuário, perfil e estabelecimento somente da sessão mantida no backend. Gera UUID de operação no servidor; fluxos com mais de um evento podem usar o contexto `audit_operation()` para compartilhar o mesmo identificador. Não aceita UUID de correlação vindo diretamente do browser.

Categoria, resultado, origem, ação, método HTTP, códigos, duração e contagem são validados. Endpoint não recebe query string e IDs numéricos/UUIDs de caminho são generalizados. O JSON de detalhes aceita somente `changed_fields`, códigos técnicos permitidos, contagens, extensão e sistema de integração; campos desconhecidos invalidam a gravação. `error_summary` deve ser mensagem genérica fixa, não texto de exceção.

O módulo é infraestrutura reutilizável; ainda não foi conectado aos fluxos de login, navegação, alteração ou integração. A trilha Oracle não recebe eventos até essas chamadas serem adicionadas nas próximas atividades. Os logs operacionais em memória permanecem separados por enquanto.

## 1. Inventário do que existe

### Log operacional da aplicação

`backend/app/services/application_logs.py` guarda eventos em uma fila em memória com limite de 500 entradas. O conteúdo desaparece em reinício e não é compartilhado entre processos. Categorias implementadas: `error`, `change`, `query`, `procedure` e `access`.

As chamadas encontradas estão concentradas em:

| Arquivo/fluxo | Eventos atuais |
|---|---|
| `audit_listing.py` | Consulta da lista de auditorias; filtros, quantidade e duração. |
| `audit_search.py` | Chamada à procedure de pesquisa e resultado da pesquisa; parâmetros e contexto Oracle. |
| `billing_items.py` | Consulta de itens e falhas ao carregar itens. |
| `audit_account.py` | Beneficiário não encontrado. |
| `audit_history.py` | Guias anteriores não encontradas. |

Não foram encontradas chamadas efetivas com as categorias `change` ou `access`, apesar de existirem no tipo e na tela.

### Métricas

`interface_metrica_endpoint` persiste métricas de alguns endpoints e o job Oracle atual retém 10 dias. Essa tabela mede volume/duração/erro agregado por endpoint; não constitui um histórico de ações de cada usuário.

### Logs de mensagens Tasy

O pacote de mensagens consulta os registros nativos de transmissão do Tasy. Devem continuar como histórico próprio, acessível pela tela de mensagens. O novo log poderá registrar que alguém consultou ou executou uma ação na mensagem, mas não duplicará todo o payload/transporte do Tasy.

### Acesso e lacunas relevantes

- A rota `/logs` exige uma sessão, mas a autorização atual não verifica um privilégio específico de leitura de logs.
- O link Logs da sidebar é mostrado a toda sessão autenticada.
- Existe endpoint DELETE para limpar logs em memória.
- Eventos atuais incluem detalhes livres, parâmetros de busca, erros e nomes de procedures. Não há sanitização genérica que garanta a remoção de dados clínicos, credenciais ou conteúdo sensível.
- Não há identificador comum para relacionar frontend, backend, Oracle e Tasy.
- Login rejeitado não é registrado hoje; falhas que ocorrem antes da sessão autenticada precisam de caminho próprio.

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
| `access_denied` | `ACCESS` | Operação bloqueada por autorização ou editabilidade. |
| `attachment_previewed`, `attachment_download_requested` | `ACCESS` | Backend entregou conteúdo de preview ou resposta de download. Não afirmar que o navegador salvou/usuário leu. |
| `audit_assumed`, `audit_forwarded`, `audit_finalized` | `CHANGE` | Comando confirmado pelo sistema/Tasy. |
| `provider_changed` | `CHANGE` | Alteração confirmada; registrar código anterior/novo, sem dados desnecessários do prestador. |
| `item_glossed`, `item_released` | `CHANGE` | Resultado financeiro confirmado; registrar conta/item, motivo e valores financeiros alterados permitidos. |
| `message_created`, `message_updated`, `message_released`, `message_replaced`, `message_cancelled`, `message_read_confirmed` | `CHANGE` | Ação confirmada; referenciar sequência da mensagem. Payload textual não é copiado por padrão. |
| `attachment_added`, `attachment_deleted` | `CHANGE` | Vínculo e operação no storage confirmados; resultado parcial recebe `PARTIAL`/`FAILED`. |
| `catalog_record_changed`, `catalog_bulk_changed` | `CHANGE` | Cadastro confirmado; códigos dos registros e campos alterados, sem texto livre por padrão. |
| `integration_succeeded`, `integration_failed`, `integration_partial` | `INTEGRATION` | Uma etapa de Oracle/Tasy/storage, ligada à operação que a iniciou. |
| `operation_failed` | `ERROR` | Falha com impacto funcional, fora das respostas esperadas de validação. |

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

## 5. Consulta e autorização propostas

- Criar privilégio explícito `LOGS_READ`/`LOGS_ADMIN`, verificado no backend em cada endpoint.
- Recomendação inicial: consulta somente para perfis com papel `Gestão` que recebam a permissão; limpeza manual não deve existir na tela.
- Administradores operacionais podem gerir retenção, mas acesso/expurgo também deve ser registrado.
- Restringir linhas por ambiente e estabelecimento da sessão; permitir escopo ampliado só com permissão explícita.
- A sidebar pode ocultar o link sem permissão, porém isso é apenas apresentação; API e rota devem proteger o acesso diretamente.
- Consultas devem ser paginadas e filtráveis por período, usuário, perfil, categoria, ação, resultado, recurso e `operation_id`.

**Decisão pendente:** quais perfis reais recebem a permissão. A sidebar atual mostra Logs para todos os autenticados, então este será um comportamento novo.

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

1. Perfis autorizados à consulta (proposta: papel Gestão + permissão dedicada).
2. Aprovar/ajustar os prazos sugeridos: 180 dias, 30 dias e os atuais 10 dias de métricas.
3. Confirmar que textos de parecer/mensagem não serão guardados integralmente (proposta: sim, exceto campos aprovados depois).
4. Definir se `screen_opened` inclui diálogos/subabas (proposta: somente telas principais e abertura de análise/anexo).
5. Aprovar se o username informado em login negado pode ser registrado e se endereço IP é necessário (proposta: username normalizado, sem senha; IP não armazenado inicialmente).
