/**
 * 自律小宣言 雲端儲存。貼到 Google 試算表的「擴充功能 → Apps Script」。
 * Stores one encrypted record per class. The class code never reaches this script,
 * so neither the sheet nor its owner can read names or cards.
 */
const MAX_CLASSES = 300;    // stops strangers filling the sheet
const CHUNK = 45000;        // a cell holds at most 50,000 characters
const CHUNKS = 10;

function doGet() {
  return reply_({ ok: true, app: 'self-discipline' });
}

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (!/^[0-9a-f]{64}$/.test(q.id)) return reply_({ error: 'bad id' });
    if (q.op === 'get') return reply_(get_(q));
    if (q.op !== 'put' && q.op !== 'del') return reply_({ error: 'bad op' });
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return reply_({ error: 'busy' });
    try {
      const r = q.op === 'put' ? put_(q) : del_(q);
      SpreadsheetApp.flush();
      return reply_(r);
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return reply_({ error: 'failed' });
  }
}

/* columns: key, version (-1 = deleted), last change, encrypted text in pieces */
function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let s = book.getSheetByName('classes');
  if (!s) {
    s = book.insertSheet('classes');
    s.getRange(1, 1, 1, 4).setValues([['key', 'version', 'updated', 'data (encrypted)']]);
  }
  return s;
}

function find_(s, id) {
  const n = s.getLastRow() - 1;
  if (n < 1) return 0;
  const i = s.getRange(2, 1, n, 1).getValues().findIndex(r => r[0] === 'k' + id);
  return i < 0 ? 0 : i + 2;
}

function load_(s, row) {
  const r = s.getRange(row, 1, 1, 3 + CHUNKS).getValues()[0];
  return { v: Number(r[1]), data: r.slice(3).map(x => String(x).slice(1)).join('') };
}

function get_(q) {
  const s = sheet_(), row = find_(s, q.id);
  if (!row) return { none: true };
  const now = load_(s, row);
  if (now.v < 0) return { gone: true };
  return now.v === q.v ? { same: true, v: now.v } : { v: now.v, data: now.data };
}

/* saves only if the sender had the newest version, so two devices can't overwrite each other */
function put_(q) {
  if (typeof q.data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(q.data) || q.data.length > CHUNK * CHUNKS) return { error: 'bad data' };
  const s = sheet_();
  let row = find_(s, q.id), v = 0;
  if (row) {
    v = Number(s.getRange(row, 2).getValue());
    if (v < 0) return { gone: true };
  } else {
    if (s.getLastRow() > MAX_CLASSES) return { error: 'full' };
    row = s.getLastRow() + 1;
  }
  if (v !== q.v) return { conflict: true };
  const cells = [];
  for (let i = 0; i < CHUNKS; i++) {
    const part = q.data.slice(i * CHUNK, (i + 1) * CHUNK);
    cells.push(part ? 'd' + part : '');   // the letter keeps Sheets from reading it as a number
  }
  s.getRange(row, 1, 1, 3 + CHUNKS).setValues([['k' + q.id, v + 1, new Date()].concat(cells)]);
  return { v: v + 1 };
}

function del_(q) {
  const s = sheet_(), row = find_(s, q.id);
  if (row) s.getRange(row, 2, 1, 2 + CHUNKS).setValues([[-1, new Date()].concat(Array(CHUNKS).fill(''))]);
  return { gone: true };
}

function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
