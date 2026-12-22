const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadDirectory = path.resolve(__dirname, '../../uploads/menu');
fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
]);

const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, uploadDirectory);
  },
  filename(req, file, cb) {
    const extension = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${crypto.randomUUID()}${extension}`);
  },
});

const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname || '').toLowerCase();
  if (!allowedTypes.has(extension) || allowedTypes.get(extension) !== file.mimetype) {
    return cb(new Error('Upload a valid JPG, PNG, WEBP, or GIF image.'));
  }
  return cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10 },
});

async function validateImageContent(req, res, next) {
  if (!req.file) return next();

  let handle;
  try {
    handle = await fs.promises.open(req.file.path, 'r');
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    const bytes = header.subarray(0, bytesRead);

    const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng = bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isGif = bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6));
    const isWebp = bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';

    const matchesDeclaredType =
      (req.file.mimetype === 'image/jpeg' && isJpeg) ||
      (req.file.mimetype === 'image/png' && isPng) ||
      (req.file.mimetype === 'image/gif' && isGif) ||
      (req.file.mimetype === 'image/webp' && isWebp);

    if (!matchesDeclaredType) {
      await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ error: 'The uploaded file content does not match a supported image type.' });
    }

    return next();
  } catch (error) {
    await fs.promises.unlink(req.file.path).catch(() => {});
    return next(error);
  } finally {
    if (handle) await handle.close().catch(() => {});
  }
}

module.exports = upload;
module.exports.validateImageContent = validateImageContent;
