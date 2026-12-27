import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/LoginPage';

const mockLogin = vi.fn();
const mockRegister = vi.fn();
const mockClearAuthError = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    authError: null,
    clearAuthError: mockClearAuthError,
    login: mockLogin,
    register: mockRegister,
  }),
}));

vi.mock('../api/client', () => ({
  fetchSkills: vi.fn().mockResolvedValue([
    { skill_id: 1, skill_name: 'Python', category: 'Programming' },
    { skill_id: 2, skill_name: 'SQL', category: 'Data' },
  ]),
  extractApiErrorMessage: (err: unknown) =>
    err instanceof Error ? err.message : 'Request failed',
}));

function renderLogin() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin.mockResolvedValue(undefined);
    mockRegister.mockResolvedValue(undefined);
  });

  it('renders Sign In and Register tabs', () => {
    renderLogin();
    const signInButtons = screen.getAllByRole('button', { name: 'Sign In' });
    expect(signInButtons.length).toBeGreaterThanOrEqual(1);
    expect(signInButtons[0]).toHaveAttribute('type', 'button');
    expect(screen.getByRole('button', { name: 'Register' })).toBeInTheDocument();
  });

  it('switches Register role toggle between Learner and Trainer fields', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: 'Register' }));
    expect(screen.getByRole('button', { name: 'Learner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trainer' })).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Specialization \/ Specific Role/i)
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Trainer' }));
    expect(
      screen.getByLabelText(/Specialization \/ Specific Role/i)
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Experience \(yrs\)/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Requested Qualifications \(\d+\/10\)/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Add Skill/i })).toBeInTheDocument();
  });

  it('toggles password input visibility between password and text', async () => {
    const user = userEvent.setup();
    renderLogin();

    const passwordInput = screen.getByLabelText(/^Password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('invokes mocked login on Sign In submit', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Email'), 'alex@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'Learner@123');
    const submitButtons = screen.getAllByRole('button', { name: 'Sign In' });
    await user.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'alex@example.com',
        password: 'Learner@123',
      });
    });
  });
});
