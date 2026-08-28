import { afterEach, describe, expect, it, vi } from 'vitest';

import { searchAudits, searchBeneficiaries } from './auditSearchService';

describe('auditSearchService', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('executa a ativação nativa pela rota principal de auditorias', async () => {
    sessionStorage.setItem('connection', 'OPS_Projetos');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ transactionId: 2551, audits: [] }),
    });

    await searchAudits({ nr_seq_analise: 9145 });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/audits/search?connection=OPS_Projetos'),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('busca sugestões de beneficiário na conexão da sessão', async () => {
    sessionStorage.setItem('connection', 'OPS_Projetos');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [{ id: '18', name: 'Anne Souza' }],
    });

    await expect(searchBeneficiaries('Anne')).resolves.toEqual([
      { id: '18', name: 'Anne Souza' },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/audits/beneficiary-search?connection=OPS_Projetos&name=Anne'),
      { credentials: 'include' },
    );
  });
});
