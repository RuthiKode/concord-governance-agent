const { createHash } = require('crypto');

// Lazy require to avoid load-order issues with mongoose
function getAuditEntry() {
  return require('../db/models').AuditEntry;
}

let inMemoryLog = []; // fallback when DB is not connected
let dbEnabled = false;

function enableDb() { dbEnabled = true; }

function computeHash(entry, prevHash) {
  const payload = JSON.stringify({ ...entry, prev_hash: prevHash });
  return createHash('sha256').update(payload).digest('hex');
}

async function writeAuditEntry(entryData) {
  if (dbEnabled) {
    try {
      const AuditEntry = getAuditEntry();
      const last = await AuditEntry.findOne().sort({ ts: -1 });
      const prevHash = last?.hash ?? '0'.repeat(64);
      const hash = computeHash(entryData, prevHash);
      await AuditEntry.create({ ...entryData, prev_hash: prevHash, hash });
      return;
    } catch (err) {
      console.warn('[audit] DB write failed, falling back to memory:', err.message);
    }
  }

  // In-memory fallback — simple JSONL-style array
  const prevHash = inMemoryLog.length > 0
    ? inMemoryLog[inMemoryLog.length - 1].hash
    : '0'.repeat(64);
  const hash = computeHash(entryData, prevHash);
  inMemoryLog.push({ ...entryData, prev_hash: prevHash, hash });
}

async function getAuditHistory(limit = 100) {
  if (dbEnabled) {
    try {
      const AuditEntry = getAuditEntry();
      return await AuditEntry.find().sort({ ts: -1 }).limit(limit).lean();
    } catch (err) {
      console.warn('[audit] DB read failed:', err.message);
    }
  }
  return [...inMemoryLog].reverse().slice(0, limit);
}

async function verifyChain() {
  const entries = dbEnabled
    ? await getAuditEntry().find().sort({ ts: 1 }).lean()
    : [...inMemoryLog];

  if (entries.length === 0) return { valid: true, count: 0 };

  let prevHash = '0'.repeat(64);
  for (const entry of entries) {
    if (entry.prev_hash !== prevHash) {
      return { valid: false, broken_at: entry._id?.toString() || entry.ts, count: entries.length };
    }
    const { hash, prev_hash, _id, __v, createdAt, updatedAt, ...data } = entry;
    const recomputed = computeHash(data, prevHash);
    if (recomputed !== entry.hash) {
      return { valid: false, broken_at: entry._id?.toString() || entry.ts, count: entries.length };
    }
    prevHash = entry.hash;
  }
  return { valid: true, count: entries.length };
}

module.exports = { writeAuditEntry, getAuditHistory, verifyChain, enableDb };
