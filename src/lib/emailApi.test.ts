import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  emailNoticeSuffix,
  notifyCustomerStep,
  notifyCustomsDiscrepancy,
  notifySmtpBestEffort,
  requestEmailOtp,
  requestSignupOtp,
  sendSmtpEmail,
  setCustomsBondOfficer,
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

  it('posts signup_otp registration verification requests to /api/email', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    await requestSignupOtp({
      email: ' new@importer.com ',
      password: 'Password123!',
      fullName: ' Anjali ',
      phone: ' +91 98765 ',
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'signup_otp',
        email: 'new@importer.com',
        password: 'Password123!',
        fullName: 'Anjali',
        phone: '+91 98765',
        department: undefined,
        badgeNumber: undefined,
      }),
    });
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

  it('calls set_bond_officer with bearer token', async () => {
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValueOnce({
      data: { session: { access_token: 'wk-tok' } as never },
      error: null,
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: true, email: 'new@customs.gov.in', fullName: 'Officer B' }),
        { status: 200 }
      )
    );

    const res = await setCustomsBondOfficer({
      email: 'new@customs.gov.in',
      fullName: 'Officer B',
    });
    expect(res).toEqual({ email: 'new@customs.gov.in', fullName: 'Officer B' });
    expect(fetchMock).toHaveBeenCalledWith('/api/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer wk-tok',
      },
      body: JSON.stringify({
        action: 'set_bond_officer',
        email: 'new@customs.gov.in',
        fullName: 'Officer B',
      }),
    });
  });
});
