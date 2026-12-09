import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = fs.readFileSync('.env.local', 'utf8');
const get = (k) => env.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim().replace(/^["']|["']$/g, '');
const url = get('VITE_SUPABASE_URL');
const anon = get('VITE_SUPABASE_ANON_KEY');
if (!url || !anon) throw new Error('Supabase env missing');

const supabase = createClient(url, anon);
const { data: auth, error: authErr } = await supabase.auth.signInWithPassword({
  email: 'arhaan@logistics.com',
  password: 'gorod@2026',
});
if (authErr) throw authErr;
console.log('signed in as', auth.user.email);

const { data: job, error: jobErr } = await supabase
  .from('jobs')
  .select('id, job_number, status')
  .eq('job_number', 'GL-2026-46530')
  .single();
if (jobErr) throw jobErr;

const { data: removal, error: remErr } = await supabase
  .from('removals')
  .select(
    'id, status, requested_package_count, requested_weight_kg, picked_package_count, picked_actual_weight_kg, delivery_zone_verified_at, delivery_zone_weight_variance_kg, invoice_number, invoice_amount, payment_cleared, ndc_number, ndc_issued_at, outpass_number, outpass_issued_at'
  )
  .eq('job_id', job.id)
  .order('created_at', { ascending: false })
  .limit(1)
  .maybeSingle();
if (remErr) throw remErr;

const { data: weigh, error: weighErr } = await supabase
  .from('weighing_measurements')
  .select('direction, purpose, measured_weight, measured_unit, captured_at')
  .eq('removal_id', removal.id)
  .order('captured_at', { ascending: true });
if (weighErr) throw weighErr;

const { data: exps, error: expErr } = await supabase
  .from('order_expenses')
  .select('*')
  .eq('job_id', job.id);
if (expErr) throw expErr;

console.log(JSON.stringify({ job, removal, weigh, exps }, null, 2));
