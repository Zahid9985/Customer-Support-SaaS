const geminiEmbeddings = require('./gemini.embeddings');

async function generateEmbeddings(texts) {
  return geminiEmbeddings.embedTexts(texts);
}

async function generateQueryEmbedding(text) {
  return geminiEmbeddings.embedText(text);
}

module.exports = {
  generateEmbeddings,
  generateQueryEmbedding,
};
