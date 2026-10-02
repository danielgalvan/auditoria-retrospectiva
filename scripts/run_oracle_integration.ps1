param(
    [string]$Connection = "OPS_Projetos",
    [int]$Audit = 9885,
    [int]$Account = 13470,
    [int]$Transaction = 2326,
    [int]$Establishment = 1,
    [string]$User = "t3590",
    [switch]$DiscoverRecent,
    [switch]$ActivateItems
)

$ErrorActionPreference = "Stop"
$backendPath = Join-Path $PSScriptRoot "..\backend"
Push-Location $backendPath
try {
    $env:RUN_ORACLE_INTEGRATION = "1"
    $env:ORACLE_TEST_CONNECTION = $Connection
    $env:ORACLE_TEST_AUDIT = "$Audit"
    $env:ORACLE_TEST_ACCOUNT = "$Account"
    $env:ORACLE_TEST_TRANSACTION = "$Transaction"
    $env:ORACLE_TEST_ESTABLISHMENT = "$Establishment"
    $env:ORACLE_TEST_USER = $User
    if ($DiscoverRecent) {
        $fixture = (& .\.venv\Scripts\python.exe ..\scripts\discover_oracle_fixture.py | ConvertFrom-Json)
        $env:ORACLE_TEST_AUDIT = "$($fixture.audit)"
        $env:ORACLE_TEST_ACCOUNT = "$($fixture.account)"
        $env:ORACLE_TEST_TRANSACTION = "$($fixture.transaction)"
        Write-Host "Massa recente: auditoria=$($fixture.audit), conta=$($fixture.account), transação=$($fixture.transaction)"
    }
    if ($ActivateItems) { $env:RUN_ORACLE_ITEM_ACTIVATION = "1" }
    else { Remove-Item Env:RUN_ORACLE_ITEM_ACTIVATION -ErrorAction SilentlyContinue }
    $integrationTests = @(
        Get-ChildItem -Path tests -File -Filter "*_integration.py" |
            Sort-Object Name |
            ForEach-Object { "tests/$($_.Name)" }
    )
    if ($integrationTests.Count -eq 0) {
        throw "Nenhum arquivo de integração Oracle foi encontrado em backend/tests."
    }
    & .\.venv\Scripts\python.exe -m pytest @integrationTests -q -p no:cacheprovider
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
finally {
    Remove-Item Env:RUN_ORACLE_INTEGRATION, Env:RUN_ORACLE_ITEM_ACTIVATION, Env:ORACLE_TEST_CONNECTION, Env:ORACLE_TEST_AUDIT, Env:ORACLE_TEST_ACCOUNT, Env:ORACLE_TEST_TRANSACTION, Env:ORACLE_TEST_ESTABLISHMENT, Env:ORACLE_TEST_USER -ErrorAction SilentlyContinue
    Pop-Location
}
