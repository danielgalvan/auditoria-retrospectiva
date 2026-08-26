import { afterEach, describe, expect, it, vi } from 'vitest';

import { getAudits, getResponsibleGroups } from './auditsService';

describe('auditsService', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('envia os filtros remotos na consulta de auditorias', async () => {
    sessionStorage.setItem('connection', 'OPS_Projetos');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    await getAudits(9145, 'mine', 'Guia de SP/SADT', 151, 'Em auditoria', 772, 1001, 'Hospital');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'connection=OPS_Projetos&nr_seq_analise=9145&auditor_responsibility=mine&guide_type=Guia+de+SP%2FSADT&responsible_group=151&audit_status=Em+auditoria&batch_number=772&batch_protocol=1001&provider_name=Hospital',
      ),
      { credentials: 'include' },
    );
  });

  it('busca os grupos responsáveis da sessão', async () => {
    sessionStorage.setItem('connection', 'OPS_Projetos');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [{ id: 151, name: 'Grupo de Teste' }],
    });

    await expect(getResponsibleGroups()).resolves.toEqual([{ id: 151, name: 'Grupo de Teste' }]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/audits/responsible-groups?connection=OPS_Projetos'),
      { credentials: 'include' },
    );
  });
});
