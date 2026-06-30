import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const timestamp = Date.now();
    const safe = file.originalname.replace(/\s+/g, '_');
    cb(null, `${timestamp}_${safe}`);
  },
});

// Accept CSV and Excel (XLSX) uploads.
// We check by extension as a fallback because browsers report inconsistent
// MIME types for .xlsx files (sometimes 'application/octet-stream').
const ALLOWED_EXTENSIONS = new Set(['.csv', '.xlsx']);
const ALLOWED_MIMETYPES = new Set([
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream', // some browsers use this for xlsx
]);

function datasetFilter(_req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_EXTENSIONS.has(ext) || ALLOWED_MIMETYPES.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only .csv and .xlsx files are allowed'));
  }
}

export const uploadMiddleware = multer({
  storage,
  fileFilter: datasetFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
});
