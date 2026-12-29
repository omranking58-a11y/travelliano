/* ترافليانو - إشعارات الجوال
   يعمل كل دقيقة: يأخذ الإشعارات الجديدة وتنبيهات الطلبات من قاعدة البيانات ويرسلها للجوالات عبر Firebase Cloud Messaging.
   يعمل بصلاحية صاحب الحساب، ولا يحتاج أي مفاتيح سرية. */
const PROJECT = 'traveliano';
const SITE = 'https://omranking58-a11y.github.io/travelliano/';
const FS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
const FCM = 'https://fcm.googleapis.com/v1/projects/' + PROJECT + '/messages:send';

function H_() { return { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROJECT }; }
function val_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val_);
  if ('mapValue' in v) { const o = {}, f = v.mapValue.fields || {}; for (const k in f) o[k] = val_(f[k]); return o; }
  if ('timestampValue' in v) return v.timestampValue;
  return null;
}
function doc_(d) { const o = {}, f = d.fields || {}; for (const k in f) o[k] = val_(f[k]); o._name = d.name; o._id = d.name.split('/').pop(); return o; }
function call_(url, opt) {
  const r = UrlFetchApp.fetch(url, Object.assign({ headers: H_(), muteHttpExceptions: true, contentType: 'application/json' }, opt || {}));
  const c = r.getResponseCode(), t = r.getContentText();
  if (c >= 300) throw new Error(c + ' ' + t.slice(0, 400));
  return t ? JSON.parse(t) : {};
}
function listAll_(c) {
  const out = []; let tok = '';
  do { const r = call_(FS + '/' + c + '?pageSize=300' + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')); (r.documents || []).forEach(d => out.push(doc_(d))); tok = r.nextPageToken || ''; } while (tok);
  return out;
}
function query_(c, field, value) {
  const q = { structuredQuery: { from: [{ collectionId: c }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { booleanValue: value } } }, limit: 25 } };
  return call_(FS + ':runQuery', { method: 'post', payload: JSON.stringify(q) }).filter(x => x.document).map(x => doc_(x.document));
}
function patch_(name, f) {
  const fields = {}, mask = [];
  for (const k in f) { mask.push('updateMask.fieldPaths=' + k); const v = f[k];
    fields[k] = typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(Math.round(v)) } : v === null ? { nullValue: null } : { stringValue: String(v) }; }
  call_('https://firestore.googleapis.com/v1/' + name + '?' + mask.join('&'), { method: 'patch', payload: JSON.stringify({ fields: fields }) });
}
function del_(c, id) { try { call_(FS + '/' + c + '/' + id, { method: 'delete' }); } catch (e) { } }
/* يرسل لكل جهاز، ويحذف الأجهزة اللي ما عادت موجودة */
function send_(subs, title, body, tag, urgent) {
  let sent = 0;
  for (let i = 0; i < subs.length; i += 50) {
    const part = subs.slice(i, i + 50);
    const reqs = part.map(s => ({ url: FCM, method: 'post', contentType: 'application/json', headers: H_(), muteHttpExceptions: true,
      payload: JSON.stringify({ message: { token: s.token,
        notification: { title: title, body: String(body || '').slice(0, 240) },
        data: { id: String(tag), link: SITE },
        webpush: { fcm_options: { link: SITE }, headers: { Urgency: urgent ? 'high' : 'normal' },
          notification: { icon: SITE + 'icon-192.png', badge: SITE + 'icon-192.png', tag: String(tag), requireInteraction: !!urgent, dir: 'rtl', lang: 'ar' } } } }) }));
    UrlFetchApp.fetchAll(reqs).forEach((r, j) => {
      const c = r.getResponseCode(), t = r.getContentText();
      if (c < 300) sent++;
      else if (c === 404 || /UNREGISTERED|registration-token-not-registered|INVALID_ARGUMENT/.test(t)) del_('push', part[j]._id);
      else console.warn('FCM ' + c + ' ' + t.slice(0, 200));
    });
  }
  return sent;
}
function tick() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(2000)) return;
  try {
    const now = Date.now();
    const tests = listAll_('pushq');
    // المنتهية تُوقف فوراً، والمجدولة تنتظر وقتها بدون قراءة الأجهزة والموظفين كل دقيقة
    const notices = query_('notices', 'pushQ', true).filter(n => {
      if (n.ended || (n.to && n.to < now)) { patch_(n._name, { pushQ: false }); return false; }
      return !(n.from && n.from > now);
    });
    if (!notices.length && !tests.length) return;
    const subs = listAll_('push'), staff = {};
    listAll_('staff').forEach(s => staff[s._id] = s);
    const live = subs.filter(s => staff[s.staff] && staff[s.staff].active !== false);
    notices.forEach(n => {
      const tg = n.target;
      const to = live.filter(s => { const br = (staff[s.staff] && staff[s.staff].br) || s.br; return !tg || tg === 'all' || (Array.isArray(tg) && tg.indexOf(br) >= 0); });
      const pre = n.level === 'urgent' ? '🚨 ' : n.level === 'important' ? '📣 ' : '';
      const sent = send_(to, pre + n.title, n.body, n._id, n.level === 'urgent');
      patch_(n._name, { pushQ: false, pushN: sent, pushAt: Date.now() });
    });
    // طلبات الإرسال: to = 'admins' (المدير العام)، أو رقم موظف، أو بدون (تجربة على جوال صاحب الطلب)
    const admins = live.filter(s => staff[s.staff] && staff[s.staff].access === 'admin');
    tests.forEach(t => {
      const to = t.to === 'admins' ? admins : t.to ? live.filter(s => s.staff === t.to) : live.filter(s => s.staff === t.staff);
      send_(to, String(t.title || '').slice(0, 120), String(t.body || '').slice(0, 400), (t.to ? 'msg-' : 'test-') + t._id, t.to === 'admins');
      del_('pushq', t._id);
    });
  } finally { lock.releaseLock(); }
}
/* تشغيل لمرة واحدة: يفحص الاتصال ويضبط التشغيل كل دقيقة */
function setup() {
  call_(FS + '/settings/main');
  const v = call_(FCM, { method: 'post', payload: JSON.stringify({ validate_only: true, message: { topic: 'check', notification: { title: 'check', body: 'check' } } }) });
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
  tick();
  console.log('جاهز ✓ ' + JSON.stringify(v));
}
