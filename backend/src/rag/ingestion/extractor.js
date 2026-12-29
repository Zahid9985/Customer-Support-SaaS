const fs = require('fs/promises');
const path = require('path');
const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');
const { AppError } = require('../../middleware/errorHandler');

function normalizeText(text) {
  return (text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts plain text and basic metadata from PDF, DOCX, or TXT files.
 */
async function extractTextFromFile({ filePath, mimeType, fileName }) {
  const ext = path.extname(fileName || filePath).toLowerCase();
  const buffer = await fs.readFile(filePath);

  if (mimeType === 'application/pdf' || ext === '.pdf') {
    const parser = new PDFParse({ data: buffer });
    try {
      const parsed = await parser.getText();
      return {
        text: normalizeText(parsed.text),
        metadata: {
          fileType: 'pdf',
          pageCount: parsed.total || parsed.pages?.length || null,
        },
      };
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === '.docx'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return {
      text: normalizeText(result.value),
      metadata: {
        fileType: 'docx',
      },
    };
  }

  if (mimeType === 'text/plain' || ext === '.txt') {
    return {
      text: normalizeText(buffer.toString('utf8')),
      metadata: {
        fileType: 'txt',
      },
    };
  }

  throw new AppError(400, 'UNSUPPORTED_FILE_TYPE', 'Only PDF, DOCX, and TXT files are supported.');
}

module.exports = {
  extractTextFromFile,
  normalizeText,
};
