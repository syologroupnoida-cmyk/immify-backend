import { ApiError } from './ApiError.js';

// RFC-4180-style parser supporting quoted commas, escaped quotes, and newlines.
export const parseCsv = (input) => {
  const text = String(input ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(value);
      value = '';
    } else if (char === '\n') {
      row.push(value.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }

  if (quoted) throw ApiError.badRequest('CSV contains an unclosed quoted value.');
  if (value.length || row.length) {
    row.push(value.replace(/\r$/, ''));
    rows.push(row);
  }

  const nonEmptyRows = rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
  if (nonEmptyRows.length < 2) throw ApiError.badRequest('CSV must contain a header and at least one data row.');

  const headers = nonEmptyRows[0].map((header) => header.trim());
  if (new Set(headers).size !== headers.length) throw ApiError.badRequest('CSV contains duplicate headers.');

  return nonEmptyRows.slice(1).map((cells, index) => {
    const record = { __rowNumber: index + 2 };
    headers.forEach((header, column) => { record[header] = (cells[column] ?? '').trim(); });
    return record;
  });
};
