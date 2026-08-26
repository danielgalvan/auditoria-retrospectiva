import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import AuditTable from './AuditTable';
import { getAudits, getResponsibleGroups } from '../../services/auditsService';

vi.mock('../../services/auditsService', () => ({
  getAudits: vi.fn(),
  getResponsibleGroups: vi.fn(),
}));

describe('AuditTable', () => {
  it('bloqueia novas pesquisas enquanto a consulta está em andamento', async () => {
    getAudits.mockResolvedValueOnce([]);
    getResponsibleGroups.mockResolvedValueOnce([]);

    render(
      <MemoryRouter>
        <AuditTable />
      </MemoryRouter>,
    );

    await waitFor(() => expect(getAudits).toHaveBeenCalledTimes(1));
    getAudits.mockClear();

    let resolveSearch;
    getAudits.mockImplementationOnce(() => new Promise((resolve) => {
      resolveSearch = resolve;
    }));

    fireEvent.click(screen.getByRole('button', { name: 'Pesquisar' }));

    expect(screen.getByRole('button', { name: 'Pesquisando…' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Pesquisando…' }));
    expect(getAudits).toHaveBeenCalledTimes(1);

    resolveSearch([]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeEnabled());
  });
});
