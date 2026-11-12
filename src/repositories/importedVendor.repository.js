import prisma from '../config/db.js';

const filtersWhere = ({ search, category, city, state }) => ({
  ...(search && { OR: [
    { companyName: { contains: search, mode: 'insensitive' } },
    { category: { contains: search, mode: 'insensitive' } },
    { city: { contains: search, mode: 'insensitive' } },
    { state: { contains: search, mode: 'insensitive' } },
  ] }),
  ...(category && { category: { contains: category, mode: 'insensitive' } }),
  ...(city && { city: { contains: city, mode: 'insensitive' } }),
  ...(state && { state: { contains: state, mode: 'insensitive' } }),
});

const list = async (where, { take, skip }, select) => {
  const [items, total] = await prisma.$transaction([
    prisma.importedVendor.findMany({ where, select, orderBy: [{ companyName: 'asc' }, { id: 'asc' }], take, skip }),
    prisma.importedVendor.count({ where }),
  ]);
  return { items, total, take, skip };
};

export const importMany = (records) => prisma.$transaction(async (tx) => {
  let created = 0;
  let updated = 0;
  for (const record of records) {
    const existing = await tx.importedVendor.findUnique({
      where: { sourceFingerprint: record.sourceFingerprint },
      select: { id: true },
    });
    if (existing) {
      const { isPublished, ...updateData } = record;
      await tx.importedVendor.update({
        where: { id: existing.id },
        // A routine unpublished re-import must not hide a record that an admin
        // already published. Explicit visibility changes use the PATCH route.
        data: { ...updateData, ...(isPublished && { isPublished: true }) },
      });
      updated += 1;
    } else {
      await tx.importedVendor.create({ data: record });
      created += 1;
    }
  }
  return { created, updated };
});

export const listAdmin = (query) => list({
  ...filtersWhere(query),
  ...(query.isPublished !== undefined && { isPublished: query.isPublished }),
  ...(query.hasIssues === true && { validationIssues: { isEmpty: false } }),
  ...(query.hasIssues === false && { validationIssues: { isEmpty: true } }),
}, query);

export const findAdminById = (id) => prisma.importedVendor.findUnique({ where: { id } });
export const setPublished = (id, isPublished) => prisma.importedVendor.update({ where: { id }, data: { isPublished } });

export const listPublic = (query, select) => list({ isPublished: true, ...filtersWhere(query) }, query, select);
export const findPublicById = (id, select) => prisma.importedVendor.findFirst({ where: { id, isPublished: true }, select });
