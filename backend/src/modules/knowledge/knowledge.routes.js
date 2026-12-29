const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { AppError } = require('../../middleware/errorHandler');
const knowledgeService = require('./knowledge.service');

const router = express.Router();

router.use(requireAuth);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

const uploadsRoot = path.resolve(__dirname, '../../../uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const orgDir = path.join(uploadsRoot, req.auth.organizationId);
    fs.mkdirSync(orgDir, { recursive: true });
    cb(null, orgDir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError(400, 'UNSUPPORTED_FILE_TYPE', 'Only PDF, DOCX, and TXT files are allowed.'));
    }
    return cb(null, true);
  },
});

const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

router.post(
  '/documents',
  requireRole('ORG_ADMIN'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const result = await knowledgeService.createAndIngestDocument({
        organizationId: req.auth.organizationId,
        userId: req.auth.userId,
        file: req.file,
        title: req.body?.title,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

router.get('/documents', async (req, res, next) => {
  try {
    const result = await knowledgeService.listDocuments({
      organizationId: req.auth.organizationId,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete(
  '/documents/:id',
  requireRole('ORG_ADMIN'),
  validate(uuidParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const result = await knowledgeService.deleteDocument({
        organizationId: req.auth.organizationId,
        userId: req.auth.userId,
        documentId: req.params.id,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
