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

O frontend e a API estão em desenvolvimento, com integração Oracle parcial.
Os dados da **listagem**, da **auditoria técnica**, do **beneficiário** e do
**lote de faturamento** são consultados diretamente no Oracle. Alguns fluxos
secundários ainda utilizam dados mockados de desenvolvimento.

A tela **Auditar** executa a rotina nativa `ALIMENTA_TB_BUSCA_ANALISE_JS`
somente quando o usuário seleciona **Pesquisar**. Em seguida, a lista é
carregada da `PLS_ANALISE_CONTA_TEMP` usando exclusivamente o
`NR_ID_TRANSACAO` retornado pela rotina.

---

## Pré-requisitos

| Tecnologia | Versão mínima | Recomendada |
| --- | ---: | --- |
| Node.js | 20.x | 22.x LTS |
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
│   │   ├── models/
│   │   └── main.py
│   └── requirements.txt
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
pip install -r requirements.txt
cd ..
```

## Executar localmente

No PowerShell:

```powershell
.\start.ps1
```

Em Bash ou Git Bash:

```bash
./start.sh
```

Os scripts iniciam o frontend React/Vite e o backend FastAPI. Para preservar a
sessão enquanto a aplicação está em uso, eles desabilitam a recarga automática
do backend e definem 12 horas de inatividade como limite da sessão. Para mudar
esse prazo, defina `SESSION_IDLE_TIMEOUT_SECONDS` antes de iniciar o backend.
No login, a sessão também carrega o estabelecimento padrão do usuário a partir
de `USUARIO.CD_ESTABELECIMENTO` e seu nome de exibição de
`ESTABELECIMENTO.NM_FANTASIA_ESTAB`. Quando o código não estiver disponível,
utiliza o estabelecimento `1`.

Em cada requisição autenticada que acessa o Oracle, a aplicação também restaura
o contexto WebSuite da conexão por `WHEB_USUARIO_PCK.SET_NM_USUARIO`,
`WHEB_USUARIO_PCK.SET_CD_ESTABELECIMENTO` e
`WHEB_USUARIO_PCK.SET_CD_PERFIL`. O perfil é obtido de
`USUARIO.CD_PERFIL_INICIAL`. Isso é necessário porque o estado
do package pertence à conexão Oracle atual e permite que procedures e funções
do Tasy reconheçam o usuário e o estabelecimento logados. A conexão também
recebe o NLS compatível com a sessão Java do Tasy (`DD/MM/RR`, idioma
brasileiro e caracteres numéricos `,.`), garantindo a interpretação correta
de parâmetros textuais de data e valor.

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

Para executar os testes do frontend:

```powershell
cd frontend
npm run test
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
| Lista de auditorias | `/` |
| Detalhe da auditoria | `/audits/:auditNumber` |
| Histórico | `/audits/:auditNumber/history` |
| Auditoria por conta | `/audits/:auditNumber/audit` |
| Relatório de intercâmbio | `/audits/:auditNumber/interchange-report` |
| Cadastro Médico Auditor | `/auditor-doctors` |
| Cadastro Motivo Glosa | `/denial-reasons` |

Exemplo: `http://localhost:5173/audits/123/audit`.

## API de auditorias

Endpoints disponíveis:

```text
GET /audits/?connection=OPS&nr_seq_analise=9145&guide_type=Guia%20de%20SP%2FSADT&auditor_responsibility=mine
POST /audits/search?connection=OPS
GET /audits/responsible-groups?connection=OPS
GET /audits/beneficiary-search?connection=OPS&name=Anne
GET /audits/provider-search?connection=OPS&name=Hospital
GET /audits/{audit_number}/billing-items?connection=OPS
GET /audits/{audit_number}/technical-data?connection=OPS
GET /audits/{audit_number}/beneficiary?connection=OPS
GET /audits/{audit_number}/billing-batch-data?connection=OPS
GET /logs/?connection=OPS&category=query
DELETE /logs/?connection=OPS&category=query
GET /audits/auditor-doctors
POST /audits/auditor-doctors
PUT /audits/auditor-doctors/{cd_medico}
GET /audits/denial-reasons?active_only=true&described_only=true
POST /audits/denial-reasons/sync-tasy
PUT /audits/denial-reasons/{nr_sequencia}
```

Na lista de auditorias, `auditor_responsibility` é opcional e aceita `all`
(padrão), `mine`, `assigned` ou `unassigned`. A opção `mine` utiliza o login
da sessão autenticada para filtrar o responsável atual da auditoria.
O parâmetro opcional `guide_type` filtra pelo tipo de guia registrado na
auditoria.
O parâmetro opcional `audit_status` filtra pelo status da auditoria.
O parâmetro opcional `batch_number` filtra pelo número do lote.
O parâmetro opcional `batch_protocol` filtra pelo protocolo do lote.
O parâmetro opcional `provider_name` filtra pelo nome do prestador, sem
distinção entre maiúsculas e minúsculas.
Os parâmetros opcionais `original_value_from` e `original_value_to` filtram,
respectivamente, o valor original mínimo e máximo da auditoria.
Os parâmetros `date_filter`, `date_from` e `date_to` aplicam uma faixa de
datas em recebimento, início ou fim da auditoria.
Os parâmetros `beneficiary_code`, `beneficiary_name` e `operator_guide`
filtram, respectivamente, o código, nome do beneficiário e guia da operadora.
O parâmetro `release_audit_alert` retorna somente auditorias com prazo de
análise vencido ou com vencimento na data atual.
O parâmetro `analysis_origin` filtra pela origem da análise, usando os valores
disponíveis em `DS_ORIGEM_ANALISE`.
O parâmetro opcional `responsible_group` filtra pelo código do grupo
responsável. As opções disponíveis são carregadas em
`GET /audits/responsible-groups`, conforme o estabelecimento da sessão.

As listagens da tela **Auditar** utilizam a ativação nativa do Tasy: a procedure
`ALIMENTA_TB_BUSCA_ANALISE_JS` prepara a `_TEMP`, e a tabela é carregada
somente com o `NR_ID_TRANSACAO` retornado. Na tela principal, os filtros com
**✓** são encaminhados para a rotina; os filtros com **\*** são aplicados na
consulta SQL da transação na `_TEMP`; e os filtros com **?** permanecem visíveis
para evolução do mapeamento.

O parâmetro `connection` é obrigatório nos endpoints de auditoria e itens. Os
endpoints de listagem, dados técnicos, beneficiário e lote de faturamento
utilizam a conexão configurada para consultar o Oracle.

O endpoint `POST /audits/search` recebe os filtros de ativação, chama
`ALIMENTA_TB_BUSCA_ANALISE_JS` com o login e o estabelecimento da sessão e
retorna somente as linhas da `_TEMP` da transação recém-gerada.
Os filtros encaminhados para a rotina incluem número da auditoria, situação de
análise, tipo de guia, situação da auditoria, número e protocolo do lote,
código do prestador, código do beneficiário, guia da operadora, tipo de
beneficiário e período de pesquisa. A situação da auditoria aceita múltiplos
códigos do domínio 3783. As faixas de valor apresentado, calculado, glosado e
liberado são aplicadas na consulta da `_TEMP` da transação retornada.

Na tela **Auditar**, o campo **Beneficiário** oferece autocomplete a partir de três
caracteres. `GET /audits/beneficiary-search` retorna até dez sugestões da
`PLS_SEGURADO`; ao selecionar uma delas, a tela preenche o nome e o código
interno correspondente, exibido como `Nome (código)` para diferenciar nomes
iguais.

O campo **Prestador** também oferece autocomplete a partir de três caracteres.
`GET /audits/provider-search` consulta a view `PLS_PRESTADOR_PF_PJ_V` no
estabelecimento da sessão e retorna até dez sugestões; a seleção preenche o
código interno do prestador.

Nas duas listagens, **Dt. recebimento** corresponde à data de recebimento do
protocolo: `PLS_PROTOCOLO_CONTA.DT_RECEBIMENTO` para as origens normais e
`PLS_REC_GLOSA_PROTOCOLO.DT_APRESENTACAO_LOTE` para as origens 4 e 8.
O campo **Dt. liberação** usa `PLS_ANALISE_CONTA.DT_LIBERACAO_ANALISE`.

Os logs da aplicação são mantidos localmente em memória, com até 500 eventos.
Eles podem ser consultados ou limpos por categoria pela tela **Logs da
aplicação** e são descartados quando o backend é reiniciado. A categoria
**Procedures** registra as chamadas a objetos Oracle, incluindo parâmetros de
entrada e saída, contexto WebSuite, quantidade de registros e duração.

## Conexão com Oracle Database

Há uma estrutura preparada para conexão com Oracle nos arquivos abaixo:

```text
backend/app/database/config.py
backend/app/database/connection.py
backend/app/database/test_connection.py
```

O backend usa o modo thick quando o Instant Client está disponível no Windows
e o modo thin nos ambientes Linux, como o GitHub Actions. Use as configurações
fornecidas pela equipe e nunca versione senhas, tokens, chaves ou credenciais
de banco.

Para testar a conexão, quando ela estiver configurada:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m app.database.test_connection
```

## Arquitetura atual

```text
React/Vite (frontend)
        |
       HTTP
        v
FastAPI (backend)
        |
        +-- Dados mockados de desenvolvimento (fluxos legados)
        |
        +-- Oracle Database (listagem, dados técnicos, beneficiário e lote de faturamento)
```

## Desenvolvimento

Crie uma branch para cada alteração:

```powershell
git checkout -b feature/nome-da-feature
```

Antes de enviar alterações, execute as verificações do frontend:

```powershell
cd frontend
npm run lint
npm run build
```

O workflow do GitHub Actions executa automaticamente lint, build, auditoria de
dependências, compilação e inicialização do backend e validação dos mocks.

## Licença

Projeto de uso interno.
