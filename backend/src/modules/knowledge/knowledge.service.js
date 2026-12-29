const fs = require('fs/promises');
const prisma = require('../../config/prisma');
const { AppError } = require('../../middleware/errorHandler');
const { ingestDocument } = require('../../rag/ingestion/ingestDocument');

async function createAndIngestDocument({ organizationId, userId, file, title }) {
  if (!file) {
    throw new AppError(400, 'FILE_REQUIRED', 'Please upload a PDF, DOCX, or TXT file.');
  }

  const doc = await prisma.knowledgeDocument.create({
    data: {
      organizationId,
      title: (title || file.originalname).trim(),
      fileName: file.originalname,
      storagePath: file.path,
      mimeType: file.mimetype,
      fileSize: file.size,
      status: 'PENDING',
    },
  });

  await prisma.auditLog.create({
    data: {
      organizationId,
      actorId: userId,
      actorType: 'USER',
      action: 'KNOWLEDGE_DOCUMENT_UPLOADED',
      resourceType: 'KNOWLEDGE_DOCUMENT',
      resourceId: doc.id,
      metadata: {
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
      },
    },
  });

  const ingestion = await ingestDocument(doc.id);

  const updatedDoc = await prisma.knowledgeDocument.findUnique({
    where: { id: doc.id },
    include: {
      _count: {
        select: { chunks: true },
      },
    },
  });

  return {
    document: updatedDoc,
    ingestion,
  };
}

async function listDocuments({ organizationId }) {
  const items = await prisma.knowledgeDocument.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: { chunks: true },
      },
    },
  });

  return { items };
}

async function deleteDocument({ organizationId, userId, documentId }) {
  const existing = await prisma.knowledgeDocument.findFirst({
    where: {
      id: documentId,
      organizationId,
    },
  });

  if (!existing) {
    throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Knowledge document not found.');
  }

  await prisma.knowledgeDocument.delete({
    where: { id: existing.id },
  });

  if (existing.storagePath) {
    await fs.unlink(existing.storagePath).catch(() => {});
  }

  await prisma.auditLog.create({
    data: {
      organizationId,
      actorId: userId,
      actorType: 'USER',
      action: 'KNOWLEDGE_DOCUMENT_DELETED',
      resourceType: 'KNOWLEDGE_DOCUMENT',
      resourceId: existing.id,
      metadata: { fileName: existing.fileName },
    },
  });

  return { deleted: true, id: existing.id };
}

module.exports = {
  createAndIngestDocument,
  listDocuments,
  deleteDocument,
};
