# Auditoria Retrospectiva

Aplicação web para gerenciamento e consulta de **Auditorias Técnicas**.

## Tecnologias

* React e Vite
* JavaScript / JSX
* Node.js e npm
* Python, FastAPI e Uvicorn
* Git
* Oracle Database

## Estado atual

O frontend e a API consultam o Oracle para os dados exibidos nas telas. As
regras que dependem diretamente dos dados e do estado Tasy ficam nas packages de
interface, organizadas por domínio em `database/`. Quando um resumo ou cálculo
simples for mais eficiente ou fácil de manter no backend, ele deve ficar em um
módulo de domínio específico em `backend/app/services/`, fora das rotas e da
camada de transporte. Por exemplo, `second_consultation_rules.py` concentra o
resumo do menor intervalo exibido; o Oracle continua responsável por localizar
e classificar as guias e calcular os totalizadores. O backend também cuida de
autenticação, conexão, mapeamento do cursor, resposta HTTP e transporte de
arquivos no storage do Tasy.

A busca de auditorias e a listagem usam as packages de listagem/pesquisa. A
carga detalhada das contas usa a transação materializada em
`W_PLS_ANALISE_ITEM`: linhas `C` estruturam **Itens faturados** e linhas `IC`
alimentam **Conta geral** e as abas de itens. Os anexos do cadastro de ocorrências
também são consultados pela package `INTERFACE_CADASTRO_OCORRENCIA_PCK`.

---

## Pré-requisitos

| Tecnologia | Versão mínima | Recomendada |
| --- | ---: | --- |
| Node.js | 22.x | 24.x LTS |
| npm | 10.x | Versão incluída no Node.js |
| Python | 3.12 | 3.12.x |
| Git | 2.40+ | Versão atual |

Verifique as versões no PowerShell:

```powershell
node --version
npm --version
python --version
git --version
```

## Estrutura principal

```text
auditoria-retrospectiva/
├── backend/
│   ├── app/
│   │   ├── database/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── main.py
│   ├── requirements.txt
│   └── requirements-dev.txt
├── frontend/
│   ├── src/
│   └── package.json
├── start.ps1
├── start.sh
└── README.md
```

> A pasta `backend/.venv` é criada localmente e não deve ser versionada.

## Configuração inicial

Clone o repositório e entre na pasta do projeto:

```powershell
git clone https://github.com/danielgalvan/auditoria-retrospectiva.git
cd auditoria-retrospectiva
```

Instale as dependências do frontend:

```powershell
cd frontend
npm install
cd ..
```

Crie e configure o ambiente virtual do backend:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
cd ..
```

Antes de executar a API, crie a configuração local do Oracle conforme a seção
**Conexão com Oracle Database** abaixo.

## Executar localmente

No PowerShell:

```powershell
.\start.ps1
```

Em Bash ou Git Bash:

```bash
./start.sh
```

Os scripts iniciam o frontend React/Vite e o backend FastAPI. A sessão expira
após 12 horas de inatividade; para alterar esse prazo, defina
`SESSION_IDLE_TIMEOUT_SECONDS` antes de iniciar o backend. A API restaura o
contexto WebSuite do usuário e do estabelecimento em cada conexão Oracle.

As conexões Oracle são reutilizadas por pool, separado por datasource. Os limites
podem ser ajustados com `ORACLE_POOL_MIN`, `ORACLE_POOL_MAX`,
`ORACLE_POOL_INCREMENT`, `ORACLE_POOL_TIMEOUT_SECONDS` e
`ORACLE_POOL_PING_INTERVAL_SECONDS` no ambiente do backend. O contexto WebSuite
continua sendo restaurado a cada conexão adquirida, isolando usuário, perfil e
estabelecimento entre requisições.

## Métricas de desempenho

Os scripts `database/plataforma/tables/interface_metrica_endpoint.sql` e
`database/plataforma/packages/interface_metrica_endpoint_pck.sql` criam o repositório
Oracle de métricas sem dados pessoais e suas operações de gravação e consulta. A
API registra duração, quantidade de resultados e falhas das rotas de pesquisa e
itens faturados. Consulte o resumo
por endpoint em `GET /metrics/endpoints?connection=...&hours=24`, que retorna
contagem, média, p95, p99 e erros.

A gravação usa uma conexão Oracle exclusiva e é agendada após a resposta: ela
não confirma, não interfere na transação de negócio e não acrescenta uma ida ao
Oracle à latência percebida pelo usuário. Para reter 10 dias, o DBA deve executar
uma única vez `database/plataforma/jobs/interface_metrica_endpoint_retention.sql`; o
script cria o job diário `INTERFACE_METRICA_ENDPOINT_RETENTION`.

Também é possível iniciar os serviços separadamente.

Frontend:

```powershell
cd frontend
npm run dev
```

Backend:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python run.py
```

Para executar localmente as verificações do frontend com a meta interna de cobertura:

```powershell
cd frontend
npm run lint
npm run format:check
npx vitest run --coverage --pool=forks --maxWorkers=1 --no-file-parallelism
npm audit --audit-level=high
npm run build
```

Para executar localmente as verificações do backend com a meta interna de cobertura:

```powershell
cd backend
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m pip_audit -r requirements-dev.txt
.\.venv\Scripts\python.exe -m compileall -q app
.\.venv\Scripts\python.exe -c "from app.main import app; assert app"
.\.venv\Scripts\python.exe -c "from app.services.audit.items.account_cid_data import get_account_cid; from app.services.audit.workflow.responsible_groups_data import get_responsible_groups; assert callable(get_account_cid); assert callable(get_responsible_groups)"
.\.venv\Scripts\python.exe -m pytest -q --skip-oracle-integration --cov=app --cov-report=term-missing --cov-fail-under=90
```

Para executar apenas os testes unitários, sem conexão Oracle:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q --skip-oracle-integration
```

## URLs

| Serviço | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5174 |
| Swagger | http://localhost:5174/docs |

## Publicação em servidor interno

A aplicação está preparada para ser disponibilizada por um DNS interno, como `https://auditoria-retrospectiva.unimedcuritiba.com.br`. Os usuários acessam somente esse endereço pelo navegador, na rede interna ou VPN.

```text
Navegador → https://<dns-interno>/ → IIS, Nginx ou equivalente
                                      ├─ frontend/dist
                                      └─ /api/* → FastAPI em 127.0.0.1:5174
```

### Pré-requisitos do servidor

- DNS interno apontando para o IP do servidor e certificado HTTPS para esse DNS.
- IIS, Nginx ou equivalente com suporte a arquivos estáticos, SPA e proxy reverso.
- Python e Node.js instalados. O Node.js é necessário para gerar o build; depois o servidor web entrega os arquivos estáticos.

### 1. Preparar a aplicação

No diretório do projeto no servidor, instale as dependências e gere o frontend:

```powershell
cd frontend
npm ci
npm run build

cd ..\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

O build usa `frontend/.env.production`, que define `VITE_API_URL=/api`. Assim, o navegador chama a API pelo mesmo DNS e a porta da API não é exposta.

### 2. Configurar e iniciar a API

Defina estas variáveis no serviço do Windows ou no ambiente do processo da API:

```text
APP_ENV=production
APP_HOST=127.0.0.1
APP_PORT=5174
APP_RELOAD=false
SESSION_IDLE_TIMEOUT_SECONDS=43200
ALLOWED_ORIGINS=https://auditoria-retrospectiva.unimedcuritiba.com.br
```

Substitua o domínio de exemplo pelo DNS efetivamente criado. Para mais de uma origem autorizada, separe os valores por vírgula. O arquivo `backend/.env.example` é apenas referência: a aplicação não carrega `.env` automaticamente; configure as variáveis no serviço/servidor.

O processo deve ser executado com:

```powershell
cd backend
.\.venv\Scripts\python.exe run.py
```

Cadastre esse comando como serviço do Windows, tarefa de inicialização ou gerenciador de processos equivalente para que a API volte a subir após reinicializações.

### 3. Configurar o servidor web

Configure o IIS, Nginx ou equivalente para:

- Servir `frontend/dist` como raiz do site.
- Aplicar fallback de SPA: rotas que não sejam arquivos nem iniciem por `/api` devem entregar `index.html`.
- Encaminhar `https://<dns-interno>/api/<rota>` para `http://127.0.0.1:5174/<rota>`, removendo o prefixo `/api`.
- Encaminhar os cabeçalhos de host e protocolo (`X-Forwarded-Host` e `X-Forwarded-Proto`).
- Expor apenas HTTPS para a rede. A porta `5174` deve aceitar conexões somente do próprio servidor.

| Acesso público | Destino interno |
| --- | --- |
| `https://<dns-interno>/` | arquivos de `frontend/dist` |
| `https://<dns-interno>/api/auth/login` | `http://127.0.0.1:5174/auth/login` |
| `https://<dns-interno>/api/audits` | `http://127.0.0.1:5174/audits` |

Valide pelo navegador em `https://<dns-interno>/`. Para diagnóstico, a documentação estará em `https://<dns-interno>/api/docs` quando o proxy remover corretamente o prefixo `/api`.

### Teste temporário pela rede usando seu computador

Para validar com outro computador antes da infraestrutura definitiva, prefira configurar o mesmo proxy reverso localmente. Se for necessário testar diretamente, obtenha o IP do computador-servidor e execute:

```powershell
# Terminal do backend
cd backend
$env:APP_ENV = "development"
$env:APP_HOST = "0.0.0.0"
$env:APP_PORT = "5174"
$env:APP_RELOAD = "true"
$env:ALLOWED_ORIGINS = "http://<IP_DO_SERVIDOR>:5173"
.\.venv\Scripts\python.exe run.py

# Outro terminal, para o frontend
cd frontend
$env:VITE_API_URL = "http://<IP_DO_SERVIDOR>:5174"
npm run dev -- --host 0.0.0.0
```

O acesso será `http://<IP_DO_SERVIDOR>:5173`. Esse modo é apenas para teste: não oferece HTTPS e expõe portas de desenvolvimento na rede. O `localhost` continua funcionando normalmente quando iniciado sem essas variáveis.

## Rotas da interface

| Tela | Rota |
| --- | --- |
| Login | `/login` |
| Lista de auditorias | `/` |
| Auditorias Segunda Consulta | `/auditorias/segunda-consulta` |
| Detalhe da auditoria | `/audits/:auditNumber` |
| Histórico | `/audits/:auditNumber/history` |
| Auditoria por conta | `/audits/:auditNumber/audit` |
| Relatório de intercâmbio | `/audits/:auditNumber/interchange-report` |
| Mensagens entre operadoras | `/audits/:auditNumber/messages` |
| Mensagens internas | `/analyses/:analysisSequence/internal-messages` |
| Logs (Gestão) | `/logs` |
| Troca de perfil | `/trocar-perfil` |
| Cadastros (Gestão) | `/cadastros/grupos`, `/cadastros/perfis`, `/cadastros/equipe-usuarios`, `/cadastros/motivos-glosa`, `/cadastros/motivos-glosa-tiss`, `/cadastros/motivos-liberacao`, `/cadastros/ocorrencias`, `/cadastros/criterios-auditoria` e `/cadastros/configuracoes` |

Exemplo: `http://localhost:5173/audits/123/audit`.

## API de auditorias

A referência completa e atualizada dos endpoints está disponível no Swagger:
`http://localhost:5174/docs`.

As rotas exigem sessão autenticada. A principal para a listagem é
`POST /audits/search`, que recebe os filtros da tela **Auditar**, executa a
rotina nativa do Tasy e retorna somente os registros da transação criada.
Os resultados são ordenados por número da análise em ordem decrescente.
`POST /audits/second-consultation/search` utiliza o papel de grupo configurado
para segunda consulta, inclusive em análises já encaminhadas a outro grupo ou
finalizadas. O período informado corresponde à data do atendimento da conta;
o filtro por prestador é opcional. Para cada guia, são considerados todos os
atendimentos anteriores do mesmo beneficiário e prestador, independentemente do
tipo de guia. O comparador de dias seleciona a guia quando qualquer intervalo
corresponde ao filtro, antes da paginação. A resposta inclui os totais de guias
selecionadas e não selecionadas e informa separadamente contas sem dados
suficientes para identificar a guia.
Na tela de Segunda Consulta, os resultados são agrupados por prestador e, ao
expandir, por cooperado executante de cada conta, com suas guias selecionadas.
Contas sem vínculo identificado ou com vínculo ambíguo são apresentadas com
essa indicação, sem atribuir um cooperado presumido. A paginação é por
prestador, mantendo suas guias no mesmo grupo.
Cada guia apresenta autorização, data de atendimento e beneficiário da conta,
além dos intervalos em dias e da opção de consultar o histórico. A ação
Auditar abre a análise no fluxo existente.

Os demais endpoints atendem aos dados da auditoria, beneficiário, lote, itens
faturados, histórico, relatório de intercâmbio, CID, autorizações, observações,
mensagens internas e entre operadoras, pendências dos itens, motivos de
glosa/liberação e anexos da análise. As pendências podem ser consultadas,
criadas, editadas, resolvidas, reabertas e excluídas enquanto a auditoria estiver
em andamento por `GET`/`POST /audits/{audit_number}/pending-issues`,
`PUT`/`DELETE /audits/{audit_number}/pending-issues/{issue_id}` e
`PATCH /audits/{audit_number}/pending-issues/{issue_id}/resolution`. Anexos podem
ser incluídos, visualizados (imagens e PDF), baixados e excluídos.
O cadastro **Médico Intercâmbio** habilita, por configuração Oracle da interface,
quais médicos do Tasy aparecem na lista do relatório.

O endpoint `GET /audits/{audit_number}/access-data?connection={connection}`
retorna o log por auditor, o resumo de tempos por grupo e os tempos totais de
análise e visualização. A consulta é exclusiva para usuários com papel **Gestão**.

### Itens faturados e autorização

A carga de **Itens faturados** chama a procedure Tasy
`PLS_ATUALIZA_TELA_ANALISE_CTA`, que materializa a transação de trabalho em
`W_PLS_ANALISE_ITEM`. A grid apresenta os dados da conta e da guia. O endpoint
`GET /audits/:auditNumber/authorizations` retorna todas as autorizações da
análise, sem restringir a consulta à conta selecionada.

### Abas de itens da conta

As abas **Conta geral**, **Guias**, **Procedimentos**, **Pacotes**,
**Diárias**, **Taxas**, **Materiais**, **Medicamentos**, **OPME** e **Gases**
consomem os itens `IC` da transação ativa e os agrupam por conta. A aba
**Guias** carrega todas as guias da análise, independentemente da conta
selecionada. O rodapé calcula os totais da aba atualmente exibida.

A aba **Honorários** consulta todos os honorários da análise na transação ativa,
sem limitar os resultados à conta selecionada. Ela mostra o procedimento,
prestador executor, grau de participação (`DS_GRAU_PARTIC`) e os valores de
honorário, agrupados pela conta correspondente. O procedimento continua visível
na aba Procedimentos somente quando seu grupo de receita não corresponde ao
grupo configurado em Cadastros > Configurações. Honorários inclui os registros
associados ao procedimento mesmo quando possuem participante vinculado.

A aba **Itens glosados** é uma visão consolidada dos itens das abas de detalhe
cuja diferença `VL_APRESENTADO - VL_CALCULADO` é maior que zero, reproduzindo
o valor de glosa exibido pelo Tasy. Alterar ou reverter uma glosa nessa visão
atualiza o mesmo item em sua aba de origem durante a sessão da tela.

**Procedimentos** e **Proc. hemoterápicos** compartilham a mesma carga. A API
classifica o procedimento pelo par `CD_PROCEDIMENTO` + `IE_ORIGEM_PROCED`:
um código encontrado em `PRESCR_PROCEDIMENTO` com
`NR_SEQ_SOLIC_SANGUE` preenchido é retornado como `HM`; os demais são `P`.
Essa classificação é baseada no histórico de prescrição disponível no Tasy.

### Protocolos de ocorrência nos itens faturados

O botão de Protocolo aparece no item faturado quando o material ou procedimento
consta entre os itens filhos de uma ocorrência configurada como **Protocolo**.
Ao abrir, a tela mostra o filho da regra aplicável à data de atendimento e
permite alternar entre os Protocolos que correspondem ao item. Se a regra mais
recente iniciada até essa data já tiver terminado, a tela informa que o
Protocolo estava fora de vigência.

A API carrega ocorrências, regras, filtros, itens e metadados dos anexos pelas
procedures existentes de `INTERFACE_CADASTRO_OCORRENCIA_PCK`. Ela também oferece
`GET /audits/occurrence-protocol-items/{occurrence_sequence}/duplicates` para
avisar, durante a configuração, quando outro Protocolo já contém o mesmo
material ou procedimento. A prévia e o download dos arquivos usam, respectivamente,
`GET /audits/occurrence-protocol-items/{occurrence_sequence}/attachments/{attachment_sequence}/content`
e `/download`.

A seleção da regra e do anexo efetivos é feita pela interface, com as datas
retornadas pelo Oracle: usa-se a regra iniciada mais recentemente até a data de
atendimento e o anexo mais recente anexado até essa mesma data. Se ainda não
houver anexo nessa data, nenhum é exibido. Imagens e PDFs abrem no visualizador;
outros formatos, como documentos e planilhas, são baixados.

## Conexão com Oracle Database

O modelo seguro de configuração Oracle fica em:

```text
backend/app/database/config_template.py
backend/app/database/connection.py
backend/app/database/test_connection.py
```

`backend/app/database/config.py` contém os dados locais das conexões e é
ignorado pelo Git. Para criá-lo, copie o modelo e preencha host, serviço,
usuário e senha com os dados fornecidos pela equipe:

```powershell
Copy-Item backend\app\database\config_template.py backend\app\database\config.py
```

O perfil Oracle é selecionado por `APP_CONFIG_PROFILE`:

- `production`: conexão `OPS`;
- `homologation`: conexão `OPS_Projetos`;
- `development`: conexões `OPS` e `OPS_Projetos` (padrão).

Os arquivos locais `backend/app/database/profiles/{production,homologation,development}.py`
podem sobrescrever os templates versionados em
`backend/app/database/profile_templates/`; os arquivos locais ficam no `.gitignore`.
Os dados de acesso permanecem em `config.py`. Defina a variável antes de iniciar
o backend, por exemplo `$env:APP_CONFIG_PROFILE = "homologation"` no PowerShell.

O backend usa o modo thick quando o Instant Client está disponível no Windows
e o modo thin nos ambientes Linux, como o GitHub Actions. Nunca coloque
credenciais reais no modelo, no README ou em commits. Se uma senha já foi
versionada, rotacione-a: remover o arquivo do próximo commit não apaga o valor
do histórico do Git. Sem `config.py`, a aplicação ainda pode ser importada e os
testes unitários executados, mas uma conexão Oracle real falhará com uma
mensagem indicando a configuração local ausente.

Para testar a conexão, quando ela estiver configurada:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m app.database.test_connection
```

### Testes de integração Oracle localmente

Os testes que executam packages reais do Oracle ficam separados dos testes
unitários e não são executados no CI público. Execute-os em uma máquina com
acesso à VPN/rede do Oracle de testes. O script prepara as variáveis, executa
a suíte e limpa o ambiente ao terminar:

```powershell
.\scripts\run_oracle_integration.ps1
```

O teste de ativação da análise é opt-in, pois materializa dados em tabelas
temporárias do Tasy. Para incluí-lo na execução:

```powershell
.\scripts\run_oracle_integration.ps1 -ActivateItems
```

Para uma massa dedicada, informe os identificadores explicitamente:

```powershell
.\scripts\run_oracle_integration.ps1 -Audit 9900 -Account 14000 -Transaction 2400 -User t3590
```

As operações de gravação dos testes são revertidas com `ROLLBACK`. Nunca
versione senha, token ou string de conexão com credenciais. Use a configuração
de conexão já cadastrada localmente e limpe as variáveis da sessão ao terminar:

```powershell
Remove-Item Env:ORACLE_TEST_USER, Env:ORACLE_TEST_PASSWORD -ErrorAction SilentlyContinue
Remove-Item Env:RUN_ORACLE_INTEGRATION, Env:RUN_ORACLE_ITEM_ACTIVATION -ErrorAction SilentlyContinue
```

A pesquisa de auditorias deve ser validada pela suíte, que abre a conexão com
`get_user_connection()` e inicializa o contexto `WHEB_USUARIO_PCK` (usuário,
estabelecimento e perfil). Uma conexão Oracle aberta diretamente por
`get_connection()` não reproduz a sessão da API e pode gerar `ORA-00936` dentro
da rotina nativa `ALIMENTA_TB_BUSCA_ANALISE_JS`.

## Arquitetura atual

```text
React/Vite (frontend)
        |
       HTTP
        v
FastAPI (backend)
        |
        +-- Oracle Database
```

Os módulos do backend são organizados por domínio e responsabilidade:

- `backend/app/routers/audit/`: subpastas `listing`, `context`, `items` e
  `workflow` para pesquisa, contexto, itens e ciclo da auditoria;
- `backend/app/routers/messages/`: separa mensagens entre operadoras das
  mensagens internas;
- `backend/app/routers/attachments/`: separa anexos da análise dos anexos das
  contas; `app/api/router.py` registra as rotas e `app/main.py` configura a API;
- `backend/app/routers/admin/`, `interchange/`, `observability/` e `auth/`:
  cadastros, intercâmbio, logs/métricas e autenticação;
- `backend/app/services/`: serviços agrupados pelas mesmas áreas; `attachments`
  ainda separa metadados das operações com o storage do Tasy;
- `backend/app/schemas/` e `backend/app/models/`: contratos HTTP e modelos de
  domínio/geração de documentos, sem registrar rotas.

### Packages Oracle

Os scripts de packages em `database/<domínio>/packages/` devem ser compilados no
schema Tasy pela equipe responsável pelo banco. As principais packages são:

- `INTERFACE_AUDITORIA_LISTAGEM_PCK`: listagem, status calculados, filtros e deduplicação;
- `INTERFACE_AUDITORIA_CONSULTAS_PCK`: contexto técnico, beneficiário, protocolo,
  ocorrências, guias anteriores, catálogos e grupos responsáveis;
- `INTERFACE_AUDITORIA_ITENS_PCK`: ativação, cabeçalho, conta geral e itens faturados;
- `INTERFACE_AUDITORIA_VISIBILIDADE_PCK`: editabilidade, grupo, responsável,
  permissões de encaminhamento e decisões de acesso da auditoria;
- `INTERFACE_INTERCAMBIO_PCK`: persistência e consultas do relatório de intercâmbio;
- `INTERFACE_AUDITORIA_GLOSAS_PCK`: filtro comum de elegibilidade, motivos ativos e validação do parecer nas ações;
- `INTERFACE_CADASTRO_MOTIVO_AUDITORIA_PCK`: catálogo e configuração dos motivos de glosa/liberação; compile após a package de glosas, que fornece a regra compartilhada de elegibilidade;
- `INTERFACE_CADASTRO_OCORRENCIA_PCK`: catálogo, configuração, regras e CRUD de anexos das ocorrências;
- `INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK`: catálogo de médicos por papel e vínculos entre enfermeiros e médicos no relatório de intercâmbio;
- packages de ações, CID, autorizações, observações, mensagens internas,
  mensagens entre operadoras e usuário.

Na instalação do zero, os scripts em `database/<domínio>/tables/` já incluem
os contextos atuais dos filtros de cadastro e das preferências da auditoria,
inclusive motivos de glosa/liberação e detalhes da conta.

Após qualquer alteração SQL, compile o spec/body correspondente no Oracle e
confirme que o objeto está `VALID` antes de validar a API. Os testes unitários
simulam `callproc()` e `SYS_REFCURSOR`; eles não substituem a validação de
integração contra uma base Tasy de testes.

## Desenvolvimento

Crie uma branch para cada alteração:

```powershell
git checkout -b feature/nome-da-feature
```

Antes de enviar alterações, execute as verificações do frontend:

```powershell
cd frontend
npm run lint
npm run format:check
npx vitest run --coverage --pool=forks --maxWorkers=1 --no-file-parallelism
npm audit --audit-level=high
npm run build
```

E as verificações do backend:

```powershell
cd ..\backend
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m pip_audit -r requirements-dev.txt
.\.venv\Scripts\python.exe -m compileall -q app
.\.venv\Scripts\python.exe -c "from app.main import app; assert app"
.\.venv\Scripts\python.exe -c "from app.services.audit.items.account_cid_data import get_account_cid; from app.services.audit.workflow.responsible_groups_data import get_responsible_groups; assert callable(get_account_cid); assert callable(get_responsible_groups)"
.\.venv\Scripts\python.exe -m pytest -q --skip-oracle-integration --cov=app --cov-report=term-missing --cov-fail-under=90
```

No GitHub Actions, o limite técnico da cobertura é 50%. A meta interna local
permanece em 90% para statements, funções e linhas do frontend, e 90% no total
do backend. O workflow também verifica segredos versionados.

Os testes usam mocks somente para isolar chamadas HTTP e Oracle. As consultas
Oracle das telas já integradas não usam dados fictícios de fallback. A aba
**Auditoria antecipada** consulta as guias e itens de autorização do beneficiário
da análise e apresenta os itens por guia. A decisão de cada item usa o parâmetro
global de quantidade glosada ou liberada; a aba principal é demonstrativa, e as
abas de categoria exibem as ações de decisão.

Se o `npm` global não estiver disponível no ambiente, as dependências locais já
instaladas podem ser executadas diretamente:

```powershell
cd frontend
.\node_modules\.bin\eslint.cmd .
.\node_modules\.bin\vite.cmd build
.\node_modules\.bin\vitest.cmd run --pool=forks --maxWorkers=1 --no-file-parallelism
```

## Deploy na VM Linux (Docker Compose)

O projeto pode ser implantado via Docker Compose em uma VM Linux acessível apenas por rede interna ou VPN. Os arquivos de infraestrutura Docker estão na raiz e nas pastas `backend/` e `frontend/`.

### Pré-requisitos na VM

- **Docker Engine** instalado e rodando
- **Docker Compose v2** (`docker compose version`)
- **Conectividade de rede** ao servidor Oracle (porta 1521)
- **Credenciais Oracle** válidas para o ambiente de homologação

### Passo a passo

#### 1. Transferir o projeto para a VM

```bash
# Na sua máquina local
scp -r ./auditoria-retrospectiva usuario@vm-interna:/opt/
```

Ou clone o repositório diretamente na VM se houver acesso ao Git interno.

#### 2. Configurar as credenciais Oracle

```bash
cd /opt/auditoria-retrospectiva

# Copiar o template de ambiente Docker
cp backend/.env.docker backend/.env

# Editar com as credenciais reais
nano backend/.env
```

Conteúdo esperado do `backend/.env`:

```env
APP_ENV=production
APP_HOST=0.0.0.0
APP_PORT=5174
APP_RELOAD=false
SESSION_IDLE_TIMEOUT_SECONDS=43200
APP_CONFIG_PROFILE=homologation

ORACLE_POOL_MIN=2
ORACLE_POOL_MAX=10
ORACLE_POOL_INCREMENT=1
ORACLE_POOL_TIMEOUT_SECONDS=60
ORACLE_POOL_PING_INTERVAL_SECONDS=60
```

#### 3. Criar o arquivo de configuração do banco

O container precisa do `config.py` com as credenciais Oracle. Crie-o dentro do diretório do backend:

```bash
cp backend/app/database/config_template.py backend/app/database/config.py
nano backend/app/database/config.py
```

Preencha com os dados do banco de homologação (OPS_Projetos):

```python
DATABASES = {
    "OPS_Projetos": {
        "host": "servidor-oracle-hmg.exemplo.com.br",
        "port": 1521,
        "service": "SERVICO_HMG",
        "user": "USUARIO_HMG",
        "password": "SENHA_HMG",
    },
}
```

> ⚠️ Este arquivo será copiado para dentro da imagem Docker durante o build. Certifique-se de que contém apenas dados do ambiente de homologação.

#### 4. Construir e iniciar os containers

```bash
docker compose up -d --build
```

#### 5. Verificar status

```bash
# Status dos containers
docker compose ps

# Logs em tempo real
docker compose logs -f

# Health check do backend
curl http://localhost/health
```

Saída esperada do health check:

```json
{"status":"ok"}
```

#### 6. Acessar a aplicação

Abra no navegador da rede interna:

```
http://<IP-DA-VM>:80
```

### Comandos úteis

| Ação | Comando |
|------|---------|
| Parar containers | `docker compose down` |
| Reconstruir após alterações | `docker compose up -d --build` |
| Ver logs do backend | `docker compose logs -f backend` |
| Ver logs do frontend | `docker compose logs -f frontend` |
| Reiniciar um serviço | `docker compose restart backend` |
| Remover volumes e imagens | `docker compose down --rmi all -v` |

### Checklist de acessos e segurança na VM

Antes de colocar em uso, valide todos os itens abaixo:

- [ ] **Firewall da VM** — porta 80 liberada apenas para a sub-rede interna/VPN
- [ ] **Sem exposição externa** — confirmar que a VM não tem IP público ou NAT para internet
- [ ] **Conectividade Oracle** — testar `telnet <host-oracle> 1521` a partir da VM
- [ ] **DNS interno** — se usar hostname do Oracle, validar resolução DNS na VM
- [ ] **Credenciais Oracle** — usar conta de homologação com permissões mínimas necessárias
- [ ] **Arquivo config.py** — conter apenas dados de homologação, nunca produção
- [ ] **Variável APP_CONFIG_PROFILE** — definida como `homologation` no `.env`
- [ ] **ALLOWED_ORIGINS** — se configurada, incluir apenas domínios/IPs internos autorizados
- [ ] **Logs do Docker** — verificar ausência de erros de conexão Oracle nos logs iniciais
- [ ] **Health check** — endpoint `/health` respondendo `{"status":"ok"}`
- [ ] **SSL/TLS** — se exigido pela política interna, configurar certificado no Nginx ou em um proxy reverso à frente dos containers
- [ ] **Backup das configurações** — manter cópia segura do `config.py` e `.env` fora do repositório

### Solução de problemas

**Container backend não inicia ou falha no health check:**

```bash
docker compose logs backend
```

Verifique mensagens de erro de conexão Oracle. As causas mais comuns são:
- Credenciais incorretas no `config.py`
- Firewall bloqueando porta 1521 entre a VM e o servidor Oracle
- Perfil Oracle errado (`APP_CONFIG_PROFILE`)

**Erro de Oracle Instant Client no build:**

O Dockerfile baixa o Instant Client Basic Lite diretamente da Oracle. Se a VM não tem acesso à internet durante o build, baixe o arquivo manualmente e ajuste o Dockerfile para usar `COPY`:

```dockerfile
COPY instantclient-basiclite-linux.x64-23.7.0.0.0dbru.zip /tmp/oracle/
```

**Frontend não carrega ou retorna 404 em rotas internas:**

O Nginx já está configurado com fallback SPA (`try_files $uri $uri/ /index.html`). Se o problema persistir, reconstrua o container:

```bash
docker compose up -d --build frontend
```

**Porta 80 já em uso na VM:**

Altere a porta mapeada no `docker-compose.yml`:

```yaml
ports:
  - "8080:80"  # acessível em http://<IP-DA-VM>:8080
```

## Licença

Projeto de uso interno.
