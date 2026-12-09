import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface PageHeaderProps {
  badge?: string;
  title: string;
  description: string;
  breadcrumbs?: { label: string; href?: string }[];
  action?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  badge,
  title,
  description,
  breadcrumbs = [{ label: 'Home', href: '/' }],
  action,
}) => {
  return (
    <div className="bg-[#191919] text-white border-b border-white/15 pt-28 pb-12 md:pt-36 md:pb-16">
      <div className="max-w-[1440px] mx-auto px-[clamp(20px,4.5vw,64px)]">
        {/* Breadcrumbs */}
        <nav className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C1C1C1] mb-4">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[#5A5A5A]" />}
              {crumb.href ? (
                <Link to={crumb.href} className="hover:text-white transition-colors">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-white">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl">
            {badge && (
              <span className="inline-flex items-center gap-2 px-3.5 py-1 bg-[#222222] text-[#C96A6A] border border-white/15 text-[11px] font-bold tracking-[0.16em] uppercase mb-4">
                <span className="w-1.5 h-1.5 bg-[#852929]" />
                {badge}
              </span>
            )}
            <h1 className="font-headline text-[clamp(36px,4.4vw,60px)] font-bold leading-[1.08] tracking-[-0.025em] text-white">
              {title}
            </h1>
            <p className="mt-4 text-[15px] sm:text-base text-[#C1C1C1] leading-[1.6] max-w-2xl">
              {description}
            </p>
          </div>

          {action && <div className="shrink-0">{action}</div>}
        </div>
      </div>
    </div>
  );
};
