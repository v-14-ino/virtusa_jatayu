import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SkillTag } from '../components/SkillTag';

describe('SkillTag', () => {
  it('renders skill name and verified badge only when verified is true', () => {
    const { container, rerender } = render(
      <SkillTag name="Statistics" proficiency="Intermediate" verified />
    );

    expect(screen.getByText('Statistics')).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('bg-emerald-50');

    rerender(
      <SkillTag name="Statistics" proficiency="Intermediate" verified={false} />
    );
    expect(container.querySelector('svg')).not.toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveClass('bg-emerald-50');
  });

  it('renders remove button and invokes onRemove when provided', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();

    render(<SkillTag name="Python" onRemove={onRemove} />);

    const removeButton = screen.getByRole('button', { name: 'Remove Python' });
    expect(removeButton).toBeInTheDocument();
    await user.click(removeButton);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('does not render remove button when onRemove is omitted', () => {
    render(<SkillTag name="SQL" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
