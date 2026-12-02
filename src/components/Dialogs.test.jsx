import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import DialogHost, { alertDialog, confirmDialog } from './Dialogs';

describe('custom dialogs', () => {
  it('confirms only through the delete button and cancels otherwise', async () => {
    render(<DialogHost />);
    let answer;
    act(() => { confirmDialog({ title: 'Izbrišem ta zapisek?' }).then((value) => { answer = value; }); });
    expect(await screen.findByRole('heading', { name: 'Izbrišem ta zapisek?' })).toBeInTheDocument();
    expect(screen.getByText('Tega ni mogoče razveljaviti.')).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Prekliči' })));
    expect(answer).toBe(false);

    act(() => { confirmDialog({ title: 'Izbrišem kartico?' }).then((value) => { answer = value; }); });
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Izbriši' })));
    expect(answer).toBe(true);
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('shows an alert with one OK button', async () => {
    render(<DialogHost />);
    let closed = false;
    act(() => { alertDialog({ title: 'Shranjevanje ni uspelo' }).then(() => { closed = true; }); });
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'V redu' })));
    expect(closed).toBe(true);
  });
});
