import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ExternalLink, KeyRound, Scale, ShieldCheck } from 'lucide-react';
import type { UserRole } from '../auth/AuthContext';

interface AccessGuidePanelProps {
  currentRole: UserRole | null;
}

const WORKFLOW_STEPS = [
  {
    step: '1. Register Inward BOE',
    who: 'Admin Compliance / Warehouse Keeper',
    where: 'Operations Desk -> "Register Inward BOE"',
    rule: '1 BOE = 1 Job Number.',
  },
  {
    step: '2. Inward Scale Weighment',
    who: 'Warehouse Manager / Admin / Keeper',
    where: 'Job Row -> "Record Weighment"',
    rule: '9-point checklist + intact OTL/Escort + HC-05 Scale (> ±5 kg triggers Hold).',
  },
  {
    step: '2b. Weight Hold Escalation (if > ±5 kg)',
    who: 'Admin (Notify) -> Customs / Keeper (Resolve)',
    where: 'Action / Holds Tab -> "Log Customs Notice" -> "Resolve Hold"',
    rule: 'Cargo frozen until Customs disposition reference is recorded.',
  },
  {
    step: '3. Request Outward Removal',
    who: 'Admin Compliance / Warehouse Keeper',
    where: 'Job Row -> "Request Removal"',
    rule: 'Home Consumption (Sec 68), Re-export (Sec 69), or Transfer (Sec 67 Form A).',
  },
  {
    step: '4. Delivery-Zone Scale Weighing',
    who: 'Warehouse Manager / Admin / Keeper',
    where: 'Job Row -> "Weigh Delivery"',
    rule: 'Delivery-zone weight verification before dispatch. Does not bypass NDC or Outpass.',
  },
  {
    step: '5. Accounts No-Due Certificate (NDC)',
    who: 'Accounts Team / Warehouse Keeper',
    where: 'Job Row -> "Issue NDC"',
    rule: 'Mandatory financial clearance before Outpass can be issued.',
  },
  {
    step: '6. Issue Outpass Gate Pass',
    who: 'Admin Compliance / Warehouse Keeper',
    where: 'Job Row -> "Issue Outpass"',
    rule: 'Locked until NDC is cleared (enforced by DB constraint).',
  },
  {
    step: '7. Security Gate-Out & Register',
    who: 'Security Team / Warehouse Keeper',
    where: 'Job Row -> "Gate Out"',
    rule: 'Logs outward register, vehicle, driver, signatures & deducts inventory.',
  },
];

const ROLE_ACCESS = [
  {
    roleId: 'warehouse_keeper',
    title: 'Warehouse Keeper (Super Admin)',
    access: 'Full oversight: Register BOE, Weigh, Resolve Holds, Request Removal, Issue NDC, Outpass, Gate-Out, Update ±5 kg Threshold, View All Logs.',
  },
  {
    roleId: 'admin_compliance',
    title: 'Admin Compliance',
    access: 'Register BOE, Record Weighment, Log Customs Notice, Request Removal, Issue Outpass, View Logs.',
  },
  {
    roleId: 'warehouse_manager',
    title: 'Warehouse Manager (Ops)',
    access: 'Record Inward Weighment, Reweigh, Delivery-Zone Weighing, Connect Bluetooth Scale & Diagnostics.',
  },
  {
    roleId: 'accounts_team',
    title: 'Accounts Team',
    access: 'Issue Invoice & No-Due Certificate (NDC) to unlock Outpass.',
  },
  {
    roleId: 'security_team',
    title: 'Security Team',
    access: 'Verify Outpass & record physical Gate-Out register.',
  },
  {
    roleId: 'customs_bond_officer',
    title: 'Customs Bond Officer',
    access: 'Inspect consignments & resolve ±5 kg Weight Escalation Holds.',
  },
];

const APP_ROUTES = [
  { path: '/login', name: 'Staff Login Portal', desc: 'Supabase email/password sign-in for all 6 warehouse roles.' },
  { path: '/admin', name: 'CBW Operations Desk', desc: 'Main ERP ledger, weighing station, holds, audit logs & guide.' },
  { path: '/sop', name: 'SOP Manual & Tools', desc: 'Full GL-BWH-SOP-01 manual, printable forms, ±5 kg & removal tools.' },
  { path: '/tariffs/air-cargo', name: 'Air Cargo Tariffs', desc: 'Public air cargo tariff schedule & calculator.' },
  { path: '/tariffs/sea-cargo', name: 'Sea Cargo Tariffs', desc: 'Public sea cargo tariff schedule & calculator.' },
  { path: '/', name: 'Public Website', desc: 'Company overview, services, facilities & contact.' },
];

export const AccessGuidePanel: React.FC<AccessGuidePanelProps> = ({ currentRole }) => {
  return (
    <div className="space-y-6 p-5 text-xs">
      {/* Routes */}
      <div className="space-y-2.5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#191919]">
          <BookOpen className="h-4 w-4 text-[#852929]" />
          <span>1. How to Access Every Module</span>
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {APP_ROUTES.map((r) => (
            <Link
              key={r.path}
              to={r.path}
              className="group flex flex-col justify-between rounded-[11px] border border-[#D8D8D8] bg-white p-3 transition-colors hover:border-[#852929]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#191919] group-hover:text-[#852929]">
                    {r.name}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-[#5A5A5A]" />
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-[#852929]">{r.path}</div>
                <p className="mt-1 text-[11px] text-[#5A5A5A]">{r.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* End-to-end workflow */}
      <div className="space-y-2.5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <ArrowRight className="h-4 w-4 text-[#852929]" />
          <span>2. Correct 7-Step Consignment Workflow</span>
        </h2>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-3 py-2">Stage</th>
                <th className="px-3 py-2">Responsible Role</th>
                <th className="px-3 py-2">Where to Click</th>
                <th className="px-3 py-2">Control Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {WORKFLOW_STEPS.map((s) => (
                <tr key={s.step} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-semibold text-slate-900">{s.step}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-[#852929]">{s.who}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-700">{s.where}</td>
                  <td className="px-3 py-2 text-[11px] text-slate-600">{s.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Access Matrix */}
      <div className="space-y-2.5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-emerald-700" />
          <span>3. Role Permissions</span>
        </h2>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {ROLE_ACCESS.map((item) => {
            const active = item.roleId === currentRole;
            return (
              <div
                key={item.roleId}
                className={`rounded-[11px] border p-3 ${
                  active ? 'border-[#852929] bg-[#F4E9E9]/50 ring-1 ring-[#852929]/20' : 'border-[#D8D8D8] bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#191919]">{item.title}</span>
                  {active && (
                    <span className="rounded-[4px] bg-[#852929] px-2 py-0.5 text-[10px] font-semibold text-white">
                      Your Role
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#5A5A5A]">{item.access}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hardware & DB Setup */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center gap-2 font-bold text-[#191919]">
            <Scale className="h-4 w-4 text-[#852929]" />
            <span>Bluetooth Scale Bridge (Local Windows PC)</span>
          </div>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] text-slate-700">
            <li>Pair HC-05 scale in Windows Bluetooth (PIN usually <code>1234</code>).</li>
            <li>Run <code>.\hardware-bridge\scripts\start-bridge.ps1</code>.</li>
            <li>Open <strong>Record Weighment</strong> or <strong>Weigh Delivery</strong>, select COM port, click <strong>Connect</strong>, then <strong>Capture Stable Weight</strong>.</li>
          </ol>
        </div>

        {currentRole === 'warehouse_keeper' && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <KeyRound className="h-4 w-4 text-[#852929]" />
              <span>Supabase Database Scripts Order (Admin Only)</span>
            </div>
            <ol className="mt-2 list-decimal space-y-1 pl-4 font-mono text-[11px] text-slate-700">
              <li>supabase_sop_schema.sql</li>
              <li>supabase_live_setup.sql</li>
              <li>supabase_production_hardening.sql</li>
              <li>supabase_weighing_integration.sql</li>
              <li>supabase_user_management.sql</li>
              <li>(Dev only) supabase_demo_seed.sql</li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
};

