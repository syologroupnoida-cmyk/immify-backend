import prisma from '../config/db.js';

const enquirySelect = {
  id: true,
  name: true,
  phone: true,
  email: true,
  message: true,
  status: true,
  adminNote: true,
  handledByAdminId: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
};

export const create = (data) => prisma.contactEnquiry.create({ data, select: enquirySelect });

export const findById = (id) => prisma.contactEnquiry.findUnique({
  where: { id },
  select: enquirySelect,
});

export const list = async ({ status, search, take, skip }) => {
  const where = {
    ...(status && { status }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ],
    }),
  };
  const [items, total] = await Promise.all([
    prisma.contactEnquiry.findMany({ where, select: enquirySelect, orderBy: { createdAt: 'desc' }, take, skip }),
    prisma.contactEnquiry.count({ where }),
  ]);
  return { items, total };
};

export const update = (id, data) => prisma.contactEnquiry.update({
  where: { id },
  data,
  select: enquirySelect,
});
