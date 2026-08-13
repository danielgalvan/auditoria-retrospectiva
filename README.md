# Auditoria Retrospectiva

Aplicação web para gerenciamento e consulta de **Auditorias Técnicas**.

## Tecnologias

* React
* Vite
* JavaScript / JSX
* Node.js
* npm
* Python
* FastAPI
* Uvicorn
* Oracle Database
* Git

---

# 1. Pré-requisitos

Antes de clonar o projeto, certifique-se de que as seguintes ferramentas estão instaladas.

| Tecnologia | Versão mínima |                Recomendada |
| ---------- | ------------: | -------------------------: |
| Node.js    |          20.x |                   22.x LTS |
| npm        |          10.x | Versão incluída no Node.js |
| Python     |          3.12 |                     3.14.x |
| Git        |         2.40+ |               Versão atual |

O projeto foi desenvolvido e validado utilizando **Node.js 22.x** e **Python 3.14.x**.

## Verificar versões

No PowerShell:

```powershell
node --version
npm --version
python --version
git --version
```

Exemplo:

```text
node --version
v22.x.x

npm --version
10.x.x

python --version
Python 3.14.x

git --version
git version 2.x.x
```

---

# 2. Clonar o projeto

O repositório está disponível no GitHub:

```text
https://github.com/danielgalvan/auditoria-retrospectiva
```

Clone o projeto:

```powershell
git clone https://github.com/danielgalvan/auditoria-retrospectiva.git
```

Entre na pasta:

```powershell
cd auditoria-retrospectiva
```

---

# 3. Estrutura do projeto

A estrutura principal do projeto é:

```text
auditoria-retrospectiva/
│
├── backend/
│   ├── .venv/
│   └── app/
│       ├── main.py
│       │
│       ├── database/
│       │   ├── config.py
│       │   ├── connection.py
│       │   └── test_connection.py
│       │
│       └── models/
│           ├── audit.py
│           └── mock.py
│
├── frontend/
│   ├── src/
│   ├── package.json
│   └── ...
│
├── start.ps1
└── README.md
```

> A pasta `backend/.venv` é criada localmente e não deve ser versionada no Git.

---

# 4. Configurar o Frontend

Entre na pasta do frontend:

```powershell
cd frontend
```

Instale as dependências:

```powershell
npm install
```

Depois volte para a raiz do projeto:

```powershell
cd ..
```

---

# 5. Configurar o Backend

Entre na pasta do backend:

```powershell
cd backend
```

## 5.1 Criar o ambiente virtual

Execute:

```powershell
python -m venv .venv
```

---

## 5.2 Ativar o ambiente virtual

No PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

O terminal deverá ficar parecido com:

```text
(.venv) PS C:\projetos\auditoria-retrospectiva\backend>
```

---

## 5.3 Instalar as dependências

Com o ambiente virtual ativo:

```powershell
pip install -r requirements.txt
```

> O arquivo `requirements.txt` contém as dependências necessárias para execução do backend.

---

# 6. Configuração do banco de dados

O backend utiliza Oracle Database.

As configurações de conexão estão relacionadas aos arquivos:

```text
backend/app/database/config.py
backend/app/database/connection.py
```

As credenciais e informações sensíveis do banco **não devem ser versionadas no Git**.

Para executar o projeto conectado ao banco, utilize as configurações fornecidas pela equipe.

---

# 7. Testar a conexão com o banco

Com o ambiente virtual ativo e dentro da pasta `backend`:

```powershell
python app/database/test_connection.py
```

Caso ocorra erro de conexão, verifique:

* Credenciais;
* Host;
* Porta;
* Service Name/SID;
* VPN;
* Oracle Client;
* Configurações do ambiente.

---

# 8. Executar o projeto

Depois de configurar o frontend e o backend, volte para a raiz:

```powershell
cd ..
```

Execute:

```powershell
.\start.ps1
```

O script iniciará automaticamente:

* Frontend React/Vite
* Backend FastAPI

---

# 9. URLs dos serviços

## Frontend

Normalmente:

```text
http://localhost:5173
```

Caso a porta `5173` esteja ocupada, o Vite poderá utilizar automaticamente outra porta, como:

```text
http://localhost:5174
```

## Backend

```text
http://localhost:5174
```

## Swagger

A documentação da API está disponível em:

```text
http://localhost:5174/docs
```

---

# 10. Executar os serviços separadamente

Caso seja necessário executar somente um dos serviços, eles podem ser iniciados individualmente.

## Frontend

```powershell
cd frontend
npm run dev
```

---

## Backend

Entre na pasta:

```powershell
cd backend
```

Ative o ambiente virtual:

```powershell
.\.venv\Scripts\Activate.ps1
```

Execute o FastAPI:

```powershell
python -m uvicorn app.main:app --reload --port 5174
```

---

# 11. API de Auditorias

O backend disponibiliza o endpoint:

```text
GET /audits/
```

O endpoint recebe o parâmetro:

```text
connection
```

Exemplo:

```text
http://localhost:5174/audits/?connection=OPS
```

Atualmente, os dados retornados pelo endpoint ainda utilizam **mock** para desenvolvimento.

---

# 12. Arquitetura

O fluxo atual da aplicação é:

```text
┌─────────────────────┐
│      React/Vite     │
│      Frontend       │
└──────────┬──────────┘
           │
           │ HTTP
           ▼
┌─────────────────────┐
│       FastAPI       │
│       Backend       │
└──────────┬──────────┘
           │
           │ Oracle
           ▼
┌─────────────────────┐
│   Oracle Database   │
└─────────────────────┘
```

Durante o desenvolvimento inicial, o backend pode utilizar dados mockados.

---

# 13. Desenvolvimento

Antes de começar uma alteração, atualize sua branch:

```powershell
git pull
```

Crie uma branch específica para sua alteração:

```powershell
git checkout -b feature/nome-da-feature
```

Exemplo:

```powershell
git checkout -b feature/filtro-auditorias
```

Após realizar as alterações:

```powershell
git add .
```

Crie o commit:

```powershell
git commit -m "feat: adiciona filtro de auditorias"
```

Envie a branch:

```powershell
git push -u origin feature/filtro-auditorias
```

---

# 14. Regras importantes

## Não versionar o ambiente virtual

A pasta:

```text
backend/.venv
```

é específica de cada máquina e não deve ser enviada para o Git.

---

## Não versionar credenciais

Nunca adicione ao repositório:

* Senhas;
* Tokens;
* Chaves;
* Credenciais do banco;
* Arquivos contendo informações sensíveis.

---

## Ambiente virtual

Sempre que abrir um novo terminal para trabalhar no backend, ative o ambiente virtual:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
```

---

# 15. Inicialização rápida

Depois que o ambiente estiver configurado, para iniciar o projeto basta executar:

```powershell
cd auditoria-retrospectiva
.\start.ps1
```

Os serviços serão iniciados automaticamente.

```text
Frontend → http://localhost:5173
Backend  → http://localhost:5174
Swagger  → http://localhost:5174/docs
```

---

# 16. Primeiro setup completo

Para um desenvolvedor que acabou de clonar o projeto, o processo completo é:

```powershell
git clone https://github.com/danielgalvan/auditoria-retrospectiva.git

cd auditoria-retrospectiva

cd frontend
npm install

cd ..\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

cd ..

.\start.ps1
```

Depois disso, a aplicação estará disponível localmente.

---

## Licença

Projeto de uso interno.
