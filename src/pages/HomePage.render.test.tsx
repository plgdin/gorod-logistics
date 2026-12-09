import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { HomePage } from './HomePage';
import { DEMO } from '../features/livedesk/useDeskSimulation';

describe('HomePage — Live Desk', () => {
  const html = renderToString(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );

  it('opens on the Live Desk console rather than stock photography', () => {
    expect(html).toContain('data-testid="live-desk-card"');
    // The hero must not pull a remote image — LCP stays the H1 text.
    const hero = html.slice(0, html.indexOf('id="pipeline"'));
    expect(hero).not.toContain('images.unsplash.com');
  });

  it('carries the hero copy and licence', () => {
    expect(html).toContain('Cargo you can');
    expect(html).toContain('audit.');
    expect(html).toContain('every kilo, BOE and gatepass accounted for');
    expect(html).toContain(DEMO.licence);
  });

  it('renders the statutory pipeline with real SOP references', () => {
    expect(html).toContain('SOP 4.1.1');
    expect(html).toContain('SOP 4.1.8');
    expect(html).toContain('SOP 4.2.6');
    expect(html).toContain('/sop/GL-BWH-SOP-01.pdf');
  });

  it('labels the console as demonstration data', () => {
    expect(html).toContain('demonstration record · not a live consignment');
    expect(html).toContain('sr-only');
  });

  it('links the tariff section out to the real calculator', () => {
    expect(html).toContain('href="/tariffs/sea-cargo"');
  });

  it('keeps a single h1 and numbers the sections in order', () => {
    expect(html.match(/<h1/g)?.length).toBe(1);
    // SSR escapes the typographic apostrophe in "you're".
    for (const eyebrow of [
      '01 / What you',
      '02 / Services',
      '03 / Published rates',
      '04 / The facility',
      '05 / Contact',
    ]) {
      expect(html).toContain(eyebrow);
    }
  });
});
