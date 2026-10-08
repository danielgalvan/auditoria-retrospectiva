@echo off
setlocal

set "PROJECT=/c/projetos/auditoria-retrospectiva"
set "BASH=C:\Program Files\Git\bin\bash.exe"
set "APP_CONFIG_PROFILE="

:select_profile
echo.
echo Selecione o perfil Oracle:
echo [1] Producao - OPS
echo [2] Homologacao - OPS_Projetos
echo [3] Desenvolvimento - OPS e OPS_Projetos
set "PROFILE_OPTION="
set /p "PROFILE_OPTION=Opcao: "

if "%PROFILE_OPTION%"=="1" set "APP_CONFIG_PROFILE=production"
if "%PROFILE_OPTION%"=="2" set "APP_CONFIG_PROFILE=homologation"
if "%PROFILE_OPTION%"=="3" set "APP_CONFIG_PROFILE=development"

if not defined APP_CONFIG_PROFILE (
  echo Opcao invalida. Escolha 1, 2 ou 3.
  goto select_profile
)

echo.
echo Perfil selecionado: %APP_CONFIG_PROFILE%
echo Encerrando instancias anteriores da aplicacao...
for %%P in (5173 5174) do (
  powershell.exe -NoProfile -Command "$listeners = Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort %%P -State Listen -ErrorAction SilentlyContinue; foreach ($listener in $listeners) { Write-Host ('Encerrando processo ' + $listener.OwningProcess + ' da porta %%P...'); Stop-Process -Id $listener.OwningProcess -Force -ErrorAction SilentlyContinue }"
)

"%BASH%" -lc "cd %PROJECT% && export APP_CONFIG_PROFILE=%APP_CONFIG_PROFILE% && exec ./start.sh"

if errorlevel 1 pause
