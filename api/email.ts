import nodemailer from 'nodemailer';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

interface HttpReq extends AsyncIterable<Uint8Array | string> {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface HttpRes {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (chunk?: string) => void;
}

export type EmailRecipientRole = 'customer' | 'customs';

export interface EmailRequestBody {
  action?: 'otp' | 'signup_otp' | 'notify' | 'set_bond_officer';
  email?: string;
  password?: string;
  fullName?: string;
  phone?: string;
  department?: string;
  badgeNumber?: string;
  recipientRole?: EmailRecipientRole;
  to?: string;
  jobId?: string;
  subject?: string;
  body?: string;
}

export interface EmailEnv {
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_SECURE?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  CUSTOMS_OFFICER_EMAIL?: string;
}

export interface MailSender {
  sendMail: (mail: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }) => Promise<unknown>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: unknown): value is string {
  return typeof value === 'string' && EMAIL_RE.test(value.trim());
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatEmailHtml(subject: string, body: string): string {
  const paragraphs = body
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px;line-height:1.55;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
    .join('');

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#191919;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #d8d8d8;border-top:3px solid #852929;padding:24px;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#852929;margin-bottom:8px;">
        Gorod Logistics &middot; TRV1U001
      </div>
      <h2 style="margin:0 0 16px;font-size:18px;line-height:1.3;color:#191919;">${escapeHtml(subject)}</h2>
      <div style="font-size:14px;color:#2b2b2b;">${paragraphs}</div>
      <hr style="border:none;border-top:1px solid #e5e5e5;margin:20px 0 12px;" />
      <div style="font-size:11px;color:#666666;">
        Customs Bonded Warehouse TRV1U001 &middot; Bond No. 2002591018 &middot; Directorate of Port, Valiyathura, Thiruvananthapuram
      </div>
    </div>
  </body>
</html>`;
}

function stripQuotes(value?: string): string {
  return (value || '').trim().replace(/^["']|["']$/g, '').trim();
}

export function createSmtpTransport(env: EmailEnv): { sender: MailSender; from: string } {
  const host = stripQuotes(env.SMTP_HOST);
  const user = stripQuotes(env.SMTP_USER);
  const rawPass = env.SMTP_PASS;
  if (!host || !user || !rawPass) {
    throw new Error('SMTP is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS.');
  }

  const parsedPort = Number(stripQuotes(env.SMTP_PORT) || 587);
  const port = Number.isFinite(parsedPort) ? parsedPort : 587;
  // Port 465 always uses implicit TLS; port 587 always uses STARTTLS
  const secure =
    port === 465 ? true : port === 587 ? false : stripQuotes(env.SMTP_SECURE) === 'true';
  const pass = host.toLowerCase().includes('gmail')
    ? stripQuotes(rawPass).replace(/\s+/g, '')
    : rawPass;
  const from = stripQuotes(env.SMTP_FROM) || `Gorod Logistics <${user}>`;

  return {
    sender: nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    }),
    from,
  };
}

function getSupabaseClients(env: EmailEnv): {
  url: string;
  anonKey: string;
  admin: SupabaseClient | null;
} {
  const url = stripQuotes(env.SUPABASE_URL || env.VITE_SUPABASE_URL).replace(/\/+$/, '');
  const anonKey = stripQuotes(env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY);
  const serviceKey = stripQuotes(env.SUPABASE_SERVICE_ROLE_KEY);

  if (!url) {
    throw new Error('Supabase URL is not configured on the server.');
  }

  return {
    url,
    anonKey,
    admin: serviceKey ? createClient(url, serviceKey, { auth: { persistSession: false } }) : null,
  };
}

async function resolveNotifyRecipient(
  body: EmailRequestBody,
  env: EmailEnv,
  db: SupabaseClient | null
): Promise<string> {
  if (isValidEmail(body.to)) {
    return body.to.trim();
  }

  if (body.recipientRole === 'customer' && body.jobId && db) {
    const { data: job } = await db
      .from('jobs')
      .select('customer_id')
      .eq('id', body.jobId)
      .maybeSingle<{ customer_id: string }>();

    if (job?.customer_id) {
      const { data: customer } = await db
        .from('customers')
        .select('contact_email')
        .eq('id', job.customer_id)
        .maybeSingle<{ contact_email: string }>();
      if (isValidEmail(customer?.contact_email)) {
        return customer.contact_email.trim();
      }
    }
  }

  if (body.recipientRole === 'customs') {
    if (db) {
      const { data: officer } = await db
        .from('profiles')
        .select('email')
        .eq('role', 'customs_bond_officer')
        .eq('is_active', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle<{ email: string }>();
      if (isValidEmail(officer?.email)) {
        return officer.email.trim();
      }
    }
    if (isValidEmail(env.CUSTOMS_OFFICER_EMAIL)) {
      return env.CUSTOMS_OFFICER_EMAIL.trim();
    }
    return 'bond.officer@customs.gov.in';
  }

  throw new Error('Could not determine a valid recipient email address.');
}

export async function handleEmailRequest(input: {
  method?: string;
  authHeader?: string;
  body: EmailRequestBody;
  env: EmailEnv;
  transportFactory?: (env: EmailEnv) => { sender: MailSender; from: string };
  supabaseFactory?: (env: EmailEnv) => {
    url: string;
    anonKey: string;
    admin: SupabaseClient | null;
  };
}): Promise<{ status: number; payload: Record<string, unknown> }> {
  if (input.method !== 'POST') {
    return { status: 405, payload: { error: 'Method not allowed' } };
  }

  const { body, env } = input;
  const makeTransport = input.transportFactory || createSmtpTransport;
  const makeSupabase = input.supabaseFactory || getSupabaseClients;

  try {
    const { sender, from } = makeTransport(env);
    const { url, anonKey, admin } = makeSupabase(env);

    if (body.action === 'otp' || body.action === 'signup_otp') {
      if (!isValidEmail(body.email)) {
        return { status: 400, payload: { error: 'Enter a valid email address.' } };
      }
      if (!admin) {
        return {
          status: 500,
          payload: {
            error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY required to issue verification OTPs.',
          },
        };
      }

      const email = body.email.trim().toLowerCase();
      let linkResult:
        | { data: { properties?: { email_otp?: string } | null } | null; error: { message?: string } | null };

      if (body.action === 'signup_otp') {
        if (typeof body.password !== 'string' || body.password.length < 8) {
          return { status: 400, payload: { error: 'Password must be at least 8 characters.' } };
        }
        const meta: Record<string, string> = {};
        if (body.fullName?.trim()) meta.full_name = body.fullName.trim();
        if (body.phone?.trim()) meta.phone = body.phone.trim();
        if (body.department?.trim()) meta.department = body.department.trim();
        if (body.badgeNumber?.trim()) meta.badge_number = body.badgeNumber.trim();
        const hasMetadata = Object.keys(meta).length > 0;
        if (hasMetadata) {
          meta.department = meta.department || 'Pending Assignment';
          meta.badge_number = meta.badge_number || 'PENDING';
        }
        linkResult = await admin.auth.admin.generateLink({
          type: 'signup',
          email,
          password: body.password,
          options: hasMetadata ? { data: meta } : undefined,
        });
      } else {
        const fullName = body.fullName?.trim();
        linkResult = await admin.auth.admin.generateLink({
          type: 'magiclink',
          email,
          options: fullName ? { data: { full_name: fullName } } : undefined,
        });
      }

      const { data, error } = linkResult;
      const otp = data?.properties?.email_otp;
      if (error || !otp) {
        const rawErr = error?.message || 'Could not generate a verification OTP.';
        const friendlyErr = /already\s+been\s+registered/i.test(rawErr)
          ? 'An account with this email already exists. Please sign in.'
          : rawErr;
        return {
          status: 400,
          payload: { error: friendlyErr },
        };
      }

      const subject =
        body.action === 'signup_otp'
          ? `Verify your Gorod Logistics account: ${otp}`
          : `Your Gorod Logistics verification code: ${otp}`;
      const text =
        body.action === 'signup_otp'
          ? [
              `Your ${otp.length}-digit email verification code for Gorod Logistics is: ${otp}`,
              '',
              'Enter this code on the verification screen to verify your email and activate your account. If you did not create an account, ignore this email.',
            ].join('\n')
          : [
              `Your ${otp.length}-digit sign-in code for Gorod Logistics is: ${otp}`,
              '',
              'Enter this code on the sign-in page to access your portal. If you did not request this code, ignore this email.',
            ].join('\n');

      await sender.sendMail({
        from,
        to: email,
        subject,
        text,
        html: formatEmailHtml(subject, text),
      });

      return { status: 200, payload: { ok: true } };
    }

    if (body.action === 'set_bond_officer') {
      const token = input.authHeader?.replace(/^Bearer\s+/i, '').trim();
      if (!token) {
        return { status: 401, payload: { error: 'Authentication required.' } };
      }
      if (!admin) {
        return {
          status: 500,
          payload: { error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY.' },
        };
      }
      if (!isValidEmail(body.email)) {
        return { status: 400, payload: { error: 'Enter a valid Customs Bond Officer email.' } };
      }

      const { data: userData, error: authErr } = await admin.auth.getUser(token);
      if (authErr || !userData?.user) {
        return { status: 401, payload: { error: 'Invalid or expired session.' } };
      }

      const { data: caller } = await admin
        .from('profiles')
        .select('role, is_active, full_name, badge_number')
        .eq('id', userData.user.id)
        .maybeSingle<{
          role: string;
          is_active: boolean;
          full_name?: string;
          badge_number?: string;
        }>();

      if (!caller?.is_active || caller.role !== 'warehouse_keeper') {
        return {
          status: 403,
          payload: { error: 'Only the Warehouse Keeper can change the Customs Bond Officer.' },
        };
      }

      const email = body.email.trim().toLowerCase();
      const fullName = body.fullName?.trim() || 'Customs Bond Officer';

      const { data: existing } = await admin
        .from('profiles')
        .select('id')
        .ilike('email', email)
        .maybeSingle<{ id: string }>();

      if (existing?.id === userData.user.id) {
        return {
          status: 400,
          payload: { error: 'You cannot reassign your own Warehouse Keeper account.' },
        };
      }

      let targetId = existing?.id;
      if (!targetId) {
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email,
          email_confirm: true,
          app_metadata: { provisioned_by: 'admin' },
          user_metadata: {
            role: 'customs_bond_officer',
            full_name: fullName,
            department: 'Indian Customs',
            badge_number: 'CUSTOMS',
          },
        });
        if (createErr || !created?.user) {
          return {
            status: 400,
            payload: { error: createErr?.message || 'Could not provision Bond Officer account.' },
          };
        }
        targetId = created.user.id;
      }

      const nowIso = new Date().toISOString();
      const { error: deactivateErr } = await admin
        .from('profiles')
        .update({ is_active: false, updated_at: nowIso })
        .eq('role', 'customs_bond_officer')
        .neq('id', targetId);
      if (deactivateErr) {
        return { status: 500, payload: { error: deactivateErr.message } };
      }

      const { error: upsertErr } = await admin.from('profiles').upsert(
        {
          id: targetId,
          email,
          full_name: fullName,
          role: 'customs_bond_officer',
          department: 'Indian Customs',
          badge_number: 'CUSTOMS',
          is_active: true,
          updated_at: nowIso,
        },
        { onConflict: 'id' }
      );
      if (upsertErr) {
        return { status: 500, payload: { error: upsertErr.message } };
      }

      await admin.from('audit_logs').insert({
        entity_type: 'profile',
        entity_id: targetId,
        action: 'CUSTOMS_BOND_OFFICER_UPDATED',
        performed_by: userData.user.id,
        performed_by_name: caller.full_name || null,
        performed_by_role: caller.role,
        performed_by_badge: caller.badge_number || null,
        details: { email, full_name: fullName },
      });

      return { status: 200, payload: { ok: true, email, fullName } };
    }

    if (body.action === 'notify') {
      const token = input.authHeader?.replace(/^Bearer\s+/i, '').trim();
      if (!token) {
        return { status: 401, payload: { error: 'Authentication required.' } };
      }

      const verifier = admin || (anonKey ? createClient(url, anonKey, { auth: { persistSession: false } }) : null);
      if (!verifier) {
        return { status: 500, payload: { error: 'Supabase verification client not configured.' } };
      }

      const { data: userData, error: authErr } = await verifier.auth.getUser(token);
      if (authErr || !userData?.user) {
        return { status: 401, payload: { error: 'Invalid or expired session.' } };
      }

      const db =
        admin ||
        createClient(url, anonKey, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false },
        });

      const { data: profile } = await db
        .from('profiles')
        .select('role, is_active, customer_id')
        .eq('id', userData.user.id)
        .maybeSingle<{ role: string; is_active: boolean; customer_id?: string | null }>();

      if (!profile?.is_active) {
        return { status: 403, payload: { error: 'Active account required.' } };
      }

      if (body.recipientRole === 'customs' && profile.role === 'customer') {
        return { status: 403, payload: { error: 'Only internal warehouse staff can email Customs.' } };
      }

      const subject = body.subject?.trim();
      const text = body.body?.trim();
      if (!subject || !text) {
        return { status: 400, payload: { error: 'Email subject and body are required.' } };
      }

      const to = await resolveNotifyRecipient(body, env, db);
      if (profile.role === 'customer') {
        const allowed = new Set<string>();
        if (userData.user.email) allowed.add(userData.user.email.trim().toLowerCase());
        if (profile.customer_id) {
          const { data: cust } = await db
            .from('customers')
            .select('contact_email')
            .eq('id', profile.customer_id)
            .maybeSingle<{ contact_email: string }>();
          if (cust?.contact_email) allowed.add(cust.contact_email.trim().toLowerCase());
        }
        if (!allowed.has(to.toLowerCase())) {
          return { status: 403, payload: { error: 'Customers may only trigger notifications to their own email.' } };
        }
      }
      await sender.sendMail({
        from,
        to,
        subject,
        text,
        html: formatEmailHtml(subject, text),
      });

      return { status: 200, payload: { ok: true, to } };
    }

    return { status: 400, payload: { error: 'Invalid email action.' } };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send email.';
    return { status: 500, payload: { error: message } };
  }
}

async function readJsonBody(req: HttpReq): Promise<EmailRequestBody> {
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    return trimmed ? (JSON.parse(trimmed) as EmailRequestBody) : {};
  }
  if (req.body && typeof req.body === 'object') {
    return req.body as EmailRequestBody;
  }
  const decoder = new TextDecoder();
  let raw = '';
  for await (const chunk of req) {
    raw += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
  }
  raw = (raw + decoder.decode()).trim();
  return raw ? (JSON.parse(raw) as EmailRequestBody) : {};
}

export default async function handler(req: HttpReq, res: HttpRes): Promise<void> {
  let body: EmailRequestBody = {};
  try {
    body = await readJsonBody(req);
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
    return;
  }

  const env = (globalThis as { process?: { env?: EmailEnv } }).process?.env || {};
  const result = await handleEmailRequest({
    method: req.method,
    authHeader: typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
    body,
    env,
  });

  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(result.payload));
}
