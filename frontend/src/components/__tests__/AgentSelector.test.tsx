import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AgentSelector from '../AgentSelector';

describe('AgentSelector', () => {
  it('renders all four agents', () => {
    render(<AgentSelector selectedAgent="analyst" onAgentChange={() => {}} />);

    expect(screen.getByText('分析师')).toBeTruthy();
    expect(screen.getByText('球迷')).toBeTruthy();
    expect(screen.getByText('创意')).toBeTruthy();
    expect(screen.getByText('媒体')).toBeTruthy();
  });

  it('highlights the selected agent', () => {
    render(<AgentSelector selectedAgent="hupu" onAgentChange={() => {}} />);

    const hupuBtn = screen.getByText('球迷').closest('button');
    expect(hupuBtn).toHaveStyle({ color: '#FF6B35' });
  });

  it('calls onAgentChange when an agent is clicked', () => {
    const handleChange = vi.fn();
    render(<AgentSelector selectedAgent="analyst" onAgentChange={handleChange} />);

    fireEvent.click(screen.getByText('球迷'));
    expect(handleChange).toHaveBeenCalledWith('hupu');
  });
});
