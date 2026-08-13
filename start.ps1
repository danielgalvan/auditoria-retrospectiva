Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   AUDITORIA RETROSPECTIVA" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$root = $PSScriptRoot

$frontendPath = Join-Path $root "frontend"
$backendPath = Join-Path $root "backend"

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
    "Set-Location '$backendPath'; .\.venv\Scripts\Activate.ps1; python -m uvicorn app.main:app --reload --port 5174"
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