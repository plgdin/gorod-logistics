import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Printer,
  Scale,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SEO } from '../components/ui/SEO';
import { StationHeader } from '../components/layout/StationHeader';
import { SelectDropdown, type SelectOption } from '../components/ui/SelectDropdown';
import { SOPDocumentTemplates } from '../features/sop/SOPDocumentTemplates';
import { SOPRemovalValidator } from '../features/sop/SOPRemovalValidator';
import { SOPWeightEscalationTool } from '../features/sop/SOPWeightEscalationTool';
import { CBW_DETAILS } from '../features/sop/sopData';
import {
  SOP_FULL_SECTIONS,
  type SOPBlock,
  type SOPFullSection,
  type SOPTextRun,
} from '../features/sop/sopFull';

type Tab = 'manual' | 'documents' | 'weight' | 'removal';

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'manual', label: 'Full SOP Manual', icon: BookOpen },
  { id: 'documents', label: 'Forms & Registers', icon: FileText },
  { id: 'weight', label: '±5 kg Escalation', icon: Scale },
  { id: 'removal', label: 'Removal Validator', icon: ShieldCheck },
];

const Runs: React.FC<{ runs: SOPTextRun[] }> = ({ runs }) => (
  <>
    {runs.map((run, index) => {
      if (run.bold && run.italic) {
        return (
          <strong key={index} className="font-semibold text-[#191919]">
            <em>{run.text}</em>
          </strong>
        );
      }
      if (run.bold) {
        return (
          <strong key={index} className="font-semibold text-[#191919]">
            {run.text}
          </strong>
        );
      }
      if (run.italic) {
        return <em key={index}>{run.text}</em>;
      }
      return <React.Fragment key={index}>{run.text}</React.Fragment>;
    })}
  </>
);

const BlockView: React.FC<{ block: SOPBlock }> = ({ block }) => {
  if (block.kind === 'paragraph') {
    return (
      <p className="max-w-[72ch] text-sm leading-relaxed text-[#191919]/85">
        <Runs runs={block.runs} />
      </p>
    );
  }

  if (block.kind === 'list') {
    const items = block.items.map((runs, index) => (
      <li key={index} className="pl-1">
        <Runs runs={runs} />
      </li>
    ));
    return block.ordered ? (
      <ol className="max-w-[72ch] list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-[#191919]/85 marker:font-mono marker:font-bold marker:text-[#852929]">
        {items}
      </ol>
    ) : (
      <ul className="max-w-[72ch] list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#191919]/85 marker:text-[#852929]">
        {items}
      </ul>
    );
  }

  const header = block.hasHeader ? block.rows[0] : null;
  const body = block.hasHeader ? block.rows.slice(1) : block.rows;

  return (
    <div className="overflow-x-auto rounded-[6px] border border-[#D8D8D8]">
      <table className="w-full border-collapse text-left text-xs">
        {header && (
          <thead>
            <tr className="border-b border-[#D8D8D8] bg-[#F2F2F2] text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
              {header.map((cell, index) => (
                <th key={index} className="px-3.5 py-2.5 font-bold">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody className="divide-y divide-[#D8D8D8] bg-white">
          {body.map((row, rowIndex) => (
            <tr key={rowIndex} className="hover:bg-[#F2F2F2]/50">
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className="px-3.5 py-2.5 align-top leading-relaxed text-[#191919]"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const sectionSpacing: Record<SOPFullSection['level'], string> = {
  1: 'mt-10 border-t border-[#D8D8D8] pt-8 first:mt-0 first:border-t-0 first:pt-0',
  2: 'mt-8',
  3: 'mt-6',
  4: 'mt-5',
};

const headingClass: Record<SOPFullSection['level'], string> = {
  1: 'text-xl font-bold tracking-tight text-[#191919]',
  2: 'text-lg font-bold tracking-tight text-[#191919]',
  3: 'text-sm font-bold text-[#852929]',
  4: 'text-xs font-bold uppercase tracking-[0.14em] text-[#5A5A5A]',
};

const SectionView: React.FC<{ section: SOPFullSection }> = ({ section }) => {
  const Heading = (section.level === 1 ? 'h2' : section.level === 2 ? 'h3' : 'h4') as
    | 'h2'
    | 'h3'
    | 'h4';

  return (
    <section id={section.id} className={`scroll-mt-24 ${sectionSpacing[section.level]}`}>
      <Heading className={headingClass[section.level]}>
        {section.number && (
          <span className="mr-2 font-mono text-xs font-bold text-[#852929]">
            {section.number}
          </span>
        )}
        {section.title}
      </Heading>

      <div
        className={`mt-3 space-y-3 ${
          section.level >= 3 ? 'border-l border-[#D8D8D8] pl-4 sm:pl-5' : ''
        }`}
      >
        {section.blocks.map((block, index) => (
          <BlockView key={index} block={block} />
        ))}
      </div>
    </section>
  );
};

const tocSections = SOP_FULL_SECTIONS.filter((section) => section.level <= 3);

const tocIndent: Record<number, string> = {
  1: 'pl-2 font-bold text-[#191919]',
  2: 'pl-4 font-medium text-[#191919]/85',
  3: 'pl-7 text-[#5A5A5A]',
};

export const SOPPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('manual');
  const [tocQuery, setTocQuery] = useState('');
  const [jumpSection, setJumpSection] = useState<string>(tocSections[0]?.id || '');

  const filteredToc = useMemo(() => {
    const q = tocQuery.trim().toLowerCase();
    if (!q) return tocSections;
    return tocSections.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.number && s.number.toLowerCase().includes(q))
    );
  }, [tocQuery]);

  const jumpOptions = useMemo<Array<SelectOption<string>>>(
    () =>
      tocSections.map((s) => ({
        value: s.id,
        label: s.number ? `${s.number} ${s.title}` : s.title,
        badge: `§${s.number || s.level}`,
      })),
    []
  );

  const handlePrint = () => {
    setActiveTab('manual');
    window.setTimeout(() => window.print(), 60);
  };

  const handleJump = (sectionId: string) => {
    setJumpSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div id="top" className="sop-document desk-surface min-h-screen bg-[#F2F2F2] font-sans text-[#191919]">
      <SEO
        title="SOP Manual & Compliance Console | Gorod Logistics CBW TRV1U001"
        description="Complete Standard Operating Procedure for the Gorod Logistics customs bonded warehouse, TRV1U001."
      />

      <StationHeader />

      {/* Paper Sub-Header */}
      <div className="sop-print-hide border-b border-[#D8D8D8] bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-col justify-between gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <h1 className="text-xl font-bold tracking-[-0.02em] text-[#191919] sm:text-2xl">
              Standard Operating Procedure
            </h1>
            <p className="mt-1 text-xs text-[#5A5A5A]">
              <span className="font-mono font-semibold text-[#191919]">GL-BWH-SOP-01</span>{' '}
              &middot; Complete clause-level manual §1–§4.4 &middot; {SOP_FULL_SECTIONS.length}{' '}
              sections &middot; {CBW_DETAILS.location}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/sop/GL-BWH-SOP-01.pdf"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-4 text-xs font-bold uppercase tracking-[0.14em] text-[#191919] transition-colors hover:bg-[#F2F2F2]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>PDF</span>
            </a>
            <a
              href="/sop/GL-BWH-SOP-01.docx"
              download
              className="inline-flex h-10 items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-4 text-xs font-bold uppercase tracking-[0.14em] text-[#191919] transition-colors hover:bg-[#F2F2F2]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>DOCX</span>
            </a>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] bg-[#852929] px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#6E2020]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1600px] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
        {/* Mode Tabs */}
        <div className="sop-print-hide flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#D8D8D8] bg-white px-4 py-2.5">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#191919] text-white'
                      : 'bg-transparent text-[#5A5A5A] hover:bg-[#F2F2F2] hover:text-[#191919]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'manual' && (
            <div className="w-full sm:w-72 lg:hidden">
              <SelectDropdown<string>
                size="sm"
                ariaLabel="Jump to SOP section"
                value={jumpSection}
                options={jumpOptions}
                searchable
                searchPlaceholder="Find clause…"
                onChange={handleJump}
              />
            </div>
          )}
        </div>

        {activeTab === 'manual' && (
          <div className="grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
            <aside className="sop-print-hide hidden lg:block">
              <div className="sticky top-20 flex max-h-[calc(100vh-6.5rem)] flex-col overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white">
                <div className="border-b border-[#D8D8D8] bg-[#F2F2F2]/60 p-3">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                    Contents ({tocSections.length})
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A5A5A]" />
                    <input
                      type="text"
                      value={tocQuery}
                      onChange={(e) => setTocQuery(e.target.value)}
                      placeholder="Filter clause or title…"
                      className="h-8 w-full rounded-[4px] border border-[#C1C1C1] bg-white pl-8 pr-7 text-xs text-[#191919] placeholder:text-[#5A5A5A] focus:border-[#191919] focus:outline-none"
                    />
                    {tocQuery && (
                      <button
                        type="button"
                        onClick={() => setTocQuery('')}
                        aria-label="Clear contents filter"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#5A5A5A] hover:text-[#191919]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5" aria-label="SOP table of contents">
                  {filteredToc.map((section) => (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      className={`block truncate rounded-[4px] px-2 py-1.5 text-xs leading-snug transition-colors hover:bg-[#F2F2F2] hover:text-[#191919] ${tocIndent[section.level]}`}
                      title={`${section.number} ${section.title}`.trim()}
                    >
                      {section.number && (
                        <span className="mr-1.5 font-mono font-bold text-[#852929]">
                          {section.number}
                        </span>
                      )}
                      {section.title}
                    </a>
                  ))}
                  {filteredToc.length === 0 && (
                    <div className="px-2 py-4 text-center text-xs text-[#5A5A5A]">
                      No matching clauses
                    </div>
                  )}
                </nav>
              </div>
            </aside>

            <div className="sop-print-body min-w-0 rounded-[6px] border border-[#D8D8D8] bg-white p-6 sm:p-8 lg:p-10">
              <div className="sop-print-only mb-8 border-b-2 border-[#852929] pb-4">
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#852929]">
                  Gorod Logistics — Customs Bonded Warehouse
                </div>
                <h1 className="mt-1 text-2xl font-bold text-[#191919]">
                  Standard Operating Procedure
                </h1>
                <div className="mt-1 font-mono text-xs text-[#191919]">
                  GL-BWH-SOP-01 &middot; Warehouse {CBW_DETAILS.warehouseCode} &middot; Bond{' '}
                  {CBW_DETAILS.bondNumber} &middot; {CBW_DETAILS.location}
                </div>
              </div>

              {SOP_FULL_SECTIONS.map((section) => (
                <SectionView key={section.id} section={section} />
              ))}

              <div className="sop-print-hide mt-12 border-t border-[#D8D8D8] pt-6 text-center">
                <a
                  href="#top"
                  className="text-xs font-bold uppercase tracking-[0.14em] text-[#5A5A5A] underline decoration-[#C1C1C1] underline-offset-4 hover:text-[#191919]"
                >
                  Back to top
                </a>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'documents' && <SOPDocumentTemplates />}
        {activeTab === 'weight' && <SOPWeightEscalationTool />}
        {activeTab === 'removal' && <SOPRemovalValidator />}
      </main>
    </div>
  );
};
