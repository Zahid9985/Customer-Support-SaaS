/**
 * Approximates token count (~4 characters per token for English prose)
 * and splits text into ~500-800 token chunks with 50-100 token overlap.
 */
const CHARS_PER_TOKEN = 4;
const DEFAULT_TARGET_TOKENS = 650;
const DEFAULT_OVERLAP_TOKENS = 80;

function estimateTokens(text) {
  return Math.ceil((text || '').length / CHARS_PER_TOKEN);
}

function findSplitBoundary(text, start, idealEnd) {
  if (idealEnd >= text.length) {
    return text.length;
  }

  const searchFloor = Math.max(start + Math.floor((idealEnd - start) * 0.65), start + 1);
  const windowSlice = text.slice(searchFloor, idealEnd);

  // Prefer paragraph break, then sentence end, then whitespace
  const paraIdx = windowSlice.lastIndexOf('\n\n');
  if (paraIdx !== -1) return searchFloor + paraIdx + 2;

  const sentenceMatch = windowSlice.match(/.*[.!?]\s+/s);
  if (sentenceMatch) return searchFloor + sentenceMatch[0].length;

  const spaceIdx = windowSlice.lastIndexOf(' ');
  if (spaceIdx !== -1) return searchFloor + spaceIdx + 1;

  return idealEnd;
}

function chunkText(
  text,
  {
    targetTokens = DEFAULT_TARGET_TOKENS,
    overlapTokens = DEFAULT_OVERLAP_TOKENS,
    baseMetadata = {},
  } = {}
) {
  const cleaned = (text || '').trim();
  if (!cleaned) {
    return [];
  }

  const maxChars = targetTokens * CHARS_PER_TOKEN;
  const overlapChars = overlapTokens * CHARS_PER_TOKEN;
  const chunks = [];

  let start = 0;
  let chunkIndex = 0;

  while (start < cleaned.length) {
    const idealEnd = Math.min(start + maxChars, cleaned.length);
    const end = findSplitBoundary(cleaned, start, idealEnd);
    const slice = cleaned.slice(start, end).trim();

    if (slice) {
      chunks.push({
        chunkIndex,
        chunkText: slice,
        metadata: {
          ...baseMetadata,
          chunk_index: chunkIndex,
          char_start: start,
          char_end: end,
          estimated_tokens: estimateTokens(slice),
        },
      });
      chunkIndex += 1;
    }

    if (end >= cleaned.length) {
      break;
    }

    const nextStart = Math.max(end - overlapChars, start + 1);
    start = nextStart;
  }

  return chunks;
}

module.exports = {
  chunkText,
  estimateTokens,
};
