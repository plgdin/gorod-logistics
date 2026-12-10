export interface DocumentTemplatesConfig {
  companyHeader: string;
  divisionLine: string;
  warehouseCode: string;
  bondNumber: string;
  warehouseAddress: string;
  contactLine: string;
  footerAddress: string;
  footerNote: string;
  signatoryName: string;
  signatoryTitle: string;
  spaceCertTitle: string;
  spaceCertIntro: string;
  spaceCertClosing: string;
  graTitle: string;
  graIntro: string;
  graClosing: string;
  outpassTitle: string;
  outpassIntro: string;
  outpassClosing: string;
  registerTitle: string;
  registerIntro: string;
}

export const DEFAULT_DOCUMENT_TEMPLATES: DocumentTemplatesConfig = {
  companyHeader: 'GOROD LOGISTICS',
  divisionLine: '(A Division of Gorod International Agency Pvt Ltd)',
  warehouseCode: 'TRV1U001',
  bondNumber: '2002591018',
  warehouseAddress: 'Directorate of Port, Valiyathura, Thiruvananthapuram, 695008',
  contactLine: 'business@gorod.agency, 0471-3191914',
  footerAddress:
    'Tc 95/238 Poonthi Road, Anamugham, Trivandrum, Kerala, 695029 - info@gorod.agency, 0471-3191914',
  footerNote:
    '"This document has been digitally generated to support environmental sustainability."',
  signatoryName: 'Ankit Praveen Pattom',
  signatoryTitle: 'CEO',
  spaceCertTitle: 'Space Availability Certificate',
  spaceCertIntro:
    'This is to confirm that space is available at our Public Bonded Warehouse for the storage of the below-mentioned import cargo:',
  spaceCertClosing:
    'We Gorod International Agency Pvt Ltd concur to store the above cargo at our Public Bonded Warehouse under the applicable customs regulations and warehouse procedures.',
  graTitle: 'Goods Received Acknowledgement (GRA)',
  graIntro:
    'This is to acknowledge that the below-mentioned import cargo has been physically received, inspected, weighed, and stored in our Public Bonded Warehouse under Customs custody:',
  graClosing:
    'The above goods are held in bonded custody subject to the provisions of the Customs Act, 1962 and applicable Public Bonded Warehouse procedures.',
  outpassTitle: 'Bonded Warehouse Outpass / Gate Pass',
  outpassIntro:
    'Authorizes physical release and gate-out of the below-mentioned bonded cargo following Customs clearance and Accounts No-Due Certificate (NDC):',
  outpassClosing:
    'Security must verify Gate Pass number, vehicle registration, and OTL/seal before recording gate-out.',
  registerTitle: 'Security Physical Inward & Outward Register',
  registerIntro:
    'Mandatory physical gate register maintained by Security for all incoming and outgoing bonded cargo vehicles.',
};

const STORAGE_KEY = 'gorod_cbw_doc_templates_v1';

export function getDocumentTemplates(): DocumentTemplatesConfig {
  if (typeof window === 'undefined') return DEFAULT_DOCUMENT_TEMPLATES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DOCUMENT_TEMPLATES;
    return { ...DEFAULT_DOCUMENT_TEMPLATES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_DOCUMENT_TEMPLATES;
  }
}

export function saveDocumentTemplates(next: DocumentTemplatesConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function resetDocumentTemplates(): DocumentTemplatesConfig {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return DEFAULT_DOCUMENT_TEMPLATES;
}

