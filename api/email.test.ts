import { describe, expect, it, vi } from 'vitest';
import {
  formatEmailHtml,
  handleEmailRequest,
  isValidEmail,
  type EmailEnv,
  type MailSender,
} from './email';

const baseEnv: EmailEnv = {
  SMTP_HOST: 'smtp.example.com',
  SMTP_PORT: '587',
  SMTP_USER: 'noreply@gorod.agency',
  SMTP_PASS: 'secret',
  VITE_SUPABASE_URL: 'https://demo.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  CUSTOMS_OFFICER_EMAIL: 'customs.trv@gov.in',
};

function makeFakeSupabase(options?: {
  otp?: string;
  userId?: string;
  profileRole?: string;
  officerEmail?: string;
  customerEmail?: string;
}) {
  const sentUserId = options?.userId ?? 'user-1';
  const upsertSpy = vi.fn(async () => ({ error: null }));
  const updateSpy = vi.fn(() => ({
    eq: () => ({ neq: async () => ({ error: null }) }),
  }));
  const auditSpy = vi.fn(async () => ({ error: null }));
  const createUserSpy = vi.fn(async () => ({
    data: { user: { id: 'new-officer-1' } },
    error: null,
  }));

  const admin = {
    auth: {
      admin: {
        generateLink: vi.fn(async () => ({
          data: { properties: { email_otp: options?.otp ?? '482910' } },
          error: null,
        })),
        createUser: createUserSpy,
      },
      getUser: vi.fn(async (token: string) =>
        token === 'valid-token'
          ? { data: { user: { id: sentUserId, email: 'buyer@importer.com' } }, error: null }
          : { data: { user: null }, error: { message: 'Invalid token' } }
      ),
    },
    from: vi.fn((table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            ilike: () => ({
              maybeSingle: async () => ({ data: null }),
            }),
            eq: (_col: string, val: string) => {
              if (val === sentUserId) {
                return {
                  maybeSingle: async () => ({
                    data: {
                      role: options?.profileRole ?? 'warehouse_keeper',
                      is_active: true,
                      full_name: 'Ankit Keeper',
                      badge_number: 'WK-01',
                    },
                  }),
                };
              }
              return {
                eq: () => ({
                  order: () => ({
                    limit: () => ({
                      maybeSingle: async () => ({
                        data: options?.officerEmail ? { email: options.officerEmail } : null,
                      }),
                    }),
                  }),
                }),
              };
            },
          }),
          update: updateSpy,
          upsert: upsertSpy,
        };
      }
      if (table === 'audit_logs') {
        return { insert: auditSpy };
      }
      if (table === 'jobs') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { customer_id: 'cust-1' } }),
            }),
          }),
        };
      }
      if (table === 'customers') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { contact_email: options?.customerEmail ?? 'buyer@importer.com' },
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    }),
  };

  return {
    url: 'https://demo.supabase.co',
    anonKey: 'anon-key',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    admin: admin as any,
  };
}

describe('api/email SMTP handler', () => {
  it('validates emails and escapes HTML cleanly', () => {
    expect(isValidEmail('user@company.com')).toBe(true);
    expect(isValidEmail('bad-email')).toBe(false);
    const html = formatEmailHtml('Notice <Test>', 'Line 1 & <script>');
    expect(html).toContain('Notice &lt;Test&gt;');
    expect(html).toContain('Line 1 &amp; &lt;script&gt;');
  });

  it('generates and sends a 6-digit OTP via SMTP', async () => {
    const sendMail = vi.fn(async () => ({ messageId: '1' }));
    const sender: MailSender = { sendMail };

    const res = await handleEmailRequest({
      method: 'POST',
      body: { action: 'otp', email: 'Customer@Example.com' },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'Gorod <noreply@gorod.agency>' }),
      supabaseFactory: () => makeFakeSupabase({ otp: '123456' }),
    });

    expect(res.status).toBe(200);
    expect(res.payload).toEqual({ ok: true });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toBe('customer@example.com');
    expect(mail.text).toContain('123456');
  });

  it('creates an unconfirmed account and emails a signup verification OTP', async () => {
    const sendMail = vi.fn(async () => ({ messageId: '1b' }));
    const sender: MailSender = { sendMail };
    const fakeSb = makeFakeSupabase({ otp: '918273' });

    const invalidPw = await handleEmailRequest({
      method: 'POST',
      body: { action: 'signup_otp', email: 'New@Importer.com', password: 'short' },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'Gorod <noreply@gorod.agency>' }),
      supabaseFactory: () => fakeSb,
    });
    expect(invalidPw.status).toBe(400);

    const res = await handleEmailRequest({
      method: 'POST',
      body: {
        action: 'signup_otp',
        email: 'New@Importer.com',
        password: 'StrongPassword1!',
        fullName: 'Anjali Menon',
        phone: '+91 98765 43210',
      },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'Gorod <noreply@gorod.agency>' }),
      supabaseFactory: () => fakeSb,
    });

    expect(res.status).toBe(200);
    expect(res.payload).toEqual({ ok: true });
    expect(fakeSb.admin?.auth.admin.generateLink).toHaveBeenCalledWith({
      type: 'signup',
      email: 'new@importer.com',
      password: 'StrongPassword1!',
      options: {
        data: {
          full_name: 'Anjali Menon',
          phone: '+91 98765 43210',
          department: 'Pending Assignment',
          badge_number: 'PENDING',
        },
      },
    });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toBe('new@importer.com');
    expect(mail.subject).toContain('918273');
    expect(mail.text).toContain('918273');
  });

  it('blocks unauthenticated notify requests and customer->customs spoofing', async () => {
    const sender: MailSender = { sendMail: vi.fn() };

    const unauth = await handleEmailRequest({
      method: 'POST',
      body: { action: 'notify', recipientRole: 'customer', subject: 'Hi', body: 'Test' },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'from@gorod.agency' }),
      supabaseFactory: () => makeFakeSupabase(),
    });
    expect(unauth.status).toBe(401);

    const forbidden = await handleEmailRequest({
      method: 'POST',
      authHeader: 'Bearer valid-token',
      body: { action: 'notify', recipientRole: 'customs', subject: 'Alert', body: 'Test' },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'from@gorod.agency' }),
      supabaseFactory: () => makeFakeSupabase({ profileRole: 'customer' }),
    });
    expect(forbidden.status).toBe(403);

    const crossCustomer = await handleEmailRequest({
      method: 'POST',
      authHeader: 'Bearer valid-token',
      body: {
        action: 'notify',
        recipientRole: 'customer',
        to: 'other@company.com',
        subject: 'Alert',
        body: 'Test',
      },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'from@gorod.agency' }),
      supabaseFactory: () => makeFakeSupabase({ profileRole: 'customer' }),
    });
    expect(crossCustomer.status).toBe(403);
  });

  it('routes discrepancy alerts to active Customs Bond Officer and notices to customer', async () => {
    const sendMail = vi.fn(async () => ({ messageId: '2' }));
    const sender: MailSender = { sendMail };

    const customsRes = await handleEmailRequest({
      method: 'POST',
      authHeader: 'Bearer valid-token',
      body: {
        action: 'notify',
        recipientRole: 'customs',
        jobId: 'job-1',
        subject: 'Discrepancy Flagged',
        body: 'Weight variance +8.2 kg',
      },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'from@gorod.agency' }),
      supabaseFactory: () =>
        makeFakeSupabase({
          profileRole: 'admin_compliance',
          officerEmail: 'officer@customs.gov.in',
        }),
    });

    expect(customsRes.status).toBe(200);
    expect(customsRes.payload).toEqual({ ok: true, to: 'officer@customs.gov.in' });

    const customerRes = await handleEmailRequest({
      method: 'POST',
      authHeader: 'Bearer valid-token',
      body: {
        action: 'notify',
        recipientRole: 'customer',
        jobId: 'job-1',
        subject: 'GRA Issued',
        body: 'Your cargo is binned.',
      },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'from@gorod.agency' }),
      supabaseFactory: () => makeFakeSupabase({ customerEmail: 'client@imports.in' }),
    });

    expect(customerRes.status).toBe(200);
    expect(customerRes.payload).toEqual({ ok: true, to: 'client@imports.in' });
  });

  it('allows only warehouse_keeper to change the Customs Bond Officer', async () => {
    const sender: MailSender = { sendMail: vi.fn() };

    const denied = await handleEmailRequest({
      method: 'POST',
      authHeader: 'Bearer valid-token',
      body: { action: 'set_bond_officer', email: 'new.officer@customs.gov.in' },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'from@gorod.agency' }),
      supabaseFactory: () => makeFakeSupabase({ profileRole: 'admin_compliance' }),
    });
    expect(denied.status).toBe(403);

    const updated = await handleEmailRequest({
      method: 'POST',
      authHeader: 'Bearer valid-token',
      body: {
        action: 'set_bond_officer',
        email: 'New.Officer@customs.gov.in',
        fullName: 'Supt. R. Nair',
      },
      env: baseEnv,
      transportFactory: () => ({ sender, from: 'from@gorod.agency' }),
      supabaseFactory: () => makeFakeSupabase({ profileRole: 'warehouse_keeper' }),
    });
    expect(updated.status).toBe(200);
    expect(updated.payload).toEqual({
      ok: true,
      email: 'new.officer@customs.gov.in',
      fullName: 'Supt. R. Nair',
    });
  });
});
