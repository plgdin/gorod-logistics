import { supabase } from './supabase';

export interface UploadedDocumentResult {
  path: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface ExtractedPdfFields {
  boeNumber?: string;
  boeDate?: string;
  iecCode?: string;
  bondNumber?: string;
  portCode?: string;
  warehouseCode?: string;
  chaName?: string;
  igmNumber?: string;
  mawbNumber?: string;
  invoiceNumber?: string;
  assessableValueInr?: string;
  customerName?: string;
  addressLine?: string;
  city?: string;
  cargoDesc?: string;
  packages?: number;
  declaredWeightKg?: number;
  oocNumber?: string;
  leoNumber?: string;
  shippingBillNumber?: string;
  formANumber?: string;
  rawPreview: string;
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export async function uploadCbwDocument(
  file: File,
  folder: string,
  prefix: string = 'doc'
): Promise<UploadedDocumentResult> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds the 15 MB upload limit.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${folder}/${prefix}-${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from('cbw-documents')
    .upload(storagePath, file, { upsert: false });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  return {
    path: storagePath,
    fileName: file.name,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };
}

export async function getCbwDocumentSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('cbw-documents')
    .createSignedUrl(path, 300);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Could not generate download link.');
  }
  return data.signedUrl;
}

const MONTH_MAP: Record<string, string> = {
  JAN: '01',
  FEB: '02',
  MAR: '03',
  APR: '04',
  MAY: '05',
  JUN: '06',
  JUL: '07',
  AUG: '08',
  SEP: '09',
  OCT: '10',
  NOV: '11',
  DEC: '12',
};

function normalizeIsoDate(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = /^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/.exec(trimmed);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const dMonY = /^(\d{1,2})[\-\s]([A-Za-z]{3})[\-\s](\d{2,4})$/.exec(trimmed);
  if (dMonY) {
    const mon = MONTH_MAP[dMonY[2].toUpperCase()];
    if (mon) {
      const year = dMonY[3].length === 2 ? `20${dMonY[3]}` : dMonY[3];
      return `${year}-${mon}-${dMonY[1].padStart(2, '0')}`;
    }
  }
  return undefined;
}

/**
 * Parse text extracted from Indian Customs ICEGATE Bills of Entry, Shipping Bills,
 * or standard customs/invoice PDFs.
 */
export function parseExtractedCustomsText(text: string): ExtractedPdfFields {
  const normalized = text.replace(/\r/g, '\n');

  // 1. BOE Number & Date — try ICEGATE header row first (e.g. "INTRV4 9364425 19/05/2026 W" or "INTRV4 3844854 17-SEP-26 WAREHO"),
  //    then generic "BOE No: ..." / "Bill of Entry No: ..." labels.
  const icegateBeHeader =
    /\b([A-Z0-9]{4,8})\s+(\d{6,10})\s+(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{1,2}-[A-Za-z]{3}-\d{2,4})\s+(?:WAREHO\w*|[WHIX])\b/i.exec(
      normalized
    );
  const icegateBareBe =
    /BE\s*No\s+BE\s*Date[\s\S]{0,120}?\b(\d{6,10})\s+(\d{2}[\/\-]\d{2}[\/\-]\d{4}|\d{1,2}-[A-Za-z]{3}-\d{2,4})/i.exec(
      normalized
    );
  const boeMatch =
    /(?:BOE|Bill\s*of\s*Entry|B\/E|BE)\s*(?:No\.?|Number|#|:)?\s*[:\-]\s*([A-Z0-9\/\-]{5,24})/i.exec(
      normalized
    ) ||
    /(?:BOE|Bill\s*of\s*Entry|B\/E)\s+(?:No\.?|Number|#)\s+([A-Z0-9\/\-]{5,24})/i.exec(
      normalized
    );
  const validLabeledBoe = boeMatch?.[1] && /\d/.test(boeMatch[1]) ? boeMatch[1].trim() : undefined;
  const dateMatch =
    /(?:BOE\s*Date|Date\s*of\s*Filing|Filing\s*Date|BE\s*Date|Date)\s*[:\-]\s*(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})/i.exec(
      normalized
    );

  // 2. IEC Code (supports "IEC/Br 0513057994/5" and "IEC Code: 0801001234")
  const iecMatch =
    /(?:IEC\/Br|IEC|Importer\s*Exporter\s*Code)\s*(?:No\.?|Code)?\s*[:\-]?\s*([A-Z0-9]{10})(?:\/\d+)?\b/i.exec(
      normalized
    );

  // 3. Bond Number (prefer WH warehouse bond from ICEGATE Bond Details)
  const whBondMatch = /\b(\d{7,15})\s+(?:[A-Z0-9]+\s+)?WH\b/i.exec(normalized);
  const genericBondMatch =
    /(?:Bond\s*(?:No\.?|Number|#)|1\.BOND\s*NO\.?)\s*[:\-]?\s*([A-Z0-9\/\-]{6,20})/i.exec(
      normalized
    );

  // 4. Packages & Gross Weight (supports ICEGATE "PKG 1 G.WT (KGS) 66" and "10.PKG 11.GW" or standard labels)
  const icegatePkgWtMatch =
    /\bPKG\s+(\d{1,6})\s+G\.?WT\s*\(?\s*KGS?\s*\)?\s+(\d+(?:,\d{3})*(?:\.\d+)?)/i.exec(
      normalized
    );
  const pkgMatch =
    icegatePkgWtMatch ||
    /(?:Packages|No\.?\s*of\s*Packages|Pkg(?:s)?|Cartons)\s*[:\-]?\s*(\d{1,6})/i.exec(
      normalized
    );
  const wtMatch =
    (icegatePkgWtMatch ? [icegatePkgWtMatch[0], icegatePkgWtMatch[2]] : null) ||
    /(?:Gross\s*Weight|Declared\s*Weight|Total\s*Weight|Net\s*Weight|G\.?WT)\s*(?:\(?\s*kg(?:s)?\s*\)?)?\s*[:\-]?\s*(\d+(?:,\d{3})*(?:\.\d+)?)/i.exec(
      normalized
    );

  // 5. Customer / Importer Name & Address
  const icegateImporterMatch =
    /1\.IMPORTER\s*NAME\s*&?\s*ADDRESS[^\n]*\n\s*([A-Z0-9][A-Z0-9 &.,()\/\-]{2,75}?)(?:\s+3\.AEO|\s+2\.CB|\n|$)/i.exec(
      normalized
    );
  const oocImporterMatch =
    /\bImporter\s+([A-Z][A-Z0-9 &.,()\/\-]{3,75}?)(?:\n|$)/i.exec(normalized);
  const custMatch =
    icegateImporterMatch ||
    /(?:Importer|Consignee|Customer|Company)\s*(?:Name)?\s*[:\-]\s*([^\n]{3,80})/i.exec(
      normalized
    ) ||
    oocImporterMatch;
  const icegateAddrBlock =
    /1\.IMPORTER\s*NAME\s*&?\s*ADDRESS[^\n]*\n[^\n]+\n([\s\S]{5,220}?)(?:\n\s*(?:AD\s*CODE|C\.\s*DUTY|1\.BCD|\d+\.UCR))/i.exec(
      normalized
    );
  let addressLine: string | undefined;
  let city: string | undefined;
  if (icegateAddrBlock) {
    const addrLines = icegateAddrBlock[1]
      .split('\n')
      .map((l) => l.replace(/\b(?:3\.AEO|4\.UCR|2\.CB\s*NAME.*)\b/gi, '').trim())
      .filter((l) => l.length > 0 && !/^\d\./.test(l));
    if (addrLines.length > 0) {
      addressLine = addrLines.join(', ');
      const cityLine = addrLines.find((l) => /[A-Z]{3,}\s+[A-Z]{3,}/.test(l) && !/AIRPORT|ROAD|STREET/i.test(l));
      if (cityLine) {
        city = cityLine.split(/\s+/)[0];
      }
    }
  }

  // 6. Cargo Description (standard label or summarized ICEGATE Part-II items)
  const descMatch =
    /(?:Cargo\s*Description|Description\s*of\s*Goods|Goods\s*Description|Item\s*Description)\s*[:\-]\s*([^\n]{3,120})/i.exec(
      normalized
    );

  // 7. Clearances (OOC / LEO / Shipping Bill / Form A)
  const oocMatch =
    /(?:OOC|Out\s*of\s*Charge)\s*(?:No\.?|Number|Ref)\s*[:\-]?\s*([A-Z0-9\/\-]{4,24})/i.exec(
      normalized
    );
  const leoMatch =
    /(?:LEO|Let\s*Export\s*Order)\s*(?:No\.?|Number|Ref)\s*[:\-]?\s*([A-Z0-9\/\-]{4,24})/i.exec(
      normalized
    );
  const sbMatch =
    /(?:Shipping\s*Bill|S\/B)\s*(?:No\.?|Number)\s*[:\-]?\s*([A-Z0-9\/\-]{5,24})/i.exec(
      normalized
    );
  const formAMatch =
    /(?:Form\s*A)\s*(?:No\.?|Number|Ref)\s*[:\-]?\s*([A-Z0-9\/\-]{4,24})/i.exec(
      normalized
    );

  // 8. Port, Warehouse Code, CHA, IGM/MAWB, Invoice & Assessable Value
  const portCode = icegateBeHeader?.[1]?.trim().toUpperCase();
  const whCodeMatch =
    /(?:4\.WH\s*CODE|WH\s*Code)[^\n]*\n[^\n]*?\b([A-Z0-9]{6,12})\b/i.exec(normalized) ||
    /\b(TRV[A-Z0-9]{4,8})\b/.exec(normalized);
  const chaMatch =
    /2\.CB\s*NAME\s+([^\n]+?)(?:\s+3\.AEO|\n|$)/i.exec(normalized) ||
    /CHA\s*NAME\s*[:\-]\s*([^\n]+)/i.exec(normalized) ||
    /\bCHA\s+([A-Z][A-Z0-9 &.,()\/\-]{3,75}?)(?:\n|$)/i.exec(normalized);
  const igmMawbMatch =
    /\b(\d{6,8})\s+\d{2}\/\d{2}\/\d{4}\s+\d{2}\/\d{2}\/\d{4}\s+\d+\s+(\d{8,14})\s+\d{2}\/\d{2}\/\d{4}/i.exec(
      normalized
    );
  const invoiceSummaryMatch =
    /1\.S\.?NO\s+2\.INVOICE\s*NO[^\n]*\n\s*1\s+([A-Z0-9\/\-]{3,20})\s+([\d,.]+)\s+([A-Z]{3})/i.exec(
      normalized
    );
  const assessableValMatch =
    /18\.TOT\.ASS\s*VAL[^\n]*\n[^\n]*?\b(\d{4,12}(?:\.\d+)?)\s*$/im.exec(normalized);

  const parsedWeight = wtMatch ? Number(wtMatch[1].replace(/,/g, '')) : undefined;
  const parsedPackages = pkgMatch ? Number(pkgMatch[1]) : undefined;

  const boeNumber =
    icegateBeHeader?.[2]?.trim() ||
    icegateBareBe?.[1]?.trim() ||
    validLabeledBoe;

  const rawDate =
    dateMatch?.[1] || icegateBeHeader?.[3] || icegateBareBe?.[2];

  const bondNumber = whBondMatch?.[1]?.trim() || genericBondMatch?.[1]?.trim();
  const fallbackCargoDesc = summarizeIcegateCargo(normalized);

  return {
    boeNumber,
    boeDate: rawDate ? normalizeIsoDate(rawDate) : undefined,
    iecCode: iecMatch?.[1]?.trim().toUpperCase(),
    bondNumber,
    portCode,
    warehouseCode: whCodeMatch?.[1]?.trim().toUpperCase(),
    chaName: chaMatch?.[1]?.trim(),
    igmNumber: igmMawbMatch?.[1]?.trim(),
    mawbNumber: igmMawbMatch?.[2]?.trim(),
    invoiceNumber: invoiceSummaryMatch
      ? `${invoiceSummaryMatch[1].trim()} (${invoiceSummaryMatch[2]} ${invoiceSummaryMatch[3]})`
      : undefined,
    assessableValueInr: assessableValMatch?.[1]?.trim(),
    customerName: custMatch?.[1]?.trim(),
    addressLine,
    city,
    cargoDesc: descMatch?.[1]?.trim() || fallbackCargoDesc,
    packages:
      parsedPackages && Number.isFinite(parsedPackages) && parsedPackages > 0
        ? parsedPackages
        : undefined,
    declaredWeightKg:
      parsedWeight && Number.isFinite(parsedWeight) && parsedWeight > 0
        ? parsedWeight
        : undefined,
    oocNumber: oocMatch?.[1]?.trim(),
    leoNumber: leoMatch?.[1]?.trim(),
    shippingBillNumber: sbMatch?.[1]?.trim(),
    formANumber: formAMatch?.[1]?.trim(),
    rawPreview: normalized.trim().slice(0, 500),
  };
}

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
}

/**
 * Reconstruct visual reading order (top-to-bottom, left-to-right) from pdfjs text items
 * so tabular customs PDFs (like ICEGATE BOEs) keep labels aligned with their row values.
 */
function reconstructPdfPageLines(items: Array<Record<string, unknown>>): string {
  const positioned: PositionedTextItem[] = [];
  for (const item of items) {
    if (typeof item.str !== 'string' || !item.str.trim()) continue;
    const transform = Array.isArray(item.transform) ? item.transform : null;
    const x = transform && typeof transform[4] === 'number' ? transform[4] : 0;
    const y = transform && typeof transform[5] === 'number' ? transform[5] : 0;
    positioned.push({ str: item.str.trim(), x, y });
  }

  positioned.sort((a, b) => {
    const yDiff = b.y - a.y;
    if (Math.abs(yDiff) > 3) return yDiff;
    return a.x - b.x;
  });

  const rows: string[] = [];
  let currentY: number | null = null;
  let currentRow: string[] = [];

  for (const item of positioned) {
    if (currentY === null || Math.abs(currentY - item.y) <= 3) {
      currentY = currentY ?? item.y;
      currentRow.push(item.str);
    } else {
      rows.push(currentRow.join(' '));
      currentY = item.y;
      currentRow = [item.str];
    }
  }
  if (currentRow.length > 0) {
    rows.push(currentRow.join(' '));
  }

  return rows.join('\n');
}

function toTitleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * Summarize multi-line ICEGATE Part-II cargo items into a concise 1-line description.
 */
function summarizeIcegateCargo(text: string): string | undefined {
  const itemRegex = /\b\d{1,3}\s+\d{8}\s+([A-Z0-9][^\n]{3,110})/g;
  const rawItems: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = itemRegex.exec(text)) !== null) {
    rawItems.push(m[1].trim());
  }
  if (rawItems.length === 0) return undefined;

  const totalItemsMatch = /\bNos\s+\d+\s+(\d{1,4})\s+\d+/i.exec(text);
  const totalCount = totalItemsMatch ? Number(totalItemsMatch[1]) : rawItems.length;

  if (rawItems.length === 1 && totalCount <= 1) {
    return rawItems[0].replace(/\s+\d+\.\d{2,}.*$/, '').trim();
  }

  const counts = new Map<string, number>();
  for (const raw of rawItems) {
    const cleaned = raw
      .replace(/\s+\d+\.\d{2,}.*$/, '')
      .replace(/^P\/?NO\.?\s*:?\s*/i, '')
      .replace(/\bPN\s+[A-Z0-9\-:]+.*$/i, '')
      .replace(/\bFOR\s+(?:AIESL|MRO|CUSTOM).*$/i, '')
      .replace(/\bAS\s+FOC.*$/i, '')
      .replace(/[^A-Za-z0-9\s-]/g, ' ')
      .trim();

    const words = cleaned
      .split(/\s+/)
      .filter((w) => w.length > 1 && !/^(?:S|AY|PN|FOR|THE|AND|OF)$/i.test(w))
      .slice(0, 2);
    if (words.length === 0) continue;
    const label = words.map(toTitleCase).join(' ');
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const topCategories = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name]) => name);

  if (topCategories.length === 0) {
    return rawItems[0].replace(/\s+\d+\.\d{2,}.*$/, '').trim();
  }

  const isMro = /\bMRO\b/i.test(text);
  const prefix = isMro ? 'MRO Spares' : 'Assorted Cargo';
  const moreSuffix = totalCount > topCategories.length ? ' & more' : '';
  return `${prefix} (${totalCount} items): ${topCategories.join(', ')}${moreSuffix}`;
}

export async function extractPdfDocumentDetails(
  file: File
): Promise<ExtractedPdfFields> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buffer }).promise;
  const maxPages = Math.min(doc.numPages, 8);
  const chunks: string[] = [];

  for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
    const page = await doc.getPage(pageNo);
    const content = await page.getTextContent();
    const pageText = reconstructPdfPageLines(
      content.items as unknown as Array<Record<string, unknown>>
    );
    chunks.push(pageText);
  }

  return parseExtractedCustomsText(chunks.join('\n'));
}
