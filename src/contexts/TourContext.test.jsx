import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ profile: undefined, completeOnboarding: vi.fn() }));

vi.mock('./AuthContext', () => ({
  useAuth: () => ({ userProfile: auth.profile, completeOnboarding: auth.completeOnboarding }),
}));
vi.mock('../i18n', () => ({ useI18n: () => ({ t: (key) => key }) }));

import { TourProvider } from './TourContext';

function renderTour() {
  return render(
    <TourProvider>
      <p>app</p>
    </TourProvider>,
  );
}

describe('first-visit guide', () => {
  beforeEach(() => {
    auth.completeOnboarding = vi.fn(() => Promise.resolve());
  });

  it('opens by itself for a new account, walks forward and records the dismissal', async () => {
    auth.profile = { onboardingDone: false };
    renderTour();

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Dobrodošel v Scribe')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Naprej' }));
    expect(screen.getByText('Meni vodi po aplikaciji')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Preskoči' }));
    expect(auth.completeOnboarding).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays closed for an account that already has no onboarding flag', () => {
    auth.profile = { onboardingDone: undefined };
    renderTour();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
