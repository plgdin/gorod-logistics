import type { DashboardJob } from '../../lib/jobsApi';
import {
  calculateAirCargoTariff,
  calculateSeaCargoTariff,
} from '../tariff-calculator/calculations';
import type { CalculationLineItem } from '../tariff-calculator/types';

export interface JobTariffNdcBreakdown {
  mode: 'air' | 'sea';
  durationWeeks: number;
  lineItems: CalculationLineItem[];
  unionAndVasCharge: number;
  tariffSubtotal: number;
  totalPayable: number;
  amountPaid: number;
  balanceDue: number;
  disclaimers: string[];
}

/**
 * Computes a live, tariff-driven No Due Certificate breakdown using the website's
 * published tariff engine (Air / Sea) plus consolidated Union Labour & VAS expenses.
 */
export function buildJobTariffNdcBreakdown(
  job: DashboardJob,
  options?: {
    overrideMode?: 'air' | 'sea';
    overrideUnionCharge?: number;
    amountPaid?: number;
  }
): JobTariffNdcBreakdown {
  const boeMs = job.boeDate ? new Date(job.boeDate).getTime() : NaN;
  const rawDays = Number.isNaN(boeMs)
    ? 7
    : Math.max(1, Math.ceil((Date.now() - boeMs) / (24 * 60 * 60 * 1000)));
  const durationWeeks = Math.max(1, Math.ceil(rawDays / 7));

  const areaSqm = job.spaceAllocatedSqm ?? 0;
  const isSea = options?.overrideMode
    ? options.overrideMode === 'sea'
    : areaSqm >= 20;

  const weightKg = Math.max(1, job.actualWeightKg ?? job.declaredWeightKg ?? 0);

  let lineItems: CalculationLineItem[];
  let tariffSubtotal: number;
  let disclaimers: string[];
  let finalWeeks: number;

  if (isSea) {
    const seaRes = calculateSeaCargoTariff({
      containerSize: areaSqm >= 40 ? '40ft' : '20ft',
      areaSqMeters: Math.max(20, areaSqm || 20),
      durationWeeks: Math.max(4, durationWeeks),
      handlingType: 'manual',
      includeDocumentation: true,
      includePartDelivery: Boolean(job.removalType && job.availablePackageCount && job.availablePackageCount > 0),
    });
    lineItems = seaRes.lineItems;
    tariffSubtotal = seaRes.totalEstimated;
    disclaimers = seaRes.disclaimers;
    finalWeeks = seaRes.chargeableDurationWeeks;
  } else {
    const airRes = calculateAirCargoTariff({
      weightKg,
      durationValue: rawDays,
      durationUnit: 'days',
      isSpecialCargo: false,
      includeBonding: true,
      includeHandling: true,
      includeDebonding: Boolean(job.removalId),
      includePartDelivery: false,
    });
    lineItems = airRes.lineItems;
    tariffSubtotal = airRes.totalEstimated;
    disclaimers = airRes.disclaimers;
    finalWeeks = airRes.chargeableWeeks;
  }

  const unionAndVasCharge = Math.max(
    0,
    Math.round(options?.overrideUnionCharge ?? job.totalOrderExpense ?? 0)
  );
  const totalPayable = tariffSubtotal + unionAndVasCharge;

  const amountPaid = job.paymentCleared
    ? job.invoiceAmount && job.invoiceAmount > 0
      ? Math.round(job.invoiceAmount)
      : totalPayable
    : Math.max(0, Math.round(options?.amountPaid ?? job.opsPaymentAmount ?? 0));
  const balanceDue = Math.max(0, totalPayable - amountPaid);

  return {
    mode: isSea ? 'sea' : 'air',
    durationWeeks: finalWeeks,
    lineItems,
    unionAndVasCharge,
    tariffSubtotal,
    totalPayable,
    amountPaid,
    balanceDue,
    disclaimers,
  };
}
