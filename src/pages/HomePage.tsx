import React from 'react';
import { ArrowDownRight, ArrowUpRight, Boxes, Clock3, Container, ShieldCheck, ShipWheel, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SEO } from '../components/ui/SEO';

const capabilities = [
  { icon: Container, number: '01', title: 'Bonded warehousing', text: 'Secure customs-bonded space for cargo awaiting clearance.' },
  { icon: ShipWheel, number: '02', title: 'Sea freight', text: 'Container receiving, handling and covered storage.' },
  { icon: Truck, number: '03', title: 'Cargo movement', text: 'Coordinated inland transfers and last-mile handover.' },
];

export const HomePage: React.FC = () => (
  <>
    <SEO
      title="Gorod Logistics | Freight, bonded warehousing and cargo care"
      description="Gorod Logistics delivers bonded warehousing, freight handling and cargo movement from Thiruvananthapuram."
    />
    <section className="relative isolate min-h-[760px] overflow-hidden bg-[#191919] text-white">
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(25,25,25,.84),rgba(25,25,25,.42),rgba(25,25,25,.78)),url('https://images.unsplash.com/photo-1494412651409-8963ce7935a7?auto=format&fit=crop&w=2200&q=85')] bg-cover bg-center" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(25,25,25,.35),transparent_55%,rgba(25,25,25,.72))]" />
      <div className="relative mx-auto flex min-h-[760px] max-w-[1440px] flex-col justify-end px-[clamp(20px,4.5vw,64px)] pb-14 pt-32 sm:pb-16 lg:pb-20">
        <div className="max-w-4xl">
          <p className="mb-6 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C96A6A]">
            Gorod International Agency Pvt Ltd
          </p>
          <h1 className="font-display max-w-4xl text-[clamp(30px,4.3vw,72px)] font-bold leading-[1.05] tracking-[-0.01em] uppercase">
            Cargo moves.
            <br />
            <em className="not-italic text-[#C96A6A]">Business flows.</em>
          </h1>
          <div className="mt-9 flex flex-col gap-7 border-t border-white/25 pt-6 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-[440px] text-[15px] leading-[1.58] text-white/85">
              A clear, capable partner for customs-bonded warehousing, freight handling and cargo movement in Kerala.
            </p>
            <Link
              to="/contact"
              className="group inline-flex h-32 w-32 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/[0.08] text-center text-[11px] font-bold uppercase tracking-[0.16em] backdrop-blur-[8px] transition hover:border-[#852929] hover:bg-[#852929] sm:h-36 sm:w-36"
            >
              Start an
              <br />
              enquiry{' '}
              <ArrowDownRight className="ml-1 inline h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:translate-y-1" />
            </Link>
          </div>
        </div>
      </div>
    </section>

    <section className="bg-white px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)]">
      <div className="mx-auto grid max-w-[1420px] gap-12 lg:grid-cols-[1fr_1.15fr] lg:items-end">
        <div>
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929]">
            01 / GOROD LOGISTICS
          </p>
          <h2 className="font-headline text-[clamp(38px,4.4vw,62px)] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#191919]">
            More than a warehouse.
            <br />
            <em className="font-bold text-[#852929]">A smoother route.</em>
          </h2>
        </div>
        <p className="max-w-[580px] text-[15px] leading-[1.58] text-[#5A5A5A]">
          From receiving international cargo to customs clearance and onward movement, our people keep each step visible, compliant and under control.
        </p>
      </div>
      <div className="mx-auto mt-14 grid max-w-[1420px] border-t border-[#D8D8D8] md:grid-cols-3">
        {capabilities.map(({ icon: Icon, number, title, text }) => (
          <article
            key={number}
            className="group border-b border-[#D8D8D8] py-9 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0"
          >
            <div className="mb-10 flex items-start justify-between text-[#852929]">
              <Icon className="h-7 w-7 stroke-[1.5]" />
              <span className="font-mono text-[12px] font-semibold tracking-widest text-[#5A5A5A]">
                {number}
              </span>
            </div>
            <h3 className="font-headline text-[26px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#191919]">
              {title}
            </h3>
            <p className="mt-3 max-w-xs text-[15px] leading-[1.58] text-[#5A5A5A]">{text}</p>
            <Link
              to="/services"
              className="mt-7 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] transition-colors hover:text-[#6E2020]"
            >
              Explore service{' '}
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
            </Link>
          </article>
        ))}
      </div>
    </section>

    <section className="bg-[#F7F7F5] px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)]">
      <div className="mx-auto grid max-w-[1420px] gap-12 rounded-[clamp(20px,2.5vw,32px)] border border-[#D8D8D8] bg-white p-[clamp(24px,4vw,56px)] lg:grid-cols-[1.1fr_.9fr] lg:items-center">
        <div className="relative min-h-[360px] overflow-hidden rounded-[14px] bg-[#191919]">
          <div className="absolute inset-0 bg-[linear-gradient(125deg,rgba(25,25,25,.2),rgba(25,25,25,.68)),url('https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80')] bg-cover bg-center" />
          <div className="absolute bottom-5 left-5 right-5 flex items-center gap-3 border-t border-white/25 pt-4 font-mono text-[12px] text-white">
            <Boxes className="h-5 w-5 text-[#C96A6A]" /> Customs-bonded public warehouse · TRV1U001
          </div>
        </div>
        <div>
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929]">
            02 / BUILT FOR CONTROL
          </p>
          <h2 className="font-headline text-[clamp(38px,4.4vw,62px)] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#191919]">
            Your cargo.
            <br />
            <em className="font-bold text-[#852929]">Always accounted for.</em>
          </h2>
          <div className="mt-8 space-y-5 border-t border-[#D8D8D8] pt-6">
            {[
              [ShieldCheck, 'Customs-ready', 'Secure bonded custody and documentation.'],
              [Clock3, 'Clear updates', 'One team, clear status at each stage.'],
            ].map(([Icon, title, text]) => {
              const I = Icon as React.ElementType;
              return (
                <div
                  key={title as string}
                  className="flex gap-4 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] px-4 py-3.5"
                >
                  <I className="mt-0.5 h-5 w-5 shrink-0 text-[#852929]" />
                  <div>
                    <h3 className="text-[15px] font-bold text-[#191919]">{title as string}</h3>
                    <p className="mt-1 text-[15px] leading-[1.58] text-[#5A5A5A]">
                      {text as string}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <Link
            to="/facilities"
            className="mt-9 inline-flex h-[52px] items-center gap-3 rounded-[9px] bg-[#852929] px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition hover:bg-[#6E2020]"
          >
            View our facility <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>

    <section className="bg-[#191919] px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)] text-white">
      <div className="mx-auto flex max-w-[1420px] flex-col items-start justify-between gap-12 rounded-[clamp(20px,2.5vw,32px)] border border-white/25 bg-white/[0.08] p-[clamp(28px,4.5vw,64px)] backdrop-blur-[8px] md:flex-row md:items-end">
        <div>
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C96A6A]">
            03 / CONTACT
          </p>
          <h2 className="font-headline text-[clamp(38px,4.4vw,62px)] font-extrabold leading-[1.08] tracking-[-0.025em]">
            Talk to our
            <br />
            <em className="font-bold text-[#C96A6A]">logistics team.</em>
          </h2>
        </div>
        <Link
          to="/contact"
          className="group inline-flex h-[50px] items-center gap-3 rounded-[9px] bg-white px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] transition hover:bg-[#F4E9E9]"
        >
          Send an enquiry{' '}
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  </>
);
