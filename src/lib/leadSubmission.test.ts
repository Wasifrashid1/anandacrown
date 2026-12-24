import { afterEach, describe, expect, it, vi } from 'vitest';
import { submitLead } from './leadSubmission';

describe('submitLead', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('posts normalized payloads and deduplicates blur/submit repeats', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const lead = {
      name: '  Ananda Test  ',
      phone: '+91 98765 43210',
      cta: 'book_visit',
      timestamp: new Date('2026-12-24T08:00:00Z'),
      city: ' Mohali ',
      flatType: ' 3 BHK ',
      budget: ' 2 to 3 Crore ',
    };

    await Promise.all([submitLead(lead), submitLead(lead)]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(import.meta.env.VITE_GOOGLE_SCRIPT_URL || 'https://script.google.com/macros/s/AKfycbyK6A37fdqOSsnQ7k-Pb1Qfy3rSHAsFPufdxz7U_wlYNL9LhRx4YuRH_Yd22Cc5jLhuZw/exec');
    expect(options).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      keepalive: true,
    });
    expect(JSON.parse(options.body)).toEqual({
      name: 'Ananda Test',
      phone: '9876543210',
      timestamp: '2026-12-24T08:00:00.000Z',
      cta: 'book_visit',
      city: 'Mohali',
      flattype: '3 BHK',
      flatType: '3 BHK',
      budget: '2 to 3 Crore',
    });
  });
});