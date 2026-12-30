import { supabase } from './supabase';

export type EmailRecipientRole = 'customer' | 'customs';

export interface SmtpNotificationInput {
  recipientRole: EmailRecipientRole;
  to?: string;
  jobId?: string;
  subject: string;
  body: string;
}

async function postEmailApi(
  payload: Record<string, unknown>,
  accessToken?: string
): Promise<{ ok?: boolean; to?: string; email?: string; fullName?: string; error?: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch('/api/email', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    to?: string;
    email?: string;
    fullName?: string;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Email request failed (${res.status}).`);
  }
  return data;
}

export async function requestEmailOtp(email: string, fullName?: string): Promise<void> {
  await postEmailApi({
    action: 'otp',
    email: email.trim(),
    fullName: fullName?.trim() || undefined,
  });
}

export interface SignupOtpInput {
  email: string;
  password: string;
  fullName?: string;
  phone?: string;
  department?: string;
  badgeNumber?: string;
}

export async function requestSignupOtp(input: SignupOtpInput): Promise<void> {
  await postEmailApi({
    action: 'signup_otp',
    email: input.email.trim(),
    password: input.password,
    fullName: input.fullName?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    department: input.department?.trim() || undefined,
    badgeNumber: input.badgeNumber?.trim() || undefined,
  });
}

export async function sendSmtpEmail(input: SmtpNotificationInput): Promise<string | undefined> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Sign in before sending operational emails.');
  }

  const res = await postEmailApi(
    {
      action: 'notify',
      recipientRole: input.recipientRole,
      to: input.to?.trim() || undefined,
      jobId: input.jobId,
      subject: input.subject.trim(),
      body: input.body.trim(),
    },
    token
  );
  return res.to;
}

export async function notifySmtpBestEffort(
  input: SmtpNotificationInput
): Promise<{ sent: boolean; to?: string; error?: string }> {
  try {
    const to = await sendSmtpEmail(input);
    return { sent: true, to };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SMTP notification failed.';
    if (typeof console !== 'undefined') {
      console.warn('[emailApi] SMTP notification failed:', message);
    }
    return {
      sent: false,
      error: message,
    };
  }
}

export function notifyCustomerStep(
  job: { id: string; jobNumber: string; boeNumber: string },
  stepTitle: string,
  summary: string
): Promise<{ sent: boolean; to?: string; error?: string }> {
  return notifySmtpBestEffort({
    recipientRole: 'customer',
    jobId: job.id,
    subject: `${job.jobNumber} (BOE ${job.boeNumber}) — ${stepTitle}`,
    body: [
      `Update for your consignment ${job.jobNumber} (BOE ${job.boeNumber}):`,
      '',
      `Stage: ${stepTitle}`,
      summary,
      '',
      'Track live status in the Gorod Logistics Customer Portal.',
    ].join('\n'),
  });
}

export async function notifyCustomsDiscrepancy(input: {
  jobId: string;
  jobNumber: string;
  boeNumber: string;
  customerName: string;
  title: string;
  details: string[];
}): Promise<{ sent: boolean; to?: string; error?: string }> {
  return notifySmtpBestEffort({
    recipientRole: 'customs',
    jobId: input.jobId,
    subject: `Discrepancy Flagged: ${input.jobNumber} (BOE ${input.boeNumber}) — ${input.title}`,
    body: [
      `A discrepancy has been flagged for ${input.jobNumber} (BOE ${input.boeNumber}).`,
      `Customer: ${input.customerName}`,
      ...input.details,
      '',
      'Please review in the Gorod Logistics CBW portal and issue Customs instructions.',
    ].join('\n'),
  });
}

export function emailNoticeSuffix(
  res: { sent: boolean; to?: string; error?: string },
  label: string
): string {
  return res.sent
    ? ` ${label} emailed${res.to ? ` (${res.to})` : ''}.`
    : ` (Email pending: ${res.error || 'SMTP not configured'})`;
}

export async function fetchCustomsOfficerEmail(): Promise<string> {
  const { data } = await supabase
    .from('profiles')
    .select('email')
    .eq('role', 'customs_bond_officer')
    .eq('is_active', true)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ email: string }>();
  return data?.email?.trim() || 'bond.officer@customs.gov.in';
}

export async function setCustomsBondOfficer(input: {
  email: string;
  fullName?: string;
}): Promise<{ email: string; fullName: string }> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Sign in as Warehouse Keeper before updating the Bond Officer.');
  }

  const payload = await postEmailApi(
    {
      action: 'set_bond_officer',
      email: input.email.trim(),
      fullName: input.fullName?.trim() || undefined,
    },
    token
  );
  return {
    email: payload.email || input.email.trim().toLowerCase(),
    fullName: payload.fullName || input.fullName?.trim() || 'Customs Bond Officer',
  };
}
