import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('app smoke', () => {
  it('shows a 404 page with a way home for an unknown address', async () => {
    window.history.pushState({}, '', '/ne-obstaja');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Stran ne obstaja' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nazaj domov' })).toBeInTheDocument();
  });

  it('opens in Slovenian with labelled fields and the consent check on registration', async () => {
    window.history.pushState({}, '', '/register');
    render(<App />);
    expect(await screen.findByLabelText('Ime')).toHaveAttribute('autocomplete', 'given-name');
    expect(screen.getByLabelText('Geslo')).not.toHaveAttribute('placeholder');
    expect(screen.getByRole('radio', { name: 'Mlajši sem od 15 let' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'pravilnik o zasebnosti' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Pokaži geslo' })).toHaveLength(2);
  });
});
