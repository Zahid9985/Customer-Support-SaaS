const prisma = require('../../config/prisma');
const { generateQueryEmbedding } = require('../embeddings');

const DEFAULT_TOP_K = 5;
const DEFAULT_MIN_SIMILARITY = 0.35;

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Embeds the customer's query and retrieves the top-K most relevant chunks
 * strictly scoped to organizationId and INDEXED knowledge documents.
 */
async function retrieveRelevantChunks({
  organizationId,
  query,
  topK = DEFAULT_TOP_K,
  minSimilarity = DEFAULT_MIN_SIMILARITY,
}) {
  const trimmed = (query || '').trim();
  if (!trimmed) {
    return [];
  }

  // Check quickly if this tenant has any indexed documents before calling embedding API
  const indexedDocCount = await prisma.knowledgeDocument.count({
    where: { organizationId, status: 'INDEXED' },
  });

  if (indexedDocCount === 0) {
    return [];
  }

  const queryEmbedding = await generateQueryEmbedding(trimmed);

  // Tenant-scoped query: strictly filtered by organizationId and INDEXED parent document
  const chunks = await prisma.documentChunk.findMany({
    where: {
      organizationId,
      document: {
        organizationId,
        status: 'INDEXED',
      },
    },
    include: {
      document: {
        select: {
          id: true,
          title: true,
          fileName: true,
        },
      },
    },
  });

  const scored = chunks
    .map((chunk) => ({
      chunkId: chunk.id,
      documentId: chunk.documentId,
      title: chunk.document.title,
      fileName: chunk.document.fileName,
      chunkIndex: chunk.chunkIndex,
      chunkText: chunk.chunkText,
      page: chunk.metadata?.page || chunk.metadata?.pageCount || null,
      similarity: cosineSimilarity(queryEmbedding, chunk.embedding),
    }))
    .filter((item) => item.similarity >= minSimilarity)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);

  return scored;
}

function formatSourceCitations(retrievedChunks) {
  const seen = new Set();
  const sources = [];

  for (const chunk of retrievedChunks) {
    const pageValue = chunk.page !== null && chunk.page !== undefined ? String(chunk.page) : null;
    const key = `${chunk.documentId}:${pageValue || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);

    sources.push({
      document_id: chunk.documentId,
      title: chunk.title,
      page: pageValue,
    });
  }

  return sources;
}

module.exports = {
  retrieveRelevantChunks,
  formatSourceCitations,
  cosineSimilarity,
};
