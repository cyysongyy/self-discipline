/**
 * 自律小宣言 雲端儲存。貼到 Google 試算表的「擴充功能 → Apps Script」。
 * Stores one encrypted record per class, and each class's code so the school can open
 * every class or look up a lost code. Whoever can open this sheet can therefore open the
 * classes: keep it private.
 */
// Opens every class. Fill this in only in Apps Script, never in the public repository. Empty = off.
const MASTER = '';
const TRIES = 6;            // wrong guesses allowed per day, for everyone together
const MAX_CLASSES = 300;    // stops strangers filling the sheet
const CHUNK = 45000;        // a cell holds at most 50,000 characters
const CHUNKS = 10;

function doGet() {
  return reply_({ ok: true, app: 'self-discipline' });
}

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.op === 'all') return reply_(locked_(() => all_(q)));
    if (!/^[0-9a-f]{64}$/.test(q.id)) return reply_({ error: 'bad id' });
    if (q.op === 'get') return reply_(get_(q));
    const f = { put: put_, del: del_, code: code_ };
    if (!Object.prototype.hasOwnProperty.call(f, q.op)) return reply_({ error: 'bad op' });
    return reply_(locked_(() => f[q.op](q)));
  } catch (err) {
    return reply_({ error: 'failed' });
  }
}

/* one change at a time */
function locked_(f) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { error: 'busy' };
  try {
    const r = f();
    SpreadsheetApp.flush();
    return r;
  } finally {
    lock.releaseLock();
  }
}

/* columns: key, version (-1 = deleted), last change, encrypted text in pieces, class code */
const CODE_COL = 4 + CHUNKS;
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
  const r = now.v === q.v ? { same: true, v: now.v } : { v: now.v, data: now.data };
  if (!s.getRange(row, CODE_COL).getValue()) r.nocode = true;   // saved before codes were kept
  return r;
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
  keep_(s, row, q.code);
  return { v: v + 1 };
}

function keep_(s, row, code) {
  if (typeof code !== 'string' || !/^[A-Z2-9]{12}$/.test(code)) return;
  s.getRange(1, CODE_COL).setValues([['class code']]);
  s.getRange(row, CODE_COL).setValues([[code.match(/.{4}/g).join('-')]]);
}

function code_(q) {
  const s = sheet_(), row = find_(s, q.id);
  if (row && Number(s.getRange(row, 2).getValue()) > 0) keep_(s, row, q.code);
  return { ok: true };
}

/* every class, for the right password only */
function all_(q) {
  if (!MASTER) return { no: true };
  const store = PropertiesService.getScriptProperties();
  const day = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
  const last = (store.getProperty('tries') || '').split(' ');
  const n = last[0] === day ? Number(last[1]) : 0;
  if (n >= TRIES) return { wait: true };
  if (String(q.pass) !== MASTER) {
    store.setProperty('tries', day + ' ' + (n + 1));
    return { no: true };
  }
  const s = sheet_(), rows = s.getLastRow() - 1, out = [];
  let missing = 0;
  if (rows > 0) s.getRange(2, 1, rows, CODE_COL).getValues().forEach(r => {
    if (Number(r[1]) < 1) return;
    const code = String(r[CODE_COL - 1]).replace(/-/g, '');
    if (!code) { missing++; return; }
    out.push({ id: String(r[0]).slice(1), v: Number(r[1]), code: code, data: r.slice(3, 3 + CHUNKS).map(x => String(x).slice(1)).join('') });
  });
  return { classes: out, missing: missing };
}

function del_(q) {
  const s = sheet_(), row = find_(s, q.id);
  if (row) s.getRange(row, 2, 1, 3 + CHUNKS).setValues([[-1, new Date()].concat(Array(CHUNKS + 1).fill(''))]);
  return { gone: true };
}

function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
