import { ApiError } from '../../utils/ApiError.js';
import * as repository from '../../repositories/contactEnquiry.repository.js';

export const submit = (payload) => repository.create(payload);

export const list = (query) => repository.list(query);

export const get = async (id) => {
  const enquiry = await repository.findById(id);
  if (!enquiry) throw ApiError.notFound('Contact enquiry not found.');
  return enquiry;
};

export const update = async ({ id, adminId, status, adminNote }) => {
  await get(id);
  return repository.update(id, {
    status,
    adminNote: adminNote ?? null,
    handledByAdminId: adminId,
    resolvedAt: status === 'RESOLVED' ? new Date() : null,
  });
};
