# Validação real de glosa e liberação

Executada em 06/10/2026 no OPS_Projetos, usando a análise 9885 expressamente
autorizada pelo usuário para testes. Usuário Tasy: t3590; grupo: 151.
Conta: 13528; procedimento: 62801; ocorrência materializada: 1.

| Etapa | Valor liberado | Valor de glosa |
| --- | ---: | ---: |
| Antes | 74,52 | 0,00 |
| Após glosa (motivo 27) | 0,00 | 50,00 |
| Após liberação (motivo 38) | 74,52 | 0,00 |

Os valores foram consultados em PLS_CONTA_PROC por conexões separadas, confirmando
persistência das operações. O motivo de liberação 38 foi ativado temporariamente
com parecer obrigatório; a configuração temporária foi removida ao terminar.
O texto nativo do motivo não foi alterado.

Uma tentativa inicial sem materializar e selecionar ocorrência foi rejeitada
pela regra nativa ORA-20011. O roteiro foi corrigido para executar a ativação da
ocorrência antes da glosa, respeitando o fluxo da interface.

As operações possuem commits internos. Os valores financeiros voltaram ao estado
inicial pela liberação, mas os históricos nativos das ações permanecem. Isto não
é um teste com rollback e não deve entrar no CI nem na suíte Oracle padrão.

Roteiro manual: `scripts/validate_glosa_release.py`. Execução explícita:

```powershell
& .\backend\.venv\Scripts\python.exe scripts/validate_glosa_release.py --audit 9885 --execute-commits
```

Reexecutar somente quando a análise continuar destinada exclusivamente a testes,
com autorização para as gravações. O roteiro verifica editabilidade, vínculo da
conta, valores iniciais e ausência de configuração prévia do motivo temporário.
