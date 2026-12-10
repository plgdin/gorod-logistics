import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  emailNoticeSuffix,
  notifyCustomerStep,
  notifyCustomsDiscrepancy,
  notifySmtpBestEffort,
  requestEmailOtp,
  sendSmtpEmail,
} from './emailApi';
import { supabase } from './supabase';

describe('emailApi client helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats notice suffixes cleanly for sent and failed emails', () => {
    expect(emailNoticeSuffix({ sent: true, to: 'a@b.com' }, 'Customer')).toBe(
      ' Customer emailed (a@b.com).'
    );
    expect(emailNoticeSuffix({ sent: true }, 'Customer')).toBe(' Customer emailed.');
    expect(emailNoticeSuffix({ sent: false, error: 'Timeout' }, 'Customer')).toBe(
      ' (Email pending: Timeout)'
    );
  });

  it('posts OTP requests to /api/email and surfaces server errors', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    await requestEmailOtp('  user@company.com ', ' Anjali ');
    expect(fetchMock).toHaveBeenCalledWith('/api/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'otp',
        email: 'user@company.com',
        fullName: 'Anjali',
      }),
    });

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Invalid email' }), { status: 400 })
    );
    await expect(requestEmailOtp('bad')).rejects.toThrow('Invalid email');
  });

  it('requires a signed-in session for sendSmtpEmail and passes bearer token', async () => {
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValueOnce({
      data: { session: null },
      error: null,
    });
    await expect(
      sendSmtpEmail({ recipientRole: 'customer', subject: 'Hi', body: 'Test' })
    ).rejects.toThrow('Sign in before sending operational emails.');

    vi.spyOn(supabase.auth, 'getSession').mockResolvedValueOnce({
      data: { session: { access_token: 'tok-123' } as never },
      error: null,
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, to: 'client@co.in' }), { status: 200 })
    );

    const to = await sendSmtpEmail({
      recipientRole: 'customer',
      jobId: 'job-1',
      subject: 'Update',
      body: 'Body text',
    });
    expect(to).toBe('client@co.in');
    expect(fetchMock).toHaveBeenCalledWith('/api/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok-123',
      },
      body: JSON.stringify({
        action: 'notify',
        recipientRole: 'customer',
        to: undefined,
        jobId: 'job-1',
        subject: 'Update',
        body: 'Body text',
      }),
    });
  });

  it('builds customer step and customs discrepancy payloads via notifySmtpBestEffort', async () => {
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
      data: { session: { access_token: 'tok-123' } as never },
      error: null,
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ ok: true, to: 'target@co.in' }), { status: 200 })
    );

    const stepRes = await notifyCustomerStep(
      { id: 'j1', jobNumber: 'GL-1', boeNumber: 'BOE-1' },
      'Space Certificate Approved',
      '24 sqm allocated'
    );
    expect(stepRes).toEqual({ sent: true, to: 'target@co.in' });

    const discRes = await notifyCustomsDiscrepancy({
      jobId: 'j1',
      jobNumber: 'GL-1',
      boeNumber: 'BOE-1',
      customerName: 'Acme',
      title: 'Weight Discrepancy',
      details: ['Variance +8.2 kg'],
    });
    expect(discRes).toEqual({ sent: true, to: 'target@co.in' });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockRejectedValueOnce(new Error('Network down'));
    const failRes = await notifySmtpBestEffort({
      recipientRole: 'customer',
      subject: 'S',
      body: 'B',
    });
    expect(failRes).toEqual({ sent: false, error: 'Network down' });
  });
});
