const natural = require('natural');

let dbEnabled = false;
function enableDb() { dbEnabled = true; }

function getAuditEntry() {
  return require('../db/models').AuditEntry;
}

// In-memory mirror of audit log for RAG when DB unavailable
const inMemoryAudit = [];
function addToMemoryAudit(entry) {
  inMemoryAudit.push(entry);
}

function buildDocument(entry) {
  const paramsStr = Object.values(entry.params || {}).join(' ');
  return `${entry.tool || ''} ${paramsStr} ${entry.conflict?.conflict_type || ''} ${entry.decision || ''}`;
}

async function findSimilarDecisions(newEntry, limit = 3) {
  let history = [];

  if (dbEnabled) {
    try {
      const AuditEntry = getAuditEntry();
      history = await AuditEntry.find().sort({ ts: -1 }).limit(100).lean();
    } catch (err) {
      console.warn('[rag] DB read failed, using memory:', err.message);
      history = [...inMemoryAudit];
    }
  } else {
    history = [...inMemoryAudit];
  }

  if (history.length === 0) return [];

  const TfIdf = natural.TfIdf;
  const tfidf = new TfIdf();
  history.forEach(e => tfidf.addDocument(buildDocument(e)));

  const queryDoc = buildDocument({ tool: newEntry.tool, params: newEntry.params, conflict: newEntry.conflict });
  const scores = [];
  tfidf.tfidfs(queryDoc, (i, measure) => scores.push({ index: i, score: measure }));

  return scores
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .filter(s => s.score > 0)
    .map(s => history[s.index]);
}

module.exports = { findSimilarDecisions, addToMemoryAudit, enableDb };
