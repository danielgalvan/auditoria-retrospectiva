Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   AUDITORIA RETROSPECTIVA" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$root = $PSScriptRoot

$frontendPath = Join-Path $root "frontend"
$backendPath = Join-Path $root "backend"

# A sessão local do backend fica em memória. Desabilitar o reload evita que
# alterações de arquivos encerrem todas as sessões enquanto a aplicação roda.
$backendReload = if ($env:APP_RELOAD) { $env:APP_RELOAD } else { "false" }
$sessionIdleTimeoutSeconds = if ($env:SESSION_IDLE_TIMEOUT_SECONDS) { $env:SESSION_IDLE_TIMEOUT_SECONDS } else { "43200" }

Write-Host "Iniciando Frontend..." -ForegroundColor Yellow

Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$frontendPath'; npm run dev"
)

Write-Host "Frontend iniciado." -ForegroundColor Green
Write-Host ""

Write-Host "Iniciando Backend..." -ForegroundColor Yellow

Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$backendPath'; `$env:APP_RELOAD = '$backendReload'; `$env:SESSION_IDLE_TIMEOUT_SECONDS = '$sessionIdleTimeoutSeconds'; .\.venv\Scripts\Activate.ps1; python run.py"
)

Write-Host "Backend iniciado." -ForegroundColor Green
Write-Host ""

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   SERVICOS INICIADOS" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Frontend: http://localhost:5173" -ForegroundColor White
Write-Host "Backend:  http://localhost:5174" -ForegroundColor White
Write-Host "Swagger:  http://localhost:5174/docs" -ForegroundColor White
Write-Host ""
