const prisma = require('../../config/prisma');
const { extractTextFromFile } = require('./extractor');
const { chunkText } = require('./chunker');
const { generateEmbeddings } = require('../embeddings');

/**
 * Runs the full RAG ingestion pipeline for a KnowledgeDocument:
 * Extract -> Chunk (~650 tokens, ~80 overlap) -> Embed -> Store in document_chunks -> Mark INDEXED.
 */
async function ingestDocument(documentId) {
  const doc = await prisma.knowledgeDocument.findUnique({
    where: { id: documentId },
  });

  if (!doc) {
    throw new Error(`KnowledgeDocument ${documentId} not found`);
  }

  await prisma.knowledgeDocument.update({
    where: { id: doc.id },
    data: { status: 'PROCESSING', errorMessage: null },
  });

  try {
    const extracted = await extractTextFromFile({
      filePath: doc.storagePath,
      mimeType: doc.mimeType,
      fileName: doc.fileName,
    });

    if (!extracted.text) {
      throw new Error('No extractable text found in document.');
    }

    const chunks = chunkText(extracted.text, {
      baseMetadata: {
        ...extracted.metadata,
        document_title: doc.title,
        file_name: doc.fileName,
        version: doc.version,
      },
    });

    if (chunks.length === 0) {
      throw new Error('Document produced zero text chunks.');
    }

    const embeddingResult = await generateEmbeddings(chunks.map((c) => c.chunkText));

    await prisma.$transaction(async (tx) => {
      await tx.documentChunk.deleteMany({
        where: {
          documentId: doc.id,
          organizationId: doc.organizationId,
        },
      });

      await tx.documentChunk.createMany({
        data: chunks.map((chunk, idx) => ({
          organizationId: doc.organizationId,
          documentId: doc.id,
          chunkIndex: chunk.chunkIndex,
          chunkText: chunk.chunkText,
          embedding: embeddingResult.vectors[idx],
          metadata: {
            ...chunk.metadata,
            embedding_model: embeddingResult.model,
            embedding_dimensions: embeddingResult.dimensions,
          },
        })),
      });

      await tx.knowledgeDocument.update({
        where: { id: doc.id },
        data: {
          status: 'INDEXED',
          errorMessage: null,
        },
      });
    });

    return {
      documentId: doc.id,
      status: 'INDEXED',
      chunkCount: chunks.length,
      embeddingModel: embeddingResult.model,
      embeddingDimensions: embeddingResult.dimensions,
    };
  } catch (err) {
    await prisma.knowledgeDocument.update({
      where: { id: doc.id },
      data: {
        status: 'FAILED',
        errorMessage: err.message || 'Ingestion failed.',
      },
    });
    throw err;
  }
}

module.exports = {
  ingestDocument,
};
