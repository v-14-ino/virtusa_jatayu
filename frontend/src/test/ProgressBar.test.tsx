import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressBar } from '../components/ProgressBar';

describe('ProgressBar', () => {
  it('renders percentage text and matching bar width', () => {
    render(<ProgressBar percent={65} label="Course Progress" />);

    expect(screen.getByText('Course Progress')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();

    const bar = screen.getByRole('progressbar', { name: 'Course Progress' });
    expect(bar).toHaveAttribute('aria-valuenow', '65');
    expect(bar.firstElementChild).toHaveStyle({ width: '65%' });
  });

  it('handles 0% and 100% edge cases cleanly', () => {
    const { rerender } = render(<ProgressBar percent={0} />);

    expect(screen.getByText('0%')).toBeInTheDocument();
    const barZero = screen.getByRole('progressbar');
    expect(barZero).toHaveAttribute('aria-valuenow', '0');
    expect(barZero.firstElementChild).toHaveStyle({ width: '0%' });

    rerender(<ProgressBar percent={100} />);
    expect(screen.getByText('100%')).toBeInTheDocument();
    const barFull = screen.getByRole('progressbar');
    expect(barFull).toHaveAttribute('aria-valuenow', '100');
    expect(barFull.firstElementChild).toHaveStyle({ width: '100%' });
  });
});
