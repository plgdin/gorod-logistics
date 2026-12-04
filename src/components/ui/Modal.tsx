import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

type ModalWidth = 'md' | 'lg' | 'xl' | '2xl';

const WIDTH_CLASSES: Record<ModalWidth, string> = {
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  sopTag?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: ModalWidth;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  description,
  sopTag,
  children,
  footer,
  width = 'lg',
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#191919]/65 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={`flex max-h-[calc(100vh-2rem)] w-full ${WIDTH_CLASSES[width]} flex-col overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white text-[#191919] shadow-[0_18px_50px_rgba(25,25,25,0.18)]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#D8D8D8] bg-white px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={titleId} className="text-base font-bold tracking-tight text-[#191919]">
                {title}
              </h2>
              {sopTag && (
                <span className="rounded-[2px] border border-[#852929] bg-[#F4E9E9] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#852929]">
                  {sopTag}
                </span>
              )}
            </div>
            {description && (
              <p id={descriptionId} className="mt-1 text-xs leading-relaxed text-[#5A5A5A]">
                {description}
              </p>
            )}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-[4px] border border-transparent p-1.5 text-[#5A5A5A] transition-colors hover:border-[#D8D8D8] hover:bg-[#F2F2F2] hover:text-[#191919] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="desk-surface flex-1 overflow-y-auto bg-white px-6 py-5">{children}</div>

        {footer && (
          <div className="border-t border-[#D8D8D8] bg-[#F2F2F2] px-6 py-3">{footer}</div>
        )}
      </div>
    </div>
  );
};
