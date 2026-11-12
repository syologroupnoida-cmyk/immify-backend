import { createHash } from 'node:crypto';
import { ApiError } from '../../utils/ApiError.js';
import { parseCsv } from '../../utils/csv.js';
import * as repo from '../../repositories/importedVendor.repository.js';

const REQUIRED_HEADERS = ['Company name', 'Category'];
const KNOWN_HEADERS = [
  'Keyword', 'Location', 'Company name', 'Category', 'Website', 'Phone',
  'Email 1', 'Email 2', 'Email 3', 'Address', 'City', 'State', 'Pincode',
  'Rating count', 'Review', 'Cid',
];

const clean = (value) => value?.trim() || null;
const normalizePhone = (value) => clean(value)?.replace(/\D/g, '') || null;
const normalizeWebsite = (value) => {
  const website = clean(value);
  if (!website) return null;
  try {
    const url = new URL(website);
    return `${url.hostname.replace(/^www\./, '').toLowerCase()}${url.pathname.replace(/\/$/, '')}`;
  } catch { return website.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); }
};
const parseReviewCount = (value) => {
  const source = clean(value)?.replace(/,/g, '');
  if (!source) return null;
  const match = source.match(/^(\d+(?:\.\d+)?)\s*([kKmM])?$/);
  if (!match) return null;
  const multiplier = match[2]?.toLowerCase() === 'k' ? 1_000 : match[2]?.toLowerCase() === 'm' ? 1_000_000 : 1;
  return Math.round(Number(match[1]) * multiplier);
};
const parseRating = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 5 ? number : null;
};
const getGoogleCid = (value) => clean(value)?.match(/[?&]cid=(\d+)/)?.[1] ?? null;

const mapRow = (row, { adminId, publish }) => {
  const companyName = clean(row['Company name']);
  const category = clean(row.Category);
  const websiteUrl = clean(row.Website);
  const phone = clean(row.Phone);
  const normalizedWebsite = normalizeWebsite(websiteUrl);
  const normalizedPhone = normalizePhone(phone);
  const googleMapsUrl = clean(row.Cid);
  const googleCid = getGoogleCid(googleMapsUrl);
  const rating = parseRating(row['Rating count']);
  const reviewCount = parseReviewCount(row.Review);
  const emails = [row['Email 1'], row['Email 2'], row['Email 3']]
    .map(clean).filter(Boolean).filter((email, index, all) => all.indexOf(email) === index);
  const validationIssues = [];
  if (!phone) validationIssues.push('MISSING_PHONE');
  else if (!/^[0-9]{10,15}$/.test(normalizedPhone)) validationIssues.push('INVALID_PHONE');
  if (!clean(row.Address)) validationIssues.push('MISSING_ADDRESS');
  if (!clean(row.City)) validationIssues.push('MISSING_CITY');
  if (!clean(row.State)) validationIssues.push('MISSING_STATE');
  else if (/years?\s+in\s+business/i.test(row.State)) validationIssues.push('SUSPICIOUS_STATE');
  if (websiteUrl && !/^https?:\/\//i.test(websiteUrl)) validationIssues.push('INVALID_WEBSITE');
  if (row['Rating count'] && rating === null) validationIssues.push('INVALID_RATING');
  if (row.Review && reviewCount === null) validationIssues.push('INVALID_REVIEW_COUNT');
  if (googleMapsUrl && !googleCid) validationIssues.push('MISSING_GOOGLE_CID');

  const identity = [companyName?.toLowerCase(), googleCid, normalizedPhone, normalizedWebsite, clean(row.Address)?.toLowerCase()]
    .map((part) => part ?? '').join('|');

  return {
    companyName,
    category,
    websiteUrl,
    normalizedWebsite,
    phone,
    normalizedPhone,
    emails,
    address: clean(row.Address),
    city: clean(row.City),
    state: clean(row.State),
    pincode: clean(row.Pincode),
    rating,
    reviewCount,
    googleMapsUrl,
    googleCid,
    sourceKeyword: clean(row.Keyword),
    sourceLocation: clean(row.Location),
    sourceFingerprint: createHash('sha256').update(identity).digest('hex'),
    sourceRow: row.__rowNumber,
    validationIssues,
    isPublished: publish,
    importedByAdminId: adminId,
  };
};

export const importCsv = async ({ buffer, adminId, publish }) => {
  if (!buffer?.length) throw ApiError.badRequest('Attach a CSV file using the "file" form field.');
  const rows = parseCsv(buffer.toString('utf8'));
  if (rows.length > 5_000) throw ApiError.badRequest('A single import cannot exceed 5,000 rows.');
  const headers = Object.keys(rows[0]).filter((header) => header !== '__rowNumber');
  const missingHeaders = REQUIRED_HEADERS.filter((header) => !headers.includes(header));
  if (missingHeaders.length) throw ApiError.badRequest(`Missing required CSV header(s): ${missingHeaders.join(', ')}.`);
  const unknownHeaders = headers.filter((header) => !KNOWN_HEADERS.includes(header));

  const rejected = [];
  const accepted = [];
  for (const row of rows) {
    if (!clean(row['Company name']) || !clean(row.Category)) {
      rejected.push({ row: row.__rowNumber, reason: 'Company name and Category are required.' });
      continue;
    }
    accepted.push(mapRow(row, { adminId, publish }));
  }
  if (!accepted.length) throw ApiError.badRequest('No valid vendor rows were found.', { rejected });

  const duplicatesInFile = accepted.length - new Set(accepted.map((record) => record.sourceFingerprint)).size;
  const deduplicated = [...new Map(accepted.map((record) => [record.sourceFingerprint, record])).values()];
  const result = await repo.importMany(deduplicated);
  return {
    totalRows: rows.length,
    acceptedRows: deduplicated.length,
    rejectedRows: rejected.length,
    duplicatesInFile,
    rowsWithIssues: deduplicated.filter((record) => record.validationIssues.length > 0).length,
    created: result.created,
    updated: result.updated,
    published: publish,
    unknownHeaders,
    rejected,
  };
};

export const listAdmin = (query) => repo.listAdmin(query);
export const getAdmin = async (id) => {
  const vendor = await repo.findAdminById(id);
  if (!vendor) throw ApiError.notFound('Imported vendor not found.');
  return vendor;
};
export const setPublished = async (id, isPublished) => {
  await getAdmin(id);
  return repo.setPublished(id, isPublished);
};

const PUBLIC_SELECT = {
  id: true, companyName: true, category: true, websiteUrl: true, phone: true,
  address: true, city: true, state: true, pincode: true, rating: true,
  reviewCount: true, googleMapsUrl: true, createdAt: true, updatedAt: true,
};
export const listPublic = (query) => repo.listPublic(query, PUBLIC_SELECT);
export const getPublic = async (id) => {
  const vendor = await repo.findPublicById(id, PUBLIC_SELECT);
  if (!vendor) throw ApiError.notFound('Public vendor not found.');
  return vendor;
};
