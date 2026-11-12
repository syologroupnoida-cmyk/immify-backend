import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const CSV_MIMETYPES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
]);

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const csvName = file.originalname.toLowerCase().endsWith('.csv');
    if (csvName && CSV_MIMETYPES.has(file.mimetype)) return callback(null, true);
    return callback(new ApiError(415, 'Only CSV files are supported.'));
  },
});

export const uploadVendorCsv = (req, res, next) => {
  csvUpload.single('file')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') return next(new ApiError(413, 'CSV file must not exceed 5 MB.'));
      return next(ApiError.badRequest(error.message));
    }
    return next(error);
  });
};
