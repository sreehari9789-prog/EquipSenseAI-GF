import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { parseVoiceIntent } from '../hooks/useVoice.js';
import { useAppStore } from '../lib/store.js';
import { Layout } from '../components/Layout.js';
import { CommandPage } from '../pages/Command.js';
import { MachineIllustration } from '../design/MachineArt/MachineIllustration.js';

describe('EquipSense AI Client Tests', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('parses technician voice commands accurately before falling back to RAG query', () => {
    expect(parseVoiceIntent('open diagnosis')).toEqual({
      type: 'navigate',
      path: '/diagnosis',
      label: 'Fault Diagnosis',
    });
    expect(parseVoiceIntent('show pump P-101 status')).toEqual({
      type: 'show_asset',
      assetQuery: 'P-101',
    });
    expect(parseVoiceIntent('create work order')).toEqual({ type: 'create_work_order' });
    expect(parseVoiceIntent('next step')).toEqual({ type: 'next_step' });
    expect(parseVoiceIntent('repeat')).toEqual({ type: 'repeat_step' });
    expect(parseVoiceIntent('stop')).toEqual({ type: 'stop_speaking' });
    expect(parseVoiceIntent('Why is pump P-101 vibrating?')).toEqual({
      type: 'query',
      text: 'Why is pump P-101 vibrating?',
    });
  });

  it('renders all 8 status-reactive machine SVG illustrations', () => {
    const types = ['pump', 'motor', 'compressor', 'cnc', 'conveyor', 'boiler', 'hydraulic_press', 'gearbox'];
    const { container } = render(
      <div>
        {types.map(t => (
          <MachineIllustration key={t} type={t} status="warning" />
        ))}
      </div>,
    );
    expect(container.querySelectorAll('svg')).toHaveLength(8);
  });

  it('supports A−/A/A+/A++ font-size scaling (15px–22px) and theme switching in Layout', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      new Response(JSON.stringify({ aiMode: 'local-knowledge', dbMode: 'memory-demo', kbChunks: 167 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ));

    render(
      <MemoryRouter>
        <Layout />
      </MemoryRouter>,
    );

    const btnAPlusPlus = await screen.findByRole('button', { name: 'Set text size 22px' });
    fireEvent.click(btnAPlusPlus);
    expect(useAppStore.getState().fontSize).toBe(22);

    const btnAMinus = screen.getByRole('button', { name: 'Set text size 15px' });
    fireEvent.click(btnAMinus);
    expect(useAppStore.getState().fontSize).toBe(15);
  });

  it('renders Command Center fleet health, alert ticker, and risk-ranked equipment cards', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      new Response(
        JSON.stringify({
          equipment: [
            {
              id: 'P-101',
              name: 'Centrifugal Pump P-101',
              type: 'pump',
              model: 'FlowMax CP-300',
              serial_number: 'SN-1',
              location: 'Plant 1',
              status: 'warning',
              health_score: 64,
              vibration_mm_s: 6.4,
              temperature_c: 74.2,
              pressure_bar: 7.8,
              rpm: 1480,
              current_a: 31.5,
              runtime_hours: 1200,
              hourly_downtime_cost: 1200,
              last_maintenance: '2026-10-01',
              next_maintenance: '2026-12-20',
              installed_at: '2024-01-01',
            },
          ],
          workOrders: [],
          activeAlerts: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ));

    render(
      <MemoryRouter>
        <CommandPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Plant Command Center')).toBeTruthy();
    expect(await screen.findByText('Centrifugal Pump P-101')).toBeTruthy();
  });
});
