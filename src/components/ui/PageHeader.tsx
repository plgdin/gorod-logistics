import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface PageHeaderProps {
  badge?: string;
  title: string;
  description: string;
  breadcrumbs?: { label: string; href?: string }[];
  action?: React.ReactNode;
  backgroundImage?: string;
  imageAlt?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  breadcrumbs = [{ label: 'Home', href: '/' }],
  action,
  backgroundImage = '/hero-container.jpg',
  imageAlt = '',
}) => {
  return (
    <div className="relative overflow-hidden bg-[#191919] text-white border-b border-white/15 pt-32 pb-14 md:pt-40 md:pb-20">
      {/* Layered Realistic Background Photo */}
      {backgroundImage && (
        <>
          <img
            src={backgroundImage}
            alt={imageAlt}
            loading="eager"
            fetchPriority="high"
            aria-hidden={imageAlt === ''}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#191919]/92 via-[#191919]/75 to-[#191919]/45"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#191919] via-transparent to-[#191919]/60"
          />
        </>
      )}

      <div className="relative z-10 max-w-[1440px] mx-auto px-[clamp(20px,4.5vw,64px)]">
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
            <h1 className="font-headline text-[clamp(36px,4.4vw,60px)] font-bold leading-[1.08] tracking-[-0.025em] text-white text-balance">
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
