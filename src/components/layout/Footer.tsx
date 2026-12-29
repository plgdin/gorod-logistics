import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass, Mail, MapPin, Phone } from 'lucide-react';
import { SelectDropdown, type SelectOption } from '../ui/SelectDropdown';
import { DatePicker } from '../ui/DatePicker';
import { PortMap } from '../PortMap';
import { TARIFFS } from '../../data/tariffs';
import { isHomePath } from './homeRoutes';

const CARGO_MODE_OPTIONS: Array<SelectOption<string>> = [
  { value: 'Air Cargo Bonded', label: 'Air Cargo Bonded Warehousing', badge: 'AIR' },
  { value: 'Sea Freight Covered', label: 'Sea Freight Covered Storage (FCL/LCL)', badge: 'SEA' },
  { value: 'Ex-Bond Clearance', label: 'Ex-Bond Clearance (Sec 68)', badge: 'SEC 68' },
  { value: 'Re-Export / Transfer', label: 'Re-Export / Bond Transfer (Sec 67/69)', badge: 'SEC 67/69' },
  { value: 'Section 64 VAS', label: 'Value-Added Handling (Sec 64)', badge: 'VAS' },
];

const BAY_ALLOCATION_OPTIONS: Array<SelectOption<string>> = [
  { value: 'Air Consignment (kg)', label: 'Air Consignment (per kg / week)' },
  { value: '20ft Container Bay (20 m²)', label: '20ft Container Bay (20 m² min)' },
  { value: '40ft Container Bay (40 m²)', label: '40ft Container Bay (40 m² min)' },
  { value: 'Custom / Multi-Bay', label: 'Custom / Multi-Bay Space' },
];

export const Footer: React.FC = () => {
  const { pathname } = useLocation();
  const isHome = isHomePath(pathname);

  const [formState, setFormState] = useState({
    name: '',
    email: '',
    boeOrCargo: '',
    allocation: 'Air Consignment (kg)',
    service: 'Air Cargo Bonded',
    eta: '',
    notes: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; email?: string } = {};
    if (!formState.name.trim()) {
      nextErrors.name = 'Please enter your name or company.';
    }
    const emailTrimmed = formState.email.trim();
    if (!emailTrimmed) {
      nextErrors.email = 'Please enter your corporate email.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitted(true);
  };

  return (
    <footer
      id="contact"
      className={`footer ${isHome ? 'footer--transparent' : 'footer--backdrop'}`}
    >
      {!isHome && (
        <>
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-bottom bg-no-repeat"
            style={{ backgroundImage: "url('/footer1.png')" }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-[#0b0b0c]/70"
            aria-hidden="true"
          />
        </>
      )}

      <div className="footer__container">
        <div className="footer__eyebrow">
          <span>03 / CONTACT &amp; SPACE BOOKING</span>
        </div>

        {/* Strategic Facility Hero Card (Exact Marine Liquid Glass Layout) */}
        <div className="footer__vizhinjam-hero">
          <div className="footer__vizhinjam-copy">
            <div className="footer__vizhinjam-badge-row">
              <span className="footer__vizhinjam-badge">
                <Compass size={13} aria-hidden="true" />
                THIRUVANANTHAPURAM &bull; LICENSED CBW TRV1U001
              </span>
            </div>
            <h2 className="footer__vizhinjam-title">
              <em>Valiyathura</em> — Customs-Bonded Gateway for Air &amp; Sea Cargo.
            </h2>
            <p className="footer__vizhinjam-subtitle">
              BOND NO. 2002591018 &bull; INDIAN CUSTOMS ACT 1962 (SEC 57 / 58)
            </p>
            <p className="footer__vizhinjam-desc">
              Operating along the Directorate of Port corridor in Thiruvananthapuram, Gorod Logistics
              supports importers, customs brokers, and freight forwarders with duty-deferred bonded
              custody, calibrated weighbridge verification, and transparent published tariffs.
            </p>
          </div>

          <div className="footer__vizhinjam-stats" aria-label="Facility operational metrics">
            <div className="footer__vizhinjam-stat">
              <span className="footer__vizhinjam-stat-value">1:1</span>
              <span className="footer__vizhinjam-stat-label">
                Bill of Entry to Job Reference Custody Tracking
              </span>
            </div>
            <div className="footer__vizhinjam-stat">
              <span className="footer__vizhinjam-stat-value">±5 kg</span>
              <span className="footer__vizhinjam-stat-label">
                Calibrated Weighbridge Tolerance &amp; Hold Rule
              </span>
            </div>
            <div className="footer__vizhinjam-stat">
              <span className="footer__vizhinjam-stat-value">24/7</span>
              <span className="footer__vizhinjam-stat-label">
                Gate Security, OTL Verification &amp; Release Desk
              </span>
            </div>
          </div>
        </div>

        {/* Parallel Two-Column Glass + White Form Grid */}
        <div className="footer__main-grid">
          <div className="footer__left-pane">
            <div className="footer__brand-block">
              <div className="footer__cta-badge">FREIGHT, CONTAINERS &amp; BONDED OPERATIONS</div>
              <h2 className="footer__cta-headline">
                Our Representation.<br />
                Your Operations.<br />
                Every City.
              </h2>
              <p className="footer__brand-tagline">
                UK &amp; India freight coordination, container haulage, and licensed bonded storage
                with published rates effective {TARIFFS.airCargo.effectiveDate}.
              </p>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/15 pt-4 text-xs font-semibold text-white/85">
                <Link to="/tariffs/air-cargo" className="hover:text-[#e6b8a2]">
                  Air Cargo Tariff →
                </Link>
                <Link to="/tariffs/sea-cargo" className="hover:text-[#e6b8a2]">
                  Sea Cargo Tariff →
                </Link>
                <Link to="/terms" className="hover:text-[#e6b8a2]">
                  Terms
                </Link>
                <Link to="/privacy" className="hover:text-[#e6b8a2]">
                  Privacy
                </Link>
                <Link to="/login" className="hover:text-[#e6b8a2]">
                  CBW Portal →
                </Link>
              </div>
            </div>

            <div className="footer__contact-card">
              <div className="footer__contact-office">
                <div className="footer__contact-icon-box">
                  <MapPin size={18} />
                </div>
                <div className="footer__contact-info">
                  <h3 className="footer__contact-title">Bonded Warehouse Desk</h3>
                  <p className="footer__contact-address">
                    Directorate of Port, Valiyathura,<br />
                    Thiruvananthapuram, Kerala - 695008
                  </p>
                </div>
              </div>
              <div className="footer__contact-links">
                <a href="tel:04713191914" className="footer__contact-link">
                  <Phone size={14} className="footer__contact-link-icon" />
                  <span>0471-3191914</span>
                </a>
                <a href="mailto:business@gorod.agency" className="footer__contact-link">
                  <Mail size={14} className="footer__contact-link-icon" />
                  <span>business@gorod.agency</span>
                </a>
              </div>
            </div>

            <PortMap />
          </div>

          <div id="inquiry-form" className="footer__right-pane">
            <div className="footer-form-card">
              {submitted ? (
                <div className="form-success-box">
                  <CheckCircle2 size={52} className="success-icon" />
                  <h3 className="success-title">Space &amp; Cargo Enquiry Logged</h3>
                  <p className="success-text">
                    Thank you, <strong>{formState.name}</strong>. Your inquiry for{' '}
                    <strong>{formState.service}</strong> ({formState.allocation}) has been queued
                    for our compliance &amp; warehouse desk.
                  </p>
                  <p className="success-subtext">
                    Our operations team will verify bay availability and revert with Space
                    Certificate &amp; tariff confirmation shortly.
                  </p>
                  <button
                    type="button"
                    className="btn-form-submit"
                    onClick={() => {
                      setSubmitted(false);
                      setFormState({
                        name: '',
                        email: '',
                        boeOrCargo: '',
                        allocation: 'Air Consignment (kg)',
                        service: 'Air Cargo Bonded',
                        eta: '',
                        notes: '',
                      });
                    }}
                    style={{ marginTop: '24px', maxWidth: '280px', marginInline: 'auto' }}
                  >
                    SUBMIT ANOTHER ENQUIRY
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="agency-form" noValidate>
                  <div className="form-header-group">
                    <div className="form-eyebrow">CBW TRV1U001 &bull; SPACE BOOKING</div>
                    <h3 className="form-heading">Warehouse Space / Cargo Enquiry</h3>
                    <p className="form-subheading">
                      Share your cargo particulars below for Space Certificate and tariff support.
                    </p>
                  </div>

                  <div className="form-fields-container">
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="footer-name" className="form-label">
                          Full Name / Company *
                        </label>
                        <input
                          id="footer-name"
                          type="text"
                          required
                          placeholder="e.g. Rajesh Nair / Apex Imports"
                          className={`form-input${errors.name ? ' form-input--error' : ''}`}
                          value={formState.name}
                          onChange={(e) => {
                            setFormState({ ...formState, name: e.target.value });
                            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                          }}
                        />
                        {errors.name && (
                          <span className="form-error-msg" role="alert">
                            {errors.name}
                          </span>
                        )}
                      </div>

                      <div className="form-group">
                        <label htmlFor="footer-email" className="form-label">
                          Corporate Email *
                        </label>
                        <input
                          id="footer-email"
                          type="email"
                          required
                          placeholder="e.g. ops@company.com"
                          className={`form-input${errors.email ? ' form-input--error' : ''}`}
                          value={formState.email}
                          onChange={(e) => {
                            setFormState({ ...formState, email: e.target.value });
                            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                          }}
                        />
                        {errors.email && (
                          <span className="form-error-msg" role="alert">
                            {errors.email}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="footer-cargo" className="form-label">
                          BOE / Cargo Reference
                        </label>
                        <input
                          id="footer-cargo"
                          type="text"
                          placeholder="e.g. Industrial Machinery / 40 pkgs"
                          className="form-input"
                          value={formState.boeOrCargo}
                          onChange={(e) =>
                            setFormState({ ...formState, boeOrCargo: e.target.value })
                          }
                        />
                      </div>

                      <div className="form-group">
                        <SelectDropdown
                          id="footer-allocation"
                          label="Bay / Tariff Mode"
                          value={formState.allocation}
                          options={BAY_ALLOCATION_OPTIONS}
                          onChange={(val) => setFormState({ ...formState, allocation: val })}
                        />
                      </div>
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <SelectDropdown
                          id="footer-service"
                          label="Service Classification"
                          value={formState.service}
                          options={CARGO_MODE_OPTIONS}
                          onChange={(val) => setFormState({ ...formState, service: val })}
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor="footer-eta" className="form-label">
                          Estimated Arrival Date (ETA)
                        </label>
                        <DatePicker
                          id="footer-eta"
                          value={formState.eta}
                          onChange={(val) => setFormState({ ...formState, eta: val })}
                          placeholder="dd-mm-yyyy"
                        />
                      </div>
                    </div>

                    <div className="form-group form-group--full">
                      <label htmlFor="footer-notes" className="form-label">
                        Cargo / Handling Notes (Optional)
                      </label>
                      <textarea
                        id="footer-notes"
                        rows={3}
                        placeholder="Gross weight, package dimensions, special cargo or Sec 64 handling needs..."
                        className="form-input form-textarea"
                        value={formState.notes}
                        onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-footer-action">
                    <button type="submit" className="btn-form-submit">
                      <span>SUBMIT SPACE &amp; CARGO ENQUIRY</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="footer__top-copyright">
        &copy; {new Date().getFullYear()} Gorod International Agency Pvt Ltd &middot; Gorod
        Logistics CBW TRV1U001. All rights reserved.
      </div>
    </footer>
  );
};
