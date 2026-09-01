import { afterEach, describe, expect, it, vi } from 'vitest';

import { getAudits } from './auditsService';
import { getAuditHistory } from './auditHistoryService';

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

    await getAudits(9145, 'mine', 'Guia de SP/SADT', 151, 'Em auditoria', 772, 1001, 'Hospital', 1000.5, 5000, 'receivedDate', '2026-08-01', '2026-08-31', 287, 'Beneficiário de Teste', '220', true, 'Contas de intercâmbio');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        'connection=OPS_Projetos&nr_seq_analise=9145&auditor_responsibility=mine&guide_type=Guia+de+SP%2FSADT&responsible_group=151&audit_status=Em+auditoria&batch_number=772&batch_protocol=1001&provider_name=Hospital&original_value_from=1000.5&original_value_to=5000&date_filter=receivedDate&date_from=2026-08-01&date_to=2026-08-31&beneficiary_code=287&beneficiary_name=Benefici%C3%A1rio+de+Teste&operator_guide=220&release_audit_alert=true&analysis_origin=Contas+de+interc%C3%A2mbio',
      ),
      { credentials: 'include' },
    );
  });

  it('envia o beneficiário ao buscar as guias anteriores', async () => {
    sessionStorage.setItem('connection', 'OPS_Projetos');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ guides: [] }),
    });

    await getAuditHistory(1720, 105);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('connection=OPS_Projetos&nr_seq_segurado=105'),
      expect.objectContaining({
        credentials: 'include',
        headers: { 'X-Client-Source': 'AuditHistory' },
      }),
    );
  });

});
