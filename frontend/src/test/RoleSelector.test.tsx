import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RoleSelector } from '../components/RoleSelector';
import type { Role, Skill } from '../types';

const SAMPLE_SKILLS: Skill[] = [
  { skill_id: 1, skill_name: 'Python', category: 'Programming' },
  { skill_id: 2, skill_name: 'SQL', category: 'Data' },
  { skill_id: 3, skill_name: 'Statistics', category: 'Data' },
];

const SAMPLE_ROLES: Role[] = [
  {
    role_id: 1,
    role_name: 'Data Analyst',
    category: 'Data & Analytics',
    is_custom: false,
    required_skills: [
      { skill_id: 1, skill_name: 'Python', required_proficiency: 'Intermediate' },
      { skill_id: 2, skill_name: 'SQL', required_proficiency: 'Intermediate' },
    ],
  },
  {
    role_id: 2,
    role_name: 'Backend Developer',
    category: 'Software Engineering',
    is_custom: false,
    required_skills: [
      { skill_id: 1, skill_name: 'Python', required_proficiency: 'Advanced' },
    ],
  },
];

describe('RoleSelector', () => {
  it('renders search input and filters role options when typing', async () => {
    const user = userEvent.setup();
    const searchRoles = vi.fn(async (query: string) =>
      SAMPLE_ROLES.filter((role) =>
        role.role_name.toLowerCase().includes(query.toLowerCase())
      )
    );
    const resolveRole = vi.fn();
    const onConfirmRole = vi.fn();

    render(
      <RoleSelector
        initialRoles={SAMPLE_ROLES}
        skills={SAMPLE_SKILLS}
        currentRole={null}
        searchRoles={searchRoles}
        resolveRole={resolveRole}
        onConfirmRole={onConfirmRole}
      />
    );

    const input = screen.getByLabelText(/Target Role/i);
    await user.click(input);
    await user.type(input, 'Backend');

    await waitFor(() => {
      expect(searchRoles).toHaveBeenCalledWith('Backend');
    });
    expect(screen.getByRole('button', { name: /Backend Developer/i })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Data Analyst/i })
    ).not.toBeInTheDocument();
  });

  it('shows Use custom role option for unknown custom role text', async () => {
    const user = userEvent.setup();
    const searchRoles = vi.fn().mockResolvedValue([]);

    render(
      <RoleSelector
        initialRoles={SAMPLE_ROLES}
        skills={SAMPLE_SKILLS}
        currentRole={null}
        searchRoles={searchRoles}
        resolveRole={vi.fn()}
        onConfirmRole={vi.fn()}
      />
    );

    const input = screen.getByLabelText(/Target Role/i);
    await user.click(input);
    await user.type(input, 'Quantum Platform Architect');

    expect(
      await screen.findByRole('button', {
        name: /Use custom role:.*Quantum Platform Architect/i,
      })
    ).toBeInTheDocument();
  });

  it('invokes onConfirmRole with exact role payload when selecting an existing role', async () => {
    const user = userEvent.setup();
    const onConfirmRole = vi.fn();
    const searchRoles = vi.fn().mockResolvedValue(SAMPLE_ROLES);

    render(
      <RoleSelector
        initialRoles={SAMPLE_ROLES}
        skills={SAMPLE_SKILLS}
        currentRole={null}
        searchRoles={searchRoles}
        resolveRole={vi.fn()}
        onConfirmRole={onConfirmRole}
      />
    );

    const input = screen.getByLabelText(/Target Role/i);
    await user.click(input);
    await user.click(await screen.findByRole('button', { name: /Data Analyst/i }));

    expect(onConfirmRole).toHaveBeenCalledWith({
      match_type: 'exact',
      confidence: 1.0,
      role: {
        role_id: 1,
        role_name: 'Data Analyst',
        category: 'Data & Analytics',
        is_custom: false,
        required_skills: SAMPLE_ROLES[0].required_skills,
      },
    });
  });
});
