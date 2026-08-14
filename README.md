# Auditoria Retrospectiva

Aplicação web para gerenciamento e consulta de **Auditorias Técnicas**.

## Tecnologias

* React e Vite
* JavaScript / JSX
* Node.js e npm
* Python, FastAPI e Uvicorn
* Git
* Oracle Database (integração futura)

## Estado atual

O frontend e a API estão em desenvolvimento. Atualmente, o backend fornece
dados mockados para permitir a evolução da interface. A estrutura de conexão
com Oracle está preservada para uma etapa futura, mas não é necessária para
executar o projeto localmente.

Ainda não há uma suíte de testes automatizados configurada.

---

## Pré-requisitos

| Tecnologia | Versão mínima | Recomendada |
| --- | ---: | --- |
| Node.js | 20.x | 22.x LTS |
| npm | 10.x | Versão incluída no Node.js |
| Python | 3.12 | 3.14.x |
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

## Executar o projeto

No PowerShell:

```powershell
.\start.ps1
```

Em Bash ou Git Bash:

```bash
./start.sh
```

Os scripts iniciam o frontend React/Vite e o backend FastAPI.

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
python -m uvicorn app.main:app --reload --port 5174
```

## URLs

| Serviço | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5174 |
| Swagger | http://localhost:5174/docs |

O Vite pode selecionar outra porta para o frontend se `5173` estiver ocupada.

## Rotas da interface

| Tela | Rota |
| --- | --- |
| Lista de auditorias | `/` |
| Detalhe da auditoria | `/audits/:auditNumber` |
| Histórico | `/audits/:auditNumber/history` |
| Auditoria por conta | `/audits/:auditNumber/audit` |

Exemplo: `http://localhost:5173/audits/123/audit`.

## API de auditorias

Endpoints disponíveis:

```text
GET /audits/?connection=OPS
GET /audits/{audit_number}/billing-items?connection=OPS
```

O parâmetro `connection` é obrigatório. No estado atual, ele ainda não altera
os dados retornados, pois ambos os endpoints usam dados mockados.

## Integração futura com Oracle Database

Há uma estrutura preparada para conexão com Oracle nos arquivos abaixo:

```text
backend/app/database/config.py
backend/app/database/connection.py
backend/app/database/test_connection.py
```

Essa integração está desativada no backend atual. Quando for retomada, use as
configurações fornecidas pela equipe e nunca versione senhas, tokens, chaves ou
credenciais de banco.

Para testar a conexão, quando ela estiver configurada:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python app/database/test_connection.py
```

## Arquitetura atual

```text
React/Vite (frontend)
        |
       HTTP
        v
FastAPI (backend)
        |
        v
Dados mockados de desenvolvimento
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

## Licença

Projeto de uso interno.
