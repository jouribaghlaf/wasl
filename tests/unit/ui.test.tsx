import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { KpiCard } from '@/components/domain/KpiCard';
import { EvidenceList } from '@/components/domain/Evidence';
import { AboutPage } from '@/pages/AboutPage';
import { RecommendationCard } from '@/features/recommendations/RecommendationCard';
import { useWasl } from '@/stores/useWaslStore';

describe('UI components', () => {
  beforeEach(() => {
    localStorage.clear();
    useWasl.getState().reset();
  });

  it('renders a KPI card with its value', () => {
    render(<KpiCard label="إجمالي الشكاوى" value={105} hint="تجريبي" />);
    expect(screen.getByText('إجمالي الشكاوى')).toBeInTheDocument();
    expect(screen.getByText('105')).toBeInTheDocument();
  });

  it('renders explainable evidence and an empty state', () => {
    const { rerender } = render(<EvidenceList items={[{ kind: 'geo', label: 'تخصان الموقع نفسه', detail: 'منى — المخيم أ-112', weight: 0.2, supports: true }]} />);
    expect(screen.getByText('تخصان الموقع نفسه')).toBeInTheDocument();
    rerender(<EvidenceList items={[]} />);
    expect(screen.getByText('لا توجد أدلة مسجلة.')).toBeInTheDocument();
  });

  it('About page lists the four team members and the independence disclaimer', () => {
    render(<MemoryRouter><AboutPage /></MemoryRouter>);
    const team = screen.getByTestId('team');
    for (const name of ['جوري ماجد بغلف', 'رفال أحمد زين الدين', 'غدير سامي نفادي', 'رغد عناد الشريف']) expect(within(team).getByText(name)).toBeInTheDocument();
    expect(screen.getAllByText(/نموذج أولي مستقل/).length).toBeGreaterThan(0);
  });

  it('approving a recommendation from the card updates the store', async () => {
    const rec = useWasl.getState().state.recommendations.find((r) => r.status === 'proposed')!;
    render(<MemoryRouter><RecommendationCard rec={rec} index={0} defaultOpen /></MemoryRouter>);
    await userEvent.click(screen.getByTestId('approve'));
    expect(useWasl.getState().state.recommendations.find((r) => r.id === rec.id)!.status).toBe('approved');
  });
});
