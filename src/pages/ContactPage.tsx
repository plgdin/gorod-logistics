import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  MapPin,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { SEO } from '../components/ui/SEO';
import { PageHeader } from '../components/ui/PageHeader';
import { SelectDropdown, type SelectOption } from '../components/ui/SelectDropdown';
import { formatINR } from '../features/tariff-calculator/calculations';
import {
  BouncySwitch,
  HoldToFillButton,
  SlideToConfirm,
  SpinnerCheckButton,
} from '@/components/ui/MotionPrimitives';

const CARGO_TYPE_OPTIONS: Array<SelectOption<'air' | 'sea' | 'general'>> = [
  { value: 'air', label: 'Air Cargo Consignment', badge: 'AIR' },
  { value: 'sea', label: 'Sea Freight (20ft / 40ft / LCL)', badge: 'SEA' },
  { value: 'general', label: 'General Bonded Warehousing Enquiry', badge: 'GEN' },
];

const SERVICE_SCOPE_OPTIONS: Array<SelectOption<string>> = [
  { value: 'Customs Bonded Storage', label: 'Customs Bonded Storage' },
  { value: 'Inward & Outward Handling (3 MT Forklift)', label: 'Inward & Outward Handling (3 MT Forklift)' },
  { value: 'Part-Delivery Clearance', label: 'Part-Delivery Clearance' },
  { value: 'Bonding & Debonding Formalities', label: 'Bonding & Debonding Formalities' },
  { value: 'Comprehensive Package (Intake, Storage, Handover)', label: 'Comprehensive Package (Intake, Storage, Handover)' },
  { value: 'Special Cargo (Hazardous / Temperature / Valuable)', label: 'Special Cargo (+30% Surcharge)', badge: '+30%' },
];

const enquirySchema = z.object({
  fullName: z.string().min(2, 'Please enter your full name (at least 2 characters)'),
  companyName: z.string().min(2, 'Please enter your company or freight agency name'),
  email: z.string().email('Please enter a valid email address'),
  phone: z.string().min(8, 'Please enter a valid contact phone number'),
  cargoType: z.enum(['air', 'sea', 'general'], {
    errorMap: () => ({ message: 'Please select a cargo classification' }),
  }),
  requiredService: z.string().min(1, 'Please select your primary service requirement'),
  cargoMetric: z.string().min(1, 'Please specify consignment weight (kg) or area (m²)'),
  storageDuration: z.string().min(1, 'Please indicate anticipated storage duration'),
  message: z.string().max(1000, 'Message cannot exceed 1000 characters').optional(),
});

type EnquiryFormData = z.infer<typeof enquirySchema>;

export const ContactPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedData, setSubmittedData] = useState<EnquiryFormData | null>(null);
  const [priorityClearance, setPriorityClearance] = useState(false);
  const [dispatchUnlocked, setDispatchUnlocked] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const initialCargoType = searchParams.get('cargoType') === 'sea' ? 'sea' : searchParams.get('cargoType') === 'air' ? 'air' : 'general';
  const initialWeight = searchParams.get('weight');
  const initialArea = searchParams.get('area');
  const initialDuration = searchParams.get('duration');
  const initialEstimate = searchParams.get('estimate');

  const defaultMetric = initialWeight ? `${initialWeight} kg` : initialArea ? `${initialArea} m²` : '';

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormData>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      fullName: '',
      companyName: '',
      email: '',
      phone: '',
      cargoType: initialCargoType,
      requiredService: 'Customs Bonded Storage',
      cargoMetric: defaultMetric,
      storageDuration: initialDuration || '',
      message: initialEstimate ? `Estimated published tariff quote: ${formatINR(Number(initialEstimate))}. Please confirm space allocation and proforma formalities.` : '',
    },
  });

  const onSubmit = async (data: EnquiryFormData) => {
    // Simulate brief client-side network delay
    await new Promise((resolve) => setTimeout(resolve, 600));
    setSubmittedData(data);
    setIsSubmitted(true);
  };

  return (
    <>
      <SEO
        title="Contact &amp; Consignment Enquiries"
        description="Submit your customs-bonded cargo enquiry, space reservation, or quotation request to Gorod Logistics in Thiruvananthapuram, Kerala."
      />

      <PageHeader
        badge="Enquiries &amp; Quotations"
        title="Contact Our Operations Desk"
        description="Connect with our bonded warehouse operations team in Thiruvananthapuram for storage reservations, proforma quotations, and customs documentation assistance."
        backgroundImage="/header-warehouse.jpg"
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Contact' },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Contact Details & Operational Information */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] block mb-2">
                01 / FACILITY &amp; COORDINATION
              </span>
              <h2 className="font-headline text-[26px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#191919]">
                Gorod Logistics Operations
              </h2>
              <p className="text-[15px] text-[#5A5A5A] mt-2 leading-[1.58]">
                Operating under Indian Customs regulations, our warehouse reception coordinates bonded cargo admissions, destuffing, and customs release handovers.
              </p>
            </div>

            {/* Verified Address & Details */}
            <div className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 bg-[#F4E9E9] text-[#191919] rounded-[9px] shrink-0 mt-0.5">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-[15px] text-[#191919]">Customs-Bonded Warehouse Location</div>
                  <div className="text-xs text-[#5A5A5A] mt-1 leading-relaxed">
                    Thiruvananthapuram, Kerala, India
                    <span className="block text-[#5A5A5A]/80 mt-0.5">
                      [Official street address &amp; customs bond station code issued to accredited consignees upon documentation review]
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 pt-4 border-t border-[#D8D8D8]">
                <div className="p-2.5 bg-[#F2F2F2] text-[#191919] rounded-[9px] shrink-0 mt-0.5">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-[15px] text-[#191919]">Operating Schedule</div>
                  <div className="text-xs text-[#5A5A5A] mt-1 space-y-0.5">
                    <div>Warehouse Staging: Monday – Saturday (09:00 – 18:00 IST)</div>
                    <div>Customs Clearance &amp; Escorts: Subject to Customs Officer Attendance</div>
                    <div>Round-the-clock physical security &amp; bonded perimeter controls</div>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 pt-4 border-t border-[#D8D8D8]">
                <div className="p-2.5 bg-[#F4E9E9] text-[#191919] rounded-[9px] shrink-0 mt-0.5">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-[15px] text-[#191919]">Regulatory Compliance</div>
                  <div className="text-xs text-[#5A5A5A] mt-1">
                    Customs Act 1962 &bull; Central Board of Indirect Taxes and Customs (CBIC) Public Bonded Warehouse Regulations.
                  </div>
                </div>
              </div>
            </div>

            {/* Initial Estimate Banner if referred from calculator */}
            {initialEstimate && (
              <div className="bg-[#F4E9E9] rounded-[11px] border border-[#852929]/30 p-5 space-y-2 text-xs text-[#191919]">
                <div className="font-bold flex items-center gap-1.5 text-[#191919]">
                  <Info className="w-4 h-4 text-[#191919]" />
                  <span>Calculator Reference Attached</span>
                </div>
                <p>
                  Your preliminary estimate of <strong>{formatINR(Number(initialEstimate))}</strong> has been linked into this enquiry. Our desk will confirm warehouse bay availability and customs into-bond processing.
                </p>
              </div>
            )}
          </div>

          {/* Form Column */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-[14px] border border-[#D8D8D8] shadow-[0_20px_50px_rgba(25,25,25,0.06)] p-[clamp(22px,2.6vw,32px)]">
              {isSubmitted && submittedData ? (
                <div className="py-8 space-y-6 text-center">
                  <div className="w-16 h-16 bg-[#F4E9E9] text-[#191919] rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-headline text-[26px] font-extrabold text-[#191919]">Enquiry Submitted Successfully</h3>
                    <p className="text-[15px] text-[#5A5A5A] max-w-md mx-auto">
                      Thank you, <strong className="text-[#191919]">{submittedData.fullName}</strong>. Your enquiry for <strong className="text-[#191919]">{submittedData.companyName}</strong> regarding {submittedData.cargoType.toUpperCase()} cargo has been logged.
                    </p>
                  </div>

                  <div className="p-4 bg-[#F8F8F8] rounded-[11px] border border-[#D8D8D8] text-left text-xs text-[#5A5A5A] space-y-1 max-w-md mx-auto">
                    <div className="font-bold text-[#191919]">Enquiry Summary:</div>
                    <div>&bull; Service: {submittedData.requiredService}</div>
                    <div>&bull; Weight / Metric: {submittedData.cargoMetric}</div>
                    <div>&bull; Storage Duration: {submittedData.storageDuration}</div>
                    <div>&bull; Contact Phone: {submittedData.phone}</div>
                    <div>&bull; Email: {submittedData.email}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsSubmitted(false);
                      setSubmittedData(null);
                    }}
                    className="inline-flex h-[52px] items-center gap-2 px-6 rounded-[9px] bg-[#852929] text-white font-bold text-[11px] uppercase tracking-[0.16em] hover:bg-[#6E2020] transition-colors"
                  >
                    Submit Another Consignment Enquiry
                  </button>
                </div>
              ) : (
                <form
                  key={shakeKey}
                  onSubmit={handleSubmit(onSubmit, () => setShakeKey((k) => k + 1))}
                  className={`space-y-6 ${shakeKey > 0 ? 'animate-error-shake' : ''}`}
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] block mb-1.5">
                      CONSIGNMENT DESK
                    </span>
                    <h3 className="font-headline text-[26px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#191919]">
                      Consignment Quotation &amp; Space Request
                    </h3>
                    <p className="text-[15px] text-[#5A5A5A] mt-1">
                      Fill out your consignment metrics below for proforma evaluation.
                    </p>
                  </div>

                  {/* Name and Company */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="fullName" className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A] mb-1.5">
                        Full Name <span className="text-[#191919]">*</span>
                      </label>
                      <input
                        id="fullName"
                        type="text"
                        {...register('fullName')}
                        placeholder="e.g. Ramesh Menon"
                        className="w-full h-[52px] px-4 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[15px] text-[#191919] focus:bg-white focus:ring-2 focus:ring-[#852929]/25 focus:border-[#852929] outline-none transition-colors"
                      />
                      {errors.fullName && (
                        <p className="text-xs text-[#191919] mt-1">{errors.fullName.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="companyName" className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A] mb-1.5">
                        Company / CB Agency <span className="text-[#191919]">*</span>
                      </label>
                      <input
                        id="companyName"
                        type="text"
                        {...register('companyName')}
                        placeholder="e.g. Kerala Freight Express Ltd"
                        className="w-full h-[52px] px-4 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[15px] text-[#191919] focus:bg-white focus:ring-2 focus:ring-[#852929]/25 focus:border-[#852929] outline-none transition-colors"
                      />
                      {errors.companyName && (
                        <p className="text-xs text-[#191919] mt-1">{errors.companyName.message}</p>
                      )}
                    </div>
                  </div>

                  {/* Email and Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="email" className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A] mb-1.5">
                        Official Email <span className="text-[#191919]">*</span>
                      </label>
                      <input
                        id="email"
                        type="email"
                        {...register('email')}
                        placeholder="operations@company.com"
                        className="w-full h-[52px] px-4 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[15px] text-[#191919] focus:bg-white focus:ring-2 focus:ring-[#852929]/25 focus:border-[#852929] outline-none transition-colors"
                      />
                      {errors.email && (
                        <p className="text-xs text-[#191919] mt-1">{errors.email.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="phone" className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A] mb-1.5">
                        Phone / Mobile <span className="text-[#191919]">*</span>
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        {...register('phone')}
                        placeholder="+91 98765 43210"
                        className="w-full h-[52px] px-4 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[15px] text-[#191919] focus:bg-white focus:ring-2 focus:ring-[#852929]/25 focus:border-[#852929] outline-none transition-colors"
                      />
                      {errors.phone && (
                        <p className="text-xs text-[#191919] mt-1">{errors.phone.message}</p>
                      )}
                    </div>
                  </div>

                  {/* Cargo Classification & Service */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Controller
                      control={control}
                      name="cargoType"
                      render={({ field }) => (
                        <SelectDropdown
                          id="cargoType"
                          label="Cargo Classification"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          options={CARGO_TYPE_OPTIONS}
                          error={errors.cargoType?.message}
                        />
                      )}
                    />

                    <Controller
                      control={control}
                      name="requiredService"
                      render={({ field }) => (
                        <SelectDropdown
                          id="requiredService"
                          label="Required Service Scope"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          options={SERVICE_SCOPE_OPTIONS}
                          error={errors.requiredService?.message}
                        />
                      )}
                    />
                  </div>

                  {/* Weight / Area & Duration */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="cargoMetric" className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A] mb-1.5">
                        Cargo Weight (kg) or Area (m²) <span className="text-[#191919]">*</span>
                      </label>
                      <input
                        id="cargoMetric"
                        type="text"
                        {...register('cargoMetric')}
                        placeholder="e.g. 500 kg or 25 m²"
                        className="w-full h-[52px] px-4 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[15px] text-[#191919] focus:bg-white focus:ring-2 focus:ring-[#852929]/25 focus:border-[#852929] outline-none transition-colors"
                      />
                      {errors.cargoMetric && (
                        <p className="text-xs text-[#191919] mt-1">{errors.cargoMetric.message}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="storageDuration" className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A] mb-1.5">
                        Expected Storage Duration <span className="text-[#191919]">*</span>
                      </label>
                      <input
                        id="storageDuration"
                        type="text"
                        {...register('storageDuration')}
                        placeholder="e.g. 2 weeks (Air) / 4 weeks (Sea)"
                        className="w-full h-[52px] px-4 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[15px] text-[#191919] focus:bg-white focus:ring-2 focus:ring-[#852929]/25 focus:border-[#852929] outline-none transition-colors"
                      />
                      {errors.storageDuration && (
                        <p className="text-xs text-[#191919] mt-1">{errors.storageDuration.message}</p>
                      )}
                    </div>
                  </div>

                  {/* Message */}
                  <div>
                    <label htmlFor="message" className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A] mb-1.5">
                      Specific Instructions or Bill of Entry Details (Optional)
                    </label>
                    <textarea
                      id="message"
                      rows={3}
                      {...register('message')}
                      placeholder="Include into-bond BOE status, commodity description, special pallet dimensions, or customs examination timing..."
                      className="w-full px-4 py-3 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[15px] text-[#191919] focus:bg-white focus:ring-2 focus:ring-[#852929]/25 focus:border-[#852929] outline-none transition-colors"
                    ></textarea>
                    {errors.message && (
                      <p className="text-xs text-[#191919] mt-1">{errors.message.message}</p>
                    )}
                  </div>

                  {/* Priority Clearance Bouncy Switch */}
                  <BouncySwitch
                    checked={priorityClearance}
                    onCheckedChange={setPriorityClearance}
                    label="Priority Customs Examination & Same-Day Gate Slot"
                    description="Flags consignment for expedited officer scheduling upon arrival"
                  />

                  {/* Slide to Confirm Unlock */}
                  <SlideToConfirm
                    label="Slide to unlock enquiry dispatch"
                    confirmedLabel="Dispatch unlocked"
                    onConfirm={() => setDispatchUnlocked(true)}
                  />

                  {/* Submit & Hold-to-Reset Actions */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="flex-1">
                      <SpinnerCheckButton
                        status={isSubmitting ? 'loading' : 'idle'}
                        idleLabel="Submit Consignment Enquiry"
                        loadingLabel="Verifying Enquiry…"
                        successLabel="Enquiry Dispatched"
                        disabled={!dispatchUnlocked}
                        disabledReason="Slide the verification bar above to enable dispatch."
                      />
                    </div>
                    <HoldToFillButton
                      label="Hold to Clear"
                      confirmedLabel="Cleared"
                      onConfirm={() => {
                        reset();
                        setPriorityClearance(false);
                        setDispatchUnlocked(false);
                      }}
                      className="h-[52px] shrink-0"
                    />
                  </div>

                  <div className="text-[11px] text-[#5A5A5A] text-center">
                    Official proforma agreements are executed directly with Gorod Logistics customs desk.
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
