import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { HomePage } from './HomePage';
import { DEMO } from '../features/livedesk/useDeskSimulation';

describe('HomePage — Redesigned Landing & Live Desk', () => {
  const html = renderToString(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );

  it('renders the custom Gorod container hero and yellow stat card', () => {
    expect(html).toContain('/hero-container.jpg');
    expect(html).toContain('Reliable');
    expect(html).toContain('Logistics for a');
    expect(html).toContain('Moving World');
    expect(html).toContain('Get In Touch');
    expect(html).toContain('TRV1U001');
  });

  it('renders the 4-card dark services grid with featured yellow card', () => {
    expect(html).toContain('Reliable Logistics Built Around Your Business');
    expect(html).toContain('Worldwide Logistics Reach');
    expect(html).toContain('Real-Time Audit &amp; Tracking');
    expect(html).toContain('Fast &amp; Reliable Clearance');
    expect(html).toContain('End-To-End Solutions');
  });

  it('renders the Live Desk console and statutory pipeline with SOP references', () => {
    expect(html).toContain('data-testid="live-desk-card"');
    expect(html).toContain(DEMO.licence);
    expect(html).toContain('SOP 4.1.1');
    expect(html).toContain('SOP 4.1.8');
    expect(html).toContain('SOP 4.2.6');
    expect(html).toContain('/sop/GL-BWH-SOP-01.pdf');
    expect(html).toContain('demonstration record · not a live consignment');
  });

  it('links the tariff section out to the real calculator', () => {
    expect(html).toContain('href="/tariffs/sea-cargo"');
    expect(html).toContain('href="/tariffs/air-cargo"');
  });

  it('keeps a single h1', () => {
    expect(html.match(/<h1/g)?.length).toBe(1);
  });
});
