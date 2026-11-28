/* LINE WMS — LIFF Frontend (Vanilla JS)
 * หน้าจอทั้งหมดของพนักงาน: รับเข้า ขายหน้าร้าน (บิลเงินสด) ขายออกแพลตฟอร์ม (ใบรายการสินค้า) รับคืน ส่งคืน ตัดเสีย เช็กสต๊อก ตรวจนับ ประวัติ Dashboard ตั้งค่า และการเงิน (ADMIN)
 * หลักความปลอดภัย: หน้าจอส่งเฉพาะ LINE ID Token ไปให้ Server ตรวจ ไม่ส่ง/ไม่เชื่อ User ID เอง
 */
(function () {
  'use strict';

  var C = window.APP_CONFIG || {};
  var State = { user: null, perms: {}, settings: {}, channels: [], app: {} };

  var TX_LABEL = { IN: _t('รับเข้า'), OUT: _t('ขายออก'), RETURN: _t('รับคืน'), SUPPLIER_RETURN: _t('ส่งคืนซัพพลายเออร์'), WRITE_OFF: _t('ตัดเสีย'), ADJUST: _t('ปรับยอด'), TRANSFER: _t('ย้ายสถานะ'), CANCEL: _t('ยกเลิกออเดอร์') };
  var STATUS_LABEL = { AVAILABLE: _t('พร้อมขาย'), INSPECTION: _t('รอตรวจสอบ') };
  var ORDER_STATUS_LABEL = { COMPLETED: _t('ตัดสต๊อกแล้ว'), RETURNED_PARTIAL: _t('คืนบางส่วน'), RETURNED_FULL: _t('คืนครบแล้ว'), CANCELLED: _t('ยกเลิกแล้ว') };
  var COND = [['GOOD', _t('สภาพดี'), _t('เข้ายอดพร้อมขาย')], ['CHECK', _t('ชำรุด รอตรวจ'), _t('เข้ายอดรอตรวจสอบ')], ['DAMAGED', _t('เสียหาย'), _t('ตัดเสียทันที')]];
  var ROLE_LABEL = { ADMIN: _t('ผู้ดูแลระบบ'), STAFF: _t('พนักงาน'), VIEWER: _t('ดูอย่างเดียว') };

  /* ================================================================ */
  /* Icons (inline SVG)                                                */
  /* ================================================================ */
  var P = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9M12 3c-2.5 2.7-3.8 5.7-3.8 9s1.3 6.3 3.8 9"/>',
    inbox: '<path d="M12 3v10m0 0l-4-4m4 4l4-4"/><path d="M4 13v5a2 2 0 002 2h12a2 2 0 002-2v-5"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.2a2 2 0 002 1.6h8.2a2 2 0 002-1.6L21 8H6"/>',
    undo: '<path d="M3 7v6h6"/><path d="M3 13a9 9 0 103-7.7L3 8"/>',
    truck: '<path d="M1 6h13v10H1z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="5.5" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2m1 0l-1 14H8L7 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11h6M9 15h4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    xc: '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    scan: '<path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2"/><path d="M7 8v8M10 8v8M13 8v8M17 8v8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>',
    refresh: '<path d="M21 12a9 9 0 11-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.4-1-1.6-1.6-3-1.6-1.7 0-3 .9-3 2.1s1.3 1.8 3 2.1 3 .9 3 2.1-1.3 2.1-3 2.1c-1.4 0-2.6-.6-3-1.6M12 6v2m0 8v2"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0"/><path d="M5 12v8h14v-8M10 20v-5h4v5"/>',
    doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>'
  };
  function icon(name) {
    var s = document.createElement('span');
    s.style.display = 'contents';
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
    return s.firstChild;
  }

  /* ================================================================ */
  /* DOM helpers (ข้อความจากผู้ใช้/ระบบใส่เป็น textNode เสมอ กัน XSS)    */
  /* ================================================================ */
  function el(tag, props) {
    var e = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v == null || v === false) return;
        if (k === 'class') e.className = v;
        else if (k === 'style') e.style.cssText = v;
        else if (k.indexOf('on') === 0 && typeof v === 'function') e.addEventListener(k.substring(2), v);
        else if (k === 'dataset') Object.keys(v).forEach(function (d) { e.dataset[d] = v[d]; });
        else if (k === 'for') e.htmlFor = v;
        else if (/^(aria-|data-|role$|inputmode$|enterkeyhint$|autocapitalize$|autocomplete$|list$)/.test(k)) e.setAttribute(k, v === true ? '' : v);
        else e[k] = v;
      });
    }
    for (var i = 2; i < arguments.length; i++) append(e, arguments[i]);
    return e;
  }
  function append(parent, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(parent, x); }); return; }
    parent.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  function clear(node) {
    // ถ้าช่องกรอกในส่วนที่จะลบกำลังโฟกัสอยู่ ให้ blur ก่อน (กัน event change ทำงานระหว่างลบ)
    var a = document.activeElement;
    if (a && a !== document.body && node.contains(a) && a.blur) a.blur();
    while (node.firstChild) node.removeChild(node.firstChild);
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function fmt(n) { return Number(n || 0).toLocaleString('th-TH'); }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); crypto.getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  function todayStr(offsetDays) {
    var d = new Date(Date.now() - (offsetDays || 0) * 86400000);
    var tz = State.settings.TIMEZONE || 'Asia/Bangkok';
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    } catch (e) { return d.toISOString().substring(0, 10); }
  }
  function list(v) { return String(v || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); }

  /* ================================================================ */
  /* Feedback: เสียง / สั่น / toast / sheet / busy                      */
  /* ================================================================ */
  var audioCtx = null;
  function beep(ok) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = ok ? 1250 : 300;
      g.gain.setValueAtTime(0.18, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (ok ? 0.12 : 0.35));
      o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + (ok ? 0.12 : 0.35));
    } catch (e) { /* ไม่มีเสียงก็ทำงานต่อได้ */ }
    try { if (navigator.vibrate) navigator.vibrate(ok ? 60 : [80, 60, 80]); } catch (e) { /* ignore */ }
  }
  var toastTimer = null;
  function toast(msg, type) {
    var old = $('.toast'); if (old) old.remove();
    var t = el('div', { class: 'toast ' + (type || ''), role: 'status' }, msg);
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.remove(); }, type === 'error' ? 4500 : 2500);
  }
  function overlayRoot() { return $('#overlay-root'); }

  /** แผ่นเลื่อนขึ้นจากด้านล่าง; build(close) คืน element เนื้อหา */
  function sheet(build, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var done = false;
      var back = el('div', { class: 'backdrop' });
      function close(v) {
        if (done) return; done = true;
        back.remove(); resolve(v);
      }
      var body = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' });
      append(body, build(close));
      back.appendChild(body);
      if (!opts.locked) back.addEventListener('click', function (e) { if (e.target === back) close(undefined); });
      overlayRoot().appendChild(back);
      var f = body.querySelector('[autofocus]'); if (f) setTimeout(function () { f.focus(); if (f.select) f.select(); }, 60);
    });
  }
  function alertSheet(title, message, kind) {
    return sheet(function (close) {
      return [
        el('div', { class: 'row' }, kind === 'error' ? el('span', { style: 'color:var(--danger)' }, icon('alert')) : null, el('h2', { class: 'grow' }, title)),
        el('div', { class: 'msg' }, message),
        el('div', { class: 'actions' }, el('button', { class: 'btn btn-primary btn-block', onclick: function () { close(true); } }, _t('ตกลง')))
      ];
    });
  }
  function confirmSheet(cfg) {
    return sheet(function (close) {
      var lines = cfg.lines || [];
      var total = lines.reduce(function (s, l) { return s + (Number(l.qty) || 0); }, 0);
      return [
        el('h2', null, cfg.title),
        cfg.banner ? el('div', { class: 'banner ' + (cfg.bannerKind || 'info') }, icon('alert'), el('div', null, cfg.banner)) : null,
        cfg.rows ? el('dl', { class: 'kv' }, cfg.rows.map(function (r) { return [el('dt', null, r[0]), el('dd', null, I18N.d(r[1]))]; })) : null,
        lines.length ? el('div', { class: 'card', style: 'box-shadow:none;background:var(--bg)' },
          lines.map(function (l) {
            return el('div', { class: 'row', style: 'padding:6px 0;border-bottom:1px solid var(--line)' },
              el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, l.name), el('div', { class: 'small muted mono' }, l.sku + (l.extra ? ' · ' + l.extra : ''))),
              el('div', { style: 'font-weight:700;font-size:18px' }, (l.sign || '') + fmt(l.qty) + ' ' + (_u(l.unit) || '')));
          }),
          el('div', { class: 'summary-total', style: 'padding-top:8px' }, el('span', null, _t('รวม ') + lines.length + _t(' รายการ')), el('span', null, fmt(total) + _t(' หน่วย')))) : null,
        el('div', { class: 'actions' },
          el('button', { class: 'btn btn-lg btn-block ' + (cfg.danger ? 'btn-danger' : 'btn-primary'), onclick: function (e) { e.currentTarget.disabled = true; close(true); } }, icon('check'), cfg.confirmText || _t('ยืนยันบันทึก')),
          el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(false); } }, _t('กลับไปแก้ไข')))
      ];
    });
  }
  var busyEl = null;
  function busy(msg) {
    if (!busyEl) { busyEl = el('div', { class: 'busy' }, el('div', { class: 'spinner' }), el('div', { class: 'busy-msg' })); document.body.appendChild(busyEl); }
    busyEl.querySelector('.busy-msg').textContent = msg || _t('กำลังโหลด…');
  }
  function unbusy() { if (busyEl) { busyEl.remove(); busyEl = null; } }

  /* ================================================================ */
  /* Auth (LIFF)                                                        */
  /* ================================================================ */
  var Auth = {
    init: function () {
      if (!window.liff) return Promise.reject(appErr('LIFF_MISSING', _t('โหลด LINE LIFF SDK ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วเปิดใหม่')));
      return liff.init({ liffId: C.LIFF_ID }).then(function () {
        if (!liff.isLoggedIn()) {
          liff.login({ redirectUri: location.href });
          return new Promise(function () { /* กำลังไปหน้า Login */ });
        }
      });
    },
    token: function () { return liff.getIDToken(); },
    fresh: function () {
      try { var d = liff.getDecodedIDToken(); return !!(d && d.exp * 1000 > Date.now() + 30000); } catch (e) { return false; }
    },
    // LIFF inside LINE uses the currently signed-in LINE account; WMS cannot switch it.
    relogin: function () {
      var n = Number(sessionStorage.getItem('wms_relogin') || 0);
      if (n >= 2) {
        sessionStorage.removeItem('wms_relogin');
        return alertSheet(_t('เข้าสู่ระบบไม่สำเร็จ'), _t('กรุณาปิดหน้าจอนี้แล้วเปิดเมนูคลังสินค้าใน LINE ใหม่อีกครั้ง'), 'error');
      }
      sessionStorage.setItem('wms_relogin', String(n + 1));
      busy(_t('กำลังเข้าสู่ระบบใหม่…'));
      if (liff.isInClient()) location.reload();
      else { liff.logout(); liff.login({ redirectUri: location.href }); }
      return new Promise(function () { });
    }
  };

  /* ================================================================ */
  /* API client — อ่าน / เขียน (กันบันทึกซ้ำด้วย Request ID)              */
  /* ================================================================ */
  function appErr(code, message, details, extra) {
    var e = new Error(message); e.code = code; e.details = details || null;
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    return e;
  }
  var Api = {
    raw: function (action, payload, requestId) {
      var ctl = window.AbortController ? new AbortController() : null;
      var diagnostics = action === 'login.diagnostics';
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, diagnostics ? 5000 : (C.REQUEST_TIMEOUT_MS || 30000));
      var body = JSON.stringify({ action: action, idToken: diagnostics ? undefined : Auth.token(), requestId: requestId, payload: payload || {} });
      // ไม่ตั้ง Content-Type เอง → เบราว์เซอร์ใช้ text/plain = ไม่มี CORS preflight (Apps Script รองรับ)
      return fetch(C.API_URL, { method: 'POST', body: body, redirect: 'follow', signal: ctl ? ctl.signal : undefined, cache: 'no-store' })
        .then(function (res) { return res.text(); })
        .then(function (text) {
          clearTimeout(timer);
          var json;
          try { json = JSON.parse(text); } catch (e) { throw appErr('BAD_RESPONSE', _t('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง'), null, { network: true }); }
          if (!json.ok) throw appErr(json.error.code, I18N.err(json.error.code, json.error.message), json.error.details, { serverMessage: json.error.message, support: json.support });
          return json;
        }, function (err) {
          clearTimeout(timer);
          if (err && err.code) throw err;
          throw appErr('NETWORK', _t('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'), null, { network: true });
        });
    },
    read: function (action, payload) {
      return Api.raw(action, payload).then(function (j) { return j.data; }).catch(function (e) {
        if (e.code === 'AUTH_EXPIRED') return Auth.relogin();
        throw e;
      });
    },
    /** เขียนข้อมูล: ลองซ้ำอัตโนมัติด้วย Request ID เดิม (Server ไม่บันทึกซ้ำ) */
    write: function (action, payload, requestId) {
      var attempt = 0;
      function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
      function poll(n) {
        return Api.raw('request.status', { requestId: requestId }).then(function (j) {
          if (j.data.status === 'DONE') return { data: j.data.data, replay: true };
          if (n <= 0) throw appErr('UNCERTAIN', _t('ยังไม่ทราบผลการบันทึก'), null, { uncertain: true });
          return sleep(2000).then(function () { return poll(n - 1); });
        }, function (e) {
          if (n <= 0) throw appErr('UNCERTAIN', _t('ยังไม่ทราบผลการบันทึก'), null, { uncertain: true });
          return sleep(2000).then(function () { return poll(n - 1); });
        });
      }
      function go() {
        attempt++;
        return Api.raw(action, payload, requestId).then(function (j) { return { data: j.data, replay: !!j.replay }; }, function (e) {
          if (e.network) {
            if (attempt < 3) { busy(_t('สัญญาณไม่ดี กำลังลองส่งอีกครั้ง (') + attempt + '/2)…'); return sleep(1500 * attempt).then(go); }
            return poll(2);
          }
          if (e.code === 'BUSY' && attempt < 4) { busy(_t('มีพนักงานอื่นกำลังบันทึก รอสักครู่…')); return sleep(1500).then(go); }
          if (e.code === 'UNCERTAIN') { busy(_t('กำลังตรวจสอบผลการบันทึก…')); return sleep(1500).then(function () { return poll(3); }); }
          throw e;
        });
      }
      return go();
    }
  };

  /** เรียก Supabase สำหรับงานที่ย้ายแยกเข้ามาแล้ว โดยไม่เปลี่ยน API งานคลังเดิม */
  function supabaseAction(action, payload) {
    if (!C.SUPABASE_API_URL || !C.SUPABASE_PUBLISHABLE_KEY) {
      return Promise.reject(appErr('SUPABASE_CONFIG', _t('ยังไม่ได้ตั้งค่า Supabase')));
    }
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, C.REQUEST_TIMEOUT_MS || 30000);
    return fetch(C.SUPABASE_API_URL, {
      method: 'POST',
      headers: { apikey: C.SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ action: action, idToken: Auth.token(), payload: payload || {} }),
      signal: ctl ? ctl.signal : undefined,
      cache: 'no-store'
    }).then(function (res) { return res.text(); }).then(function (raw) {
      clearTimeout(timer);
      var json;
      try { json = JSON.parse(raw); } catch (e) { throw appErr('BAD_RESPONSE', _t('Supabase ตอบกลับไม่ถูกต้อง')); }
      if (!json.ok) throw appErr(json.error.code, json.error.message, json.error.details);
      return json.data;
    }, function (err) {
      clearTimeout(timer);
      if (err && err.code) throw err;
      throw appErr('SUPABASE_NETWORK', _t('เชื่อมต่อ Supabase ไม่สำเร็จ'), null, { network: true });
    });
  }

  /** ทดสอบการยืนยัน LINE กับ Supabase */
  function connectSupabase() { return supabaseAction('bootstrap', {}).then(function (d) { return d; }); }

  /** รายการที่กำลังบันทึก — เก็บไว้ในเครื่องจนกว่าจะรู้ผลแน่ชัด */
  var Pending = {
    // Never replay a previous employee's uncertain write under another LINE account.
    key: 'wms_pending_write_unscoped_legacy',
    useAccount: function (id) { this.key = 'wms_pending_write:' + encodeURIComponent(id); },
    get: function () { try { return JSON.parse(localStorage.getItem(this.key) || 'null'); } catch (e) { return null; } },
    set: function (v) { try { localStorage.setItem(this.key, JSON.stringify(v)); } catch (e) { /* โหมดส่วนตัว */ } },
    clear: function () { try { localStorage.removeItem(this.key); } catch (e) { /* ignore */ } }
  };

  var productCache = {};
  /**
   * ส่งรายการบันทึก — แสดงว่าสำเร็จเฉพาะเมื่อ Server ยืนยันแล้วเท่านั้น
   * คืนค่า data เมื่อสำเร็จ / throw เมื่อ Server ปฏิเสธ / คืน null เมื่อยังไม่ทราบผล
   */
  function submitWrite(action, payload, label, requestId) {
    var rid = requestId || uuid();
    Pending.set({ requestId: rid, action: action, payload: payload, label: label, at: Date.now() });
    busy(_t('กำลังบันทึก… ห้ามปิดหน้าจอ'));
    return Api.write(action, payload, rid).then(function (r) {
      Pending.clear(); unbusy(); productCache = {};
      if (r.replay) toast(_t('รายการนี้ถูกบันทึกไว้แล้ว (ไม่บันทึกซ้ำ)'), 'ok');
      return r.data;
    }, function (e) {
      unbusy();
      if (e.uncertain) {
        return sheet(function (close) {
          return [
            el('h2', null, _t('ยังไม่ทราบผลการบันทึก')),
            el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('สัญญาณขาดระหว่างบันทึก "') + label + _t('" ระบบเก็บรายการไว้แล้ว กดตรวจสอบสถานะได้เลย ห้ามทำรายการเดิมซ้ำด้วยมือ'))),
            el('div', { class: 'actions' },
              el('button', { class: 'btn btn-primary btn-block', onclick: function () { close('check'); } }, icon('refresh'), _t('ตรวจสอบสถานะ')),
              el('button', { class: 'btn btn-outline btn-block', onclick: function () { close('later'); } }, _t('ไว้ตรวจทีหลัง')))
          ];
        }, { locked: true }).then(function (choice) {
          if (choice === 'check') return checkPending(true);
          return null;
        });
      }
      if (e.code === 'AUTH_EXPIRED') { return Auth.relogin(); }  // รายการยังเก็บไว้ จะถามส่งซ้ำหลังเข้าสู่ระบบ
      Pending.clear();
      throw e;
    });
  }

  /** ตรวจรายการค้างจากครั้งก่อน (เน็ตหลุด/ปิดแอประหว่างบันทึก) */
  function checkPending(interactive) {
    var p = Pending.get();
    if (!p) return Promise.resolve(null);
    busy(_t('กำลังตรวจสอบรายการล่าสุด…'));
    return Api.raw('request.status', { requestId: p.requestId }).then(function (j) {
      unbusy();
      if (j.data.status === 'DONE') {
        Pending.clear(); productCache = {};
        return alertSheet(_t('บันทึกสำเร็จแล้ว'), '"' + p.label + _t('" ถูกบันทึกเรียบร้อย') + resultRef(j.data.data)).then(function () { return j.data.data; });
      }
      return sheet(function (close) {
        return [
          el('h2', null, _t('รายการยังไม่ถูกบันทึก')),
          el('div', { class: 'msg' }, '"' + p.label + _t('" ยังไม่พบในระบบ ต้องการส่งรายการเดิมอีกครั้งหรือไม่?\n(ระบบใช้รหัสคำขอเดิม จึงไม่บันทึกซ้ำแน่นอน)')),
          el('div', { class: 'actions' },
            el('button', { class: 'btn btn-primary btn-block', onclick: function () { close('resend'); } }, _t('ส่งรายการเดิมอีกครั้ง')),
            el('button', { class: 'btn btn-outline btn-block', onclick: function () { close('drop'); } }, _t('ยกเลิกรายการนี้')))
        ];
      }, { locked: true }).then(function (c) {
        if (c === 'resend') {
          return submitWrite(p.action, p.payload, p.label, p.requestId).then(function (d) {
            if (d) return alertSheet(_t('บันทึกสำเร็จ'), '"' + p.label + _t('" บันทึกเรียบร้อย') + resultRef(d)).then(function () { return d; });
            return null;
          }).catch(showError);
        }
        Pending.clear();
        return null;
      });
    }, function (e) {
      unbusy();
      if (interactive) toast(_t('ยังตรวจสอบไม่ได้: ') + e.message, 'error');
      return null;
    });
  }
  function resultRef(d) {
    if (!d) return '';
    return d.orderNo ? _t('\nเลขออเดอร์: ') + d.orderNo : (d.docNo ? _t('\nเลขเอกสาร: ') + d.docNo : '');
  }

  function showError(e) {
    unbusy();
    if (!e) return;
    beep(false);
    var title = {
      INSUFFICIENT_STOCK: _t('สต๊อกไม่พอ'), DUPLICATE_ORDER: _t('ออเดอร์ซ้ำ'), SKU_NOT_FOUND: _t('ไม่พบสินค้า'), FORBIDDEN: _t('ไม่มีสิทธิ์'),
      RETURN_EXCEEDS: _t('รับคืนเกินจำนวน'), STALE_BALANCE: _t('ยอดในระบบเปลี่ยน'), NETWORK: _t('เชื่อมต่อไม่ได้'), BUSY: _t('ระบบไม่ว่าง')
    }[e.code] || _t('ทำรายการไม่สำเร็จ');
    return alertSheet(title, e.message || String(e), 'error');
  }

  /* ================================================================ */
  /* Navigation                                                         */
  /* ================================================================ */
  var stack = [];
  function go(viewFn, arg) {
    stack.push([viewFn, arg]);
    try { history.pushState({ d: stack.length }, ''); } catch (e) { /* ignore */ }
    render();
  }
  function back() {
    if (stack.length > 1) { stack.pop(); render(); }
  }
  function home() { stack = stack.slice(0, 1); render(); }
  function render() {
    Scanner.close();
    var top = stack[stack.length - 1];
    var app = $('#app'); clear(app);
    window.scrollTo(0, 0);
    top[0](app, top[1]);
  }
  window.addEventListener('popstate', function () { if (stack.length > 1) { stack.pop(); render(); } });

  function topbar(title, actions) {
    return el('div', { class: 'topbar' },
      el('button', { class: 'icon-btn', 'aria-label': _t('ย้อนกลับ'), onclick: function () { history.length > 1 ? history.back() : back(); } }, icon('back')),
      el('h1', null, title), actions || null);
  }
  function page(app, title, content, footer, actions) {
    var pg = el('div', { class: 'page' });
    append(pg, content);
    append(app, [topbar(title, actions), pg]);
    if (footer) app.appendChild(el('div', { class: 'footer-bar' }, el('div', { class: 'inner' }, footer)));
    return pg;
  }

  /* ================================================================ */
  /* Scanner — กล้องมือถือ (html5-qrcode) + สำรองด้วย liff.scanCodeV2     */
  /* ================================================================ */
  var Scanner = {
    q: null, node: null, lastCode: '', lastAt: 0, onCode: null, continuous: false,
    open: function (cfg) {
      var self = this;
      this.close();
      this.onCode = cfg.onCode; this.continuous = !!cfg.continuous; this.lastCode = ''; this.lastAt = 0;
      var last = el('div', { class: 'last', id: 'scan-last' }, cfg.continuous ? _t('โหมดสแกนต่อเนื่อง: สแกนทีละชิ้น ระบบนับให้อัตโนมัติ') : _t('เล็งบาร์โค้ด/QR ให้อยู่ในกรอบ'));
      var manual = el('input', { class: 'input', placeholder: _t('หรือพิมพ์รหัส แล้วกด Enter'), autocapitalize: 'characters', autocomplete: 'off', enterkeyhint: 'go' });
      manual.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); var v = manual.value.trim(); manual.value = ''; if (v) self.hit(v, true); }
      });
      this.node = el('div', { class: 'scanner', role: 'dialog', 'aria-label': _t('สแกน') },
        el('div', { class: 'head' }, el('h2', null, cfg.title || _t('สแกน')),
          el('button', { class: 'icon-btn', 'aria-label': _t('ปิดกล้อง'), onclick: function () { self.close(); } }, icon('x'))),
        el('div', { class: 'cam' }, el('div', { id: 'qr-reader' })),
        last,
        el('div', { class: 'bottom' }, manual,
          el('button', { class: 'btn btn-block', style: 'background:#fff;color:#111', onclick: function () { self.close(); } }, cfg.continuous ? _t('เสร็จสิ้นการสแกน') : _t('ปิด'))));
      document.body.appendChild(this.node);
      this.start();
    },
    start: function () {
      var self = this;
      if (!window.Html5Qrcode) return this.fallback(_t('ไม่พบตัวสแกน (โหลดไลบรารีไม่สำเร็จ)'));
      var F = window.Html5QrcodeSupportedFormats || {};
      var formats = ['QR_CODE', 'CODE_128', 'CODE_39', 'CODE_93', 'EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'ITF', 'CODABAR', 'DATA_MATRIX']
        .map(function (k) { return F[k]; }).filter(function (v) { return v !== undefined; });
      try {
        this.q = new Html5Qrcode('qr-reader', { formatsToSupport: formats, verbose: false, experimentalFeatures: { useBarCodeDetectorIfSupported: true } });
      } catch (e) { return this.fallback(e.message); }
      this.q.start({ facingMode: 'environment' }, {
        fps: 12,
        qrbox: function (w, h) { var s = Math.min(w, h); return { width: Math.floor(w * 0.86), height: Math.floor(s * 0.55) }; },
        aspectRatio: 1.333
      }, function (text) { self.hit(text, false); }, function () { /* ยังไม่เจอโค้ด */ })
        .catch(function (err) { self.q = null; self.fallback(String(err && err.message || err)); });
    },
    fallback: function (reason) {
      var self = this;
      var cam = this.node && this.node.querySelector('.cam');
      if (!cam) return;
      clear(cam);
      var canLiff = window.liff && liff.isApiAvailable && liff.isApiAvailable('scanCodeV2');
      append(cam, el('div', { class: 'cam-msg' },
        el('p', null, _t('เปิดกล้องไม่ได้ — กรุณาอนุญาตการใช้กล้องให้ LINE หรือพิมพ์รหัสด้านล่าง / ใช้เครื่องสแกนบลูทูธ')),
        el('p', { class: 'small', style: 'opacity:.7' }, reason || ''),
        canLiff ? el('button', { class: 'btn btn-primary', onclick: function () {
          liff.scanCodeV2().then(function (r) { if (r && r.value) self.hit(r.value, true); }).catch(function (e) { toast(e.message, 'error'); });
        } }, icon('scan'), _t('ใช้ตัวสแกน QR ของ LINE')) : null));
    },
    hit: function (text, manual) {
      var code = String(text || '').trim();
      if (!code) return;
      var now = Date.now();
      // กันอ่านโค้ดเดิมซ้ำ: ถ้าบาร์โค้ดเดิมยังค้างอยู่หน้ากล้อง จะไม่นับเพิ่ม ต้องเอาออกจากกล้องก่อน (> 1.2 วินาที) จึงนับใหม่
      if (!manual && code === this.lastCode && now - this.lastAt < 1200) { this.lastAt = now; return; }
      this.lastCode = code; this.lastAt = now;
      var cb = this.onCode;
      if (!this.continuous) this.close();
      if (cb) cb(code);
    },
    status: function (msg, ok) {
      var l = document.getElementById('scan-last');
      if (l) { l.textContent = msg; l.className = 'last ' + (ok ? 'ok' : 'bad'); }
    },
    close: function () {
      var q = this.q, node = this.node;
      this.q = null; this.node = null;
      if (q) { try { q.stop().then(function () { try { q.clear(); } catch (e) { /* */ } }).catch(function () { }); } catch (e) { /* */ } }
      if (node) node.remove();
    },
    isOpen: function () { return !!this.node; }
  };

  /* ================================================================ */
  /* สินค้า: ค้นหา / ไม่พบ / สร้างใหม่ / ถามจำนวน                         */
  /* ================================================================ */
  function lookupProduct(code) {
    var sku = String(code).trim().toUpperCase();
    if (productCache[sku]) return Promise.resolve(productCache[sku]);
    return Api.read('product.get', { sku: sku }).then(function (d) {
      if (d.found) { productCache[sku] = d.product; return d.product; }
      return { notFound: true, sku: d.sku || sku };
    });
  }

  function notFoundSheet(sku) {
    beep(false);
    return sheet(function (close) {
      return [
        el('h2', null, _t('ไม่พบสินค้าในระบบ')),
        el('div', { class: 'msg' }, _t('รหัส "') + sku + _t('" ยังไม่มีในระบบ ตรวจสอบว่าสแกนถูกชิ้น หรือสร้างเป็นสินค้าใหม่')),
        el('div', { class: 'actions' },
          State.perms.write ? el('button', { class: 'btn btn-primary btn-block', onclick: function () { close('create'); } }, icon('plus'), _t('สร้างสินค้าใหม่')) : null,
          el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(null); } }, _t('ปิด')))
      ];
    }).then(function (c) { return c === 'create' ? productForm({ sku: sku }, true) : null; });
  }

  /** ฟอร์มสร้าง/แก้ไขสินค้า → คืน product view เมื่อบันทึกสำเร็จ */
  function productForm(p, isNew) {
    p = p || {};
    return sheet(function (close) {
      var f = {
        sku: el('input', { class: 'input mono', value: p.sku || '', readOnly: !isNew, autocapitalize: 'characters', autocomplete: 'off' }),
        name: el('input', { class: 'input', value: p.name || '', placeholder: _t('เช่น เครื่องพิมพ์ใบปะหน้า 80mm'), autofocus: true }),
        category: el('input', { class: 'input', value: p.category || '', placeholder: _t('หมวดหมู่ (ไม่บังคับ)') }),
        unit: el('input', { class: 'input', value: p.unit || 'ชิ้น' }),
        min: el('input', { class: 'input', type: 'number', inputmode: 'numeric', value: p.minStock != null ? p.minStock : '', placeholder: _t('ค่าเริ่มต้นตามตั้งค่า') }),
        active: el('input', { type: 'checkbox', checked: p.active !== false, style: 'width:22px;height:22px' }),
        price: moneyInput(p.price == null ? '' : p.price, _t('เช่น 1290'))
      };
      var canPrice = !!State.perms.admin;
      var err = el('div', { class: 'err-text' });
      var save = el('button', { class: 'btn btn-primary btn-lg btn-block' }, _t('บันทึกสินค้า'));
      save.addEventListener('click', function () {
        err.textContent = '';
        if (!f.sku.value.trim() || !f.name.value.trim()) { err.textContent = _t('กรุณากรอก SKU และชื่อสินค้า'); return; }
        save.disabled = true;
        var payload = { isNew: !!isNew, sku: f.sku.value.trim(), name: f.name.value.trim(), category: f.category.value.trim(), unit: f.unit.value.trim(), minStock: f.min.value, active: f.active.checked };
        if (canPrice && f.price.value.trim() !== '') {
          var pv = parseMoney(f.price.value);
          if (pv == null) { err.textContent = _t('ราคาขายต้องเป็นตัวเลข 0 ขึ้นไป (ทศนิยมไม่เกิน 2 ตำแหน่ง)'); return; }
          payload.salePrice = pv;
        }
        submitWrite('product.save', payload, (isNew ? _t('สร้างสินค้า ') : _t('แก้ไขสินค้า ')) + payload.sku).then(function (d) {
          if (!d) { close(null); return; }
          toast(I18N.srv(d.message, 'บันทึกเรียบร้อย'), 'ok');
          return lookupProduct(d.product.sku).then(function (pv) { close(pv); });
        }).catch(function (e) { save.disabled = false; err.textContent = e.message; beep(false); });
      });
      return [
        el('h2', null, isNew ? _t('สร้างสินค้าใหม่') : _t('แก้ไขสินค้า')),
        el('div', { class: 'field' }, el('label', null, _t('SKU / บาร์โค้ด')), f.sku),
        el('div', { class: 'field' }, el('label', null, _t('ชื่อสินค้า *')), f.name),
        el('div', { class: 'row' }, el('div', { class: 'field grow' }, el('label', null, _t('หมวดหมู่')), f.category), el('div', { class: 'field', style: 'width:120px' }, el('label', null, _t('หน่วย', 'label')), f.unit)),
        el('div', { class: 'field' }, el('label', null, _t('แจ้งเตือนเมื่อพร้อมขายเหลือไม่เกิน')), f.min),
        canPrice ? el('div', { class: 'field' }, el('label', null, _t('ราคาขายหลัก (บาท) — ใช้ในเมนูขายหน้าร้าน')), f.price)
          : el('div', { class: 'small muted' }, _t('ราคาขายหลัก: ') + (p.price == null ? _t('ยังไม่ได้ตั้ง') : money(p.price) + _t(' บาท')) + _t(' (ตั้ง/แก้ได้เฉพาะผู้ดูแลระบบ)')),
        el('label', { class: 'row' }, f.active, el('span', null, _t('เปิดใช้งานสินค้านี้'))),
        err,
        el('div', { class: 'actions' }, save, el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(null); } }, _t('ยกเลิก')))
      ];
    });
  }

  /** ถามจำนวน (ปุ่มใหญ่ + ปุ่มลัด) */
  function askQty(product, initial, title) {
    return sheet(function (close) {
      var inp = el('input', { class: 'input', type: 'number', inputmode: 'numeric', min: 1, step: 1, value: initial || 1, autofocus: true, style: 'font-size:32px;text-align:center;font-weight:700;min-height:68px' });
      var err = el('div', { class: 'err-text' });
      function ok() {
        var v = Number(inp.value);
        if (!v || v < 1 || Math.floor(v) !== v) { err.textContent = _t('จำนวนต้องเป็นจำนวนเต็มมากกว่า 0'); beep(false); return; }
        close(v);
      }
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
      function add(n) { return el('button', { class: 'chip', onclick: function () { inp.value = Math.max(1, (Number(inp.value) || 0) + n); } }, (n > 0 ? '+' : '') + n); }
      return [
        el('h2', null, title || _t('ระบุจำนวน')),
        el('div', null, el('div', { style: 'font-weight:600' }, product.name), el('div', { class: 'small muted mono' }, product.sku + _t(' · พร้อมขาย ') + fmt(product.balance.available) + ' ' + _u(product.unit))),
        inp, el('div', { class: 'chips' }, add(1), add(5), add(10), add(-1)), err,
        el('div', { class: 'actions' }, el('button', { class: 'btn btn-primary btn-lg btn-block', onclick: ok }, _t('เพิ่มลงรายการ')),
          el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(null); } }, _t('ยกเลิก')))
      ];
    });
  }

  /** ค้นหาสินค้าจากชื่อ */
  function productPicker(opts) {
    opts = opts || {};
    return sheet(function (close) {
      var res = el('div', { class: 'lines' }, el('div', { class: 'empty' }, _t('พิมพ์ชื่อหรือรหัสสินค้าอย่างน้อย 2 ตัวอักษร')));
      var q = el('input', { class: 'input', placeholder: _t('ค้นหาชื่อสินค้า / SKU'), autofocus: true, enterkeyhint: 'search' });
      var timer = null, seq = 0;
      function run() {
        var term = q.value.trim();
        if (term.length < 2 && !opts.allowEmpty) return;
        var my = ++seq;
        clear(res); append(res, el('div', { class: 'empty' }, el('div', { class: 'spinner', style: 'margin:0 auto' })));
        Api.read('product.search', { q: term, includeInactive: !!opts.includeInactive }).then(function (d) {
          if (my !== seq) return;
          clear(res);
          if (!d.items.length) { append(res, el('div', { class: 'empty' }, _t('ไม่พบสินค้า'))); return; }
          d.items.forEach(function (p) {
            append(res, el('button', { class: 'list-btn', onclick: function () { productCache[p.sku] = p; close(p); } },
              el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, p.name), el('div', { class: 'small muted mono' }, p.sku + (p.active ? '' : _t(' · ปิดใช้งาน'))),
                el('div', { class: 'small muted' }, p.price == null ? _t('ยังไม่มีราคาขาย') : money(p.price) + _t(' บาท'))),
              el('div', { class: 'right' }, el('div', { style: 'font-weight:700' }, fmt(p.balance.available)), el('div', { class: 'small muted' }, _t('พร้อมขาย')))));
          });
        }).catch(function (e) { clear(res); append(res, el('div', { class: 'err-text' }, e.message)); });
      }
      q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 350); });
      q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } });
      if (opts.allowEmpty) setTimeout(run, 0);
      return [el('h2', null, _t('ค้นหาสินค้า')), q, res, el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(null); } }, _t('ปิด'))];
    });
  }

  /** ช่องสแกน (รองรับเครื่องสแกนบลูทูธ: พิมพ์ + Enter) */
  function scanBar(cfg) {
    var input = el('input', { class: 'input mono', placeholder: cfg.placeholder || _t('สแกน / พิมพ์รหัสสินค้า แล้วกด Enter'), autocapitalize: 'characters', autocomplete: 'off', enterkeyhint: 'go', 'aria-label': cfg.placeholder || _t('รหัสสินค้า') });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); var v = input.value.trim(); input.value = ''; if (v) cfg.onCode(v); }
    });
    var row = el('div', { class: 'row' },
      el('div', { class: 'grow' }, input),
      el('button', { class: 'btn btn-scan', 'aria-label': _t('เปิดกล้องสแกน'), onclick: function () { Scanner.open({ title: cfg.title || _t('สแกนบาร์โค้ด'), continuous: cfg.continuous ? cfg.continuous() : false, onCode: cfg.onCode }); } }, icon('scan')),
      cfg.search ? el('button', { class: 'btn btn-outline', style: 'padding:0 14px', 'aria-label': _t('ค้นหาจากชื่อ'), onclick: cfg.search }, icon('search')) : null);
    row.input = input;
    return row;
  }

  /* ================================================================ */
  /* Cart — รายการสินค้าหลาย SKU (ใช้กับขายออก รับเข้า ส่งคืน ตัดเสีย)   */
  /* ================================================================ */
  function Cart(opts) {
    opts = opts || {};
    var lines = [];
    var mode = State.settings.SCAN_MODE === 'EACH' ? 'EACH' : 'QTY';
    var listEl = el('div', { class: 'lines' });
    var queue = Promise.resolve();
    var self = {};

    function balanceOf(p) { return opts.checkStatus === 'INSPECTION' ? p.balance.inspection : p.balance.available; }
    function find(sku) { for (var i = 0; i < lines.length; i++) if (lines[i].product.sku === sku) return lines[i]; return null; }

    function addProduct(p, qty) {
      if (!p.active && opts.requireActive) { beep(false); toast(_t('สินค้า ') + p.sku + _t(' ถูกปิดใช้งาน'), 'error'); return; }
      var l = find(p.sku);
      if (l) l.qty += qty; else { l = { product: p, qty: qty }; lines.push(l); }
      beep(true);
      renderLines(p.sku);
      if (Scanner.isOpen()) Scanner.status('+' + qty + '  ' + p.name + _t('  (รวม ') + l.qty + ' ' + _u(p.unit) + ')', true);
      if (opts.onChange) opts.onChange();
    }

    function handleCode(code) {
      queue = queue.then(function () {
        return lookupProduct(code).then(function (p) {
          if (p.notFound) {
            if (Scanner.isOpen()) { Scanner.status(_t('ไม่พบสินค้า ') + p.sku, false); beep(false); if (Scanner.continuous) return; Scanner.close(); }
            return notFoundSheet(p.sku).then(function (np) { if (np) return mode === 'EACH' ? addProduct(np, 1) : askQty(np).then(function (q) { if (q) addProduct(np, q); }); });
          }
          if (mode === 'EACH') return addProduct(p, 1);
          return askQty(p).then(function (q) { if (q) addProduct(p, q); });
        }).catch(function (e) { if (Scanner.isOpen()) Scanner.status(e.message, false); else showError(e); });
      });
      return queue;
    }

    function renderLines(flashSku) {
      clear(listEl);
      if (!lines.length) {
        append(listEl, el('div', { class: 'empty' }, icon('scan'), el('div', null, _t('ยังไม่มีสินค้า — กดปุ่มกล้องเพื่อสแกน'))));
        return;
      }
      lines.forEach(function (l, idx) {
        var p = l.product, bal = balanceOf(p);
        var qtyIn = el('input', { type: 'number', inputmode: 'numeric', value: l.qty, min: 1, 'aria-label': _t('จำนวน ') + p.name });
        qtyIn.addEventListener('change', function () {
          var v = Math.floor(Number(qtyIn.value));
          if (!v || v < 1) { v = 1; }
          l.qty = v; renderLines(); if (opts.onChange) opts.onChange();
        });
        var over = opts.checkStatus && l.qty > bal;
        var node = el('div', { class: 'line' + (flashSku === p.sku ? ' flash' : '') },
          el('div', { class: 'top' },
            el('div', { class: 'grow' }, el('div', { class: 'name' }, p.name), el('div', { class: 'sku' }, p.sku)),
            el('button', { class: 'icon-btn del-btn', 'aria-label': _t('ลบ ') + p.name, onclick: function () { lines.splice(idx, 1); renderLines(); if (opts.onChange) opts.onChange(); } }, icon('trash'))),
          el('div', { class: 'row' },
            el('div', { class: 'grow meta' }, (opts.checkStatus === 'INSPECTION' ? _t('รอตรวจสอบ ') : _t('พร้อมขาย ')) + fmt(bal) + ' ' + _u(p.unit),
              over ? el('div', { class: 'warn' }, _t('เกินยอดคงเหลือ ') + fmt(l.qty - bal) + ' ' + _u(p.unit)) : null),
            el('div', { class: 'stepper' },
              el('button', { 'aria-label': _t('ลด'), onclick: function () { if (l.qty > 1) { l.qty--; renderLines(); if (opts.onChange) opts.onChange(); } } }, '−'),
              qtyIn,
              el('button', { 'aria-label': _t('เพิ่ม'), onclick: function () { l.qty++; renderLines(); if (opts.onChange) opts.onChange(); } }, '+'))));
        listEl.appendChild(node);
      });
    }

    var modeChips = el('div', { class: 'chips' });
    function renderMode() {
      clear(modeChips);
      [['QTY', _t('สแกนแล้วกรอกจำนวน')], ['EACH', _t('สแกนทีละชิ้น (+1)')]].forEach(function (m) {
        append(modeChips, el('button', { class: 'chip' + (mode === m[0] ? ' on' : ''), onclick: function () { mode = m[0]; renderMode(); } }, m[1]));
      });
    }
    renderMode();
    var bar = scanBar({
      title: opts.scanTitle || _t('สแกนสินค้า'),
      continuous: function () { return mode === 'EACH'; },
      onCode: handleCode,
      search: function () { productPicker().then(function (p) { if (p) { if (mode === 'EACH') addProduct(p, 1); else askQty(p).then(function (q) { if (q) addProduct(p, q); }); } }); }
    });
    renderLines();

    self.el = el('div', { style: 'display:flex;flex-direction:column;gap:12px' }, bar, modeChips, listEl);
    self.focus = function () { bar.input.focus(); };
    self.lines = function () { return lines.map(function (l) { return { sku: l.product.sku, qty: l.qty }; }); };
    self.summary = function () { return lines.map(function (l) { return { sku: l.product.sku, name: l.product.name, unit: l.product.unit, qty: l.qty }; }); };
    self.count = function () { return lines.length; };
    self.total = function () { return lines.reduce(function (s, l) { return s + l.qty; }, 0); };
    self.overStock = function () { return opts.checkStatus ? lines.filter(function (l) { return l.qty > balanceOf(l.product); }) : []; };
    self.reset = function () { lines = []; renderLines(); if (opts.onChange) opts.onChange(); };
    return self;
  }

  /* ================================================================ */
  /* ส่วนประกอบฟอร์ม                                                    */
  /* ================================================================ */
  function selectField(label, options, value) {
    var s = el('select', { class: 'input' });
    options.forEach(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      append(s, el('option', { value: v, selected: v === value }, I18N.d(t)));
    });
    var f = el('div', { class: 'field' }, el('label', null, label), s);
    f.input = s;
    return f;
  }
  function textField(label, placeholder, opts) {
    opts = opts || {};
    var i = opts.multiline ? el('textarea', { class: 'input', placeholder: placeholder || '', maxLength: opts.max || 300 })
      : el('input', { class: 'input', placeholder: placeholder || '', maxLength: opts.max || 200, value: opts.value || '' });
    var f = el('div', { class: 'field' }, el('label', null, label), i);
    f.input = i;
    return f;
  }
  function choiceGroup(options, value, onPick) {
    var wrap = el('div', { class: 'choice-grid' });
    var cur = value;
    function draw() {
      clear(wrap);
      options.forEach(function (o) {
        append(wrap, el('button', { class: 'choice' + (cur === o[0] ? ' on' : ''), onclick: function () { cur = o[0]; draw(); if (onPick) onPick(cur); } },
          o[1], o[2] ? el('small', null, o[2]) : null));
      });
    }
    draw();
    wrap.value = function () { return cur; };
    return wrap;
  }
  function stepsBar(n, total) {
    var s = el('div', { class: 'steps' });
    for (var i = 1; i <= total; i++) append(s, el('span', { class: i <= n ? 'on' : '' }));
    return s;
  }
  function productCard(p, extra) {
    return el('div', { class: 'card' },
      el('div', { style: 'font-weight:700;font-size:18px' }, p.name),
      el('div', { class: 'small muted mono', style: 'margin-bottom:10px' }, p.sku + (p.category ? ' · ' + p.category : '') + (p.active ? '' : _t(' · ปิดใช้งาน'))),
      el('div', { class: 'stock-nums' },
        el('div', { class: 'n av' }, el('b', null, fmt(p.balance.available)), el('span', null, _t('พร้อมขาย'))),
        el('div', { class: 'n in' }, el('b', null, fmt(p.balance.inspection)), el('span', null, _t('รอตรวจสอบ'))),
        el('div', { class: 'n' }, el('b', null, fmt(p.balance.total)), el('span', null, _t('รวม (') + _u(p.unit) + ')'))),
      el('div', { class: 'small muted', style: 'margin-top:8px' }, _t('ราคาขายหลัก ') + (p.price == null ? _t('— ยังไม่ได้ตั้ง') : money(p.price) + _t(' บาท/') + _u(p.unit))),
      p.minStock > 0 && p.balance.available <= p.minStock ? el('div', { class: 'banner warn', style: 'margin-top:10px' }, icon('alert'), el('div', null, _t('ใกล้หมด (จุดแจ้งเตือน ') + fmt(p.minStock) + ')')) : null,
      extra || null);
  }
  function txRow(t) {
    var plus = t.qty > 0;
    return el('div', { class: 'tx' },
      el('div', { class: 'd' },
        el('div', { class: 'l1' }, (TX_LABEL[t.type] || t.type) + (t.subType && t.type !== 'OUT' ? ' · ' + subLabel(t) : '') + ' — ' + t.name),
        el('div', null, el('span', { class: 'mono' }, t.sku), ' · ', STATUS_LABEL[t.status] || t.status, t.reason ? ' · ' + I18N.d(t.reason) : ''),
        el('div', { class: 'l2' }, t.at + ' · ' + t.user + (t.ref ? ' · ' + t.ref : '') + (t.note ? ' · ' + t.note : ''))),
      el('div', { class: 'q ' + (plus ? 'plus' : 'minus') }, (plus ? '+' : '') + fmt(t.qty), el('div', { class: 'small muted', style: 'font-weight:400' }, _t('คงเหลือ ') + fmt(t.balanceAfter))));
  }
  function subLabel(t) {
    var m = { GOOD: _t('สภาพดี'), CHECK: _t('รอตรวจ'), DAMAGED: _t('เสียหาย'), RETURN_DAMAGED: _t('ของคืนเสียหาย'), INSPECTION_FAILED: _t('ตรวจไม่ผ่าน'), INSPECTION_TO_AVAILABLE: _t('ตรวจผ่าน'), MANUAL: '', COUNT_UP: _t('นับได้เพิ่ม'), COUNT_DOWN: _t('นับได้ลด'), ORDER_CANCEL: '', SALE: '' };
    return m[t.subType] != null ? m[t.subType] : t.subType;
  }
  function channelName(id) {
    for (var i = 0; i < State.channels.length; i++) if (State.channels[i].channelId === id) return State.channels[i].name;
    return id;
  }

  /** หน้าผลลัพธ์หลังบันทึกสำเร็จ (แสดงเมื่อ Server ยืนยันแล้วเท่านั้น) */
  function resultView(app, r) {
    beep(true);
    page(app, r.title, [
      el('div', { class: 'card result' },
        el('div', { class: 'big' }, icon('check')),
        el('h2', null, I18N.srv(r.data.message, 'บันทึกเรียบร้อย')),
        r.refLabel ? el('div', { class: 'muted', style: 'margin-top:6px' }, r.refLabel) : null,
        r.ref ? el('div', { class: 'doc' }, r.ref) : null,
        r.sub ? el('div', { class: 'muted small', style: 'margin-top:4px' }, r.sub) : null,
        r.extra ? el('div', { style: 'margin-top:14px' }, r.extra) : null),
      (r.data.lines || []).length ? el('div', { class: 'card' }, el('h3', null, _t('ยอดคงเหลือหลังบันทึก')),
        r.data.lines.map(function (l) {
          return el('div', { class: 'row', style: 'padding:8px 0;border-bottom:1px solid var(--line)' },
            el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, l.name), el('div', { class: 'small muted mono' }, l.sku + (l.conditionLabel ? ' · ' + I18N.d(l.conditionLabel) : ''))),
            el('div', { class: 'right' }, el('div', { style: 'font-weight:700' }, (r.sign || '') + fmt(l.qty) + ' ' + _u(l.unit)),
              el('div', { class: 'small muted' }, _t('พร้อมขาย ') + fmt(l.available) + (l.inspection ? _t(' · รอตรวจ ') + fmt(l.inspection) : ''))));
        })) : null
    ], [
      el('button', { class: 'btn btn-outline', style: 'flex:1', onclick: home }, icon('home'), _t('หน้าหลัก')),
      r.again ? el('button', { class: 'btn btn-primary', style: 'flex:2', onclick: r.again }, r.againText || _t('ทำรายการต่อ')) : null
    ]);
  }
  function replaceTop(viewFn, arg) { stack[stack.length - 1] = [viewFn, arg]; render(); }

  /* ================================================================ */
  /* ภาษาหน้าจอ (v1.3) — เปลี่ยนเฉพาะข้อความ ไม่แตะฐานข้อมูล             */
  /* ================================================================ */
  function langButton(extraClass) {
    var cur = I18N.langs.filter(function (l) { return l[0] === I18N.lang; })[0];
    return el('button', { class: 'lang-btn' + (extraClass ? ' ' + extraClass : ''), 'aria-label': _t('ภาษา'), onclick: pickLang }, icon('globe'), el('span', null, cur ? cur[2] : 'TH'));
  }
  function pickLang() {
    return sheet(function (close) {
      return [el('h2', null, _t('เลือกภาษาหน้าจอ')), el('div', { class: 'small muted', style: 'margin-top:-6px' }, 'ภาษา · Language · 语言'),
        el('div', { class: 'choice-grid lang-grid' }, I18N.langs.map(function (l) {
          return el('button', { class: 'choice' + (l[0] === I18N.lang ? ' on' : ''), lang: l[0], dataset: { lang: l[0] }, onclick: function () { close(l[0]); } }, l[1]);
        })),
        el('div', { class: 'hint' }, _t('เปลี่ยนเฉพาะข้อความบนหน้าจอ ข้อมูลในระบบ (ชื่อสินค้า ช่องทาง เหตุผล) แสดงตามที่บันทึกไว้ และบิลที่พิมพ์ออกเป็นภาษาไทย')),
        el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(null); } }, _t('ปิด'))];
    }).then(function (l) {
      if (!l || l === I18N.lang) return;
      I18N.set(l);
      busy(); location.reload();
    });
  }

  /* ================================================================ */
  /* หน้าหลัก                                                           */
  /* ================================================================ */
  function viewHome(app) {
    var u = State.user, can = State.perms;
    var tiles = [
      [can.write, _t('รับสินค้าเข้า'), _t('สแกนรับของเข้าคลัง'), 'inbox', 'c-green', viewStockIn],
      [can.write, _t('ขายหน้าร้าน'), _t('ขายตรง ราคาขึ้นเอง ออกบิล'), 'store', 'c-green', viewPos],
      [can.write, _t('ขายสินค้าออก'), _t('ออเดอร์แพลตฟอร์ม แพ็กของ'), 'cart', 'c-blue', viewSale],
      [can.write, _t('รับคืนสินค้า'), _t('ลูกค้าคืนของ'), 'undo', 'c-violet', viewCustomerReturn],
      [can.write, _t('ส่งคืนสินค้า'), _t('คืนซัพพลายเออร์'), 'truck', 'c-amber', viewSupplierReturn],
      [can.write, _t('ตัดสินค้าเสีย'), _t('แตก ชำรุด หาย หมดอายุ'), 'trash', 'c-red', viewWriteOff],
      [true, _t('เช็กสต๊อก'), _t('สแกนดูยอดคงเหลือ'), 'search', 'c-gray', viewCheck],
      [can.write, _t('ตรวจนับสินค้า'), _t('นับจริงและปรับยอด'), 'clip', 'c-green', viewCount],
      [true, _t('ประวัติรายการ'), _t('ค้นหาการเคลื่อนไหว'), 'clock', 'c-gray', viewHistory],
      [can.write, _t('ผลตรวจสอบ'), _t('ย้ายของรอตรวจ'), 'shield', 'c-amber', viewInspect],
      [can.write, _t('ยกเลิกออเดอร์'), _t('คืนสต๊อกออเดอร์'), 'xc', 'c-red', viewCancel],
      [true, _t('บิลและเอกสาร'), _t('ยอดขายวันนี้ พิมพ์ซ้ำ'), 'doc', 'c-violet', viewDocs],
      [true, _t('แดชบอร์ด'), _t('สรุปภาพรวม'), 'chart', 'c-blue', viewDashboard],
      [can.admin, _t('ค่าใช้จ่าย'), _t('บันทึกและดูรายการรายจ่าย'), 'receipt', 'c-amber', viewExpenses],
      [can.admin, _t('การเงิน'), _t('ต้นทุน ยอดเงิน กำไร'), 'coin', 'c-green', viewFinance],
      [can.admin, _t('นำเข้าเอกสาร'), _t('ตรวจรายงาน Shopee และจับคู่ออเดอร์'), 'doc', 'c-blue', viewDocumentImport],
      [can.admin, _t('ตั้งค่าระบบ'), _t('ช่องทาง พนักงาน สินค้า'), 'gear', 'c-gray', viewAdmin]
    ];
    var initial = (u.name || '?').trim().charAt(0);
    append(app, el('div', { class: 'hero' }, langButton(),
      el('div', { class: 'company' }, State.settings.COMPANY_NAME || 'LINE WMS'),
      el('div', { class: 'hello' }, _t('ระบบคลังสินค้า')),
      el('div', { class: 'who' },
        u.picture ? el('img', { class: 'avatar', src: u.picture, alt: '' }) : el('div', { class: 'avatar' }, initial),
        el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, u.name), el('span', { class: 'role-badge' }, ROLE_LABEL[u.role] || u.role)))));
    var pg = el('div', { class: 'page page-home' });
    if (Pending.get()) {
      append(pg, el('button', { class: 'banner warn', style: 'border:0;width:100%;text-align:left;cursor:pointer', onclick: function () { checkPending(true).then(function () { render(); }); } },
        icon('alert'), el('div', null, _t('มีรายการที่ยังไม่ทราบผลการบันทึก แตะเพื่อตรวจสอบ'))));
    }
    var grid = el('div', { class: 'menu-grid' });
    tiles.forEach(function (t) {
      if (!t[0]) return;
      append(grid, el('button', { class: 'tile', onclick: function () { go(t[5]); } },
        el('div', { class: 'ic ' + t[4] }, icon(t[3])), el('div', null, el('div', { class: 't' }, t[1]), el('div', { class: 's' }, t[2]))));
    });
    append(pg, grid);
    append(pg, el('button', { class: 'btn btn-outline btn-block', style: 'margin-top:12px', onclick: function () { location.reload(); } }, icon('refresh'), _t('ตรวจสอบบัญชีและสิทธิ์อีกครั้ง')));
    append(pg, el('div', { class: 'small muted', style: 'text-align:center;margin-top:8px' }, (State.app.name || 'LINE WMS') + ' v' + (State.app.version || '')));
    app.appendChild(pg);
  }

  /* ================================================================ */
  /* 3.1 รับสินค้าเข้า / 3.4 ส่งคืนซัพพลายเออร์ / 3.5 ตัดเสีย (หลาย SKU)  */
  /* ================================================================ */
  function viewDocumentImport(app) {
    window.WmsDocumentImport.mount(page(app, _t('นำเข้าเอกสาร')), {
      read: function (action, payload) { return Api.read(action, payload); },
      channels: platformChannels()
    });
  }
  function cartDocView(app, cfg) {
    var footerBtn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1' });
    var statusPick = cfg.fromStatus ? choiceGroup([['AVAILABLE', _t('จากยอดพร้อมขาย')], ['INSPECTION', _t('จากยอดรอตรวจสอบ')]], 'AVAILABLE', function (v) { /* เปลี่ยนสถานะต้นทาง */ rebuildCart(v); }) : null;
    var cartHolder = el('div');
    var cart;
    function upd() { footerBtn.disabled = !cart.count(); footerBtn.textContent = cart.count() ? _t('ตรวจสอบและยืนยัน (') + cart.count() + _t(' รายการ / ') + fmt(cart.total()) + ')' : _t('สแกนสินค้าก่อน'); }
    function rebuildCart(status) {
      cart = Cart({ checkStatus: cfg.fromStatus ? status : null, requireActive: !!cfg.requireActive, onChange: upd, scanTitle: cfg.title });
      clear(cartHolder); cartHolder.appendChild(cart.el); upd();
    }
    rebuildCart('AVAILABLE');
    var fields = cfg.fields();
    footerBtn.addEventListener('click', function () {
      var err = cfg.validate ? cfg.validate(fields) : null;
      if (err) { showError({ message: err }); return; }
      var status = statusPick ? statusPick.value() : null;
      var over = cart.overStock();
      if (over.length) { showError({ code: 'INSUFFICIENT_STOCK', message: over.map(function (l) { return l.product.sku + _t(' มีไม่พอ'); }).join('\n') + _t('\nกรุณาแก้จำนวนก่อนยืนยัน') }); return; }
      var payload = cfg.payload(cart.lines(), fields, status);
      confirmSheet({
        title: cfg.confirmTitle, danger: cfg.danger, confirmText: cfg.confirmText,
        rows: cfg.rows(fields, status),
        lines: cart.summary().map(function (l) { l.sign = cfg.sign; return l; })
      }).then(function (ok) {
        if (!ok) return;
        submitWrite(cfg.action, payload, cfg.title + ' ' + cart.count() + _t(' รายการ')).then(function (d) {
          if (!d) return;
          replaceTop(resultView, { title: cfg.title, data: d, refLabel: _t('เลขเอกสาร'), ref: d.docNo, sign: cfg.sign, again: function () { replaceTop(cfg.self); }, againText: cfg.againText });
        }).catch(showError);
      });
    });
    page(app, cfg.title, [
      cfg.intro ? el('div', { class: 'banner info' }, icon('alert'), el('div', null, cfg.intro)) : null,
      statusPick ? el('div', { class: 'field' }, el('div', { class: 'label' }, _t('ตัดจากสถานะ')), statusPick) : null,
      cartHolder,
      el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:12px' }, fields.nodes)
    ], footerBtn);
    setTimeout(function () { if (cart) cart.focus(); }, 100);
  }

  function viewStockIn(app) {
    cartDocView(app, {
      self: viewStockIn, title: _t('รับสินค้าเข้า'), action: 'stock.in', sign: '+', confirmTitle: _t('ยืนยันรับสินค้าเข้า'), againText: _t('รับสินค้าล็อตถัดไป'),
      fields: function () {
        var type = selectField(_t('ประเภทการรับเข้า'), list(State.settings.STOCK_IN_TYPES));
        var note = textField(_t('หมายเหตุ (ถ้ามี)'), _t('เช่น เลขใบส่งของ / ชื่อผู้ส่ง'), { multiline: true });
        return { type: type, note: note, nodes: [type, note] };
      },
      validate: function (f) { return /^อื่น/.test(f.type.input.value) && !f.note.input.value.trim() ? _t('เลือก "อื่น ๆ" กรุณาระบุหมายเหตุ') : null; },
      payload: function (lines, f) { return { lines: lines, inType: f.type.input.value, note: f.note.input.value.trim() }; },
      rows: function (f) { return [[_t('ประเภท'), f.type.input.value]].concat(f.note.input.value.trim() ? [[_t('หมายเหตุ'), f.note.input.value.trim()]] : []); }
    });
  }

  function viewSupplierReturn(app) {
    cartDocView(app, {
      self: viewSupplierReturn, title: _t('ส่งคืนซัพพลายเออร์'), action: 'return.supplier', sign: '−', fromStatus: true, confirmTitle: _t('ยืนยันส่งคืนซัพพลายเออร์'), danger: true, againText: _t('ส่งคืนรายการใหม่'),
      fields: function () {
        var sup = textField(_t('ซัพพลายเออร์ *'), _t('ชื่อร้าน/โรงงาน'), { max: 100 });
        var ref = textField(_t('เลขอ้างอิงการส่งคืน'), _t('เช่น RMA / เลขพัสดุ'), { max: 60 });
        var reason = selectField(_t('เหตุผล'), list(State.settings.SUPPLIER_RETURN_REASONS));
        var note = textField(_t('หมายเหตุ'), '', { multiline: true });
        return { sup: sup, ref: ref, reason: reason, note: note, nodes: [sup, ref, reason, note] };
      },
      validate: function (f) {
        if (!f.sup.input.value.trim()) return _t('กรุณาระบุชื่อซัพพลายเออร์');
        return /^อื่น/.test(f.reason.input.value) && !f.note.input.value.trim() ? _t('เลือก "อื่น ๆ" กรุณาระบุหมายเหตุ') : null;
      },
      payload: function (lines, f, status) { return { lines: lines, fromStatus: status, supplier: f.sup.input.value.trim(), refNo: f.ref.input.value.trim(), reason: f.reason.input.value, note: f.note.input.value.trim() }; },
      rows: function (f, status) { return [[_t('ตัดจาก'), STATUS_LABEL[status]], [_t('ซัพพลายเออร์'), f.sup.input.value.trim()], [_t('เลขอ้างอิง'), f.ref.input.value.trim() || '-'], [_t('เหตุผล'), f.reason.input.value]]; }
    });
  }

  function viewWriteOff(app) {
    cartDocView(app, {
      self: viewWriteOff, title: _t('ตัดสินค้าเสีย'), action: 'writeoff', sign: '−', fromStatus: true, confirmTitle: _t('ยืนยันตัดสินค้าเสีย'), danger: true, confirmText: _t('ยืนยันตัดเสีย'), againText: _t('ตัดเสียรายการใหม่'),
      fields: function () {
        var reason = selectField(_t('เหตุผล'), list(State.settings.WRITE_OFF_REASONS));
        var note = textField(_t('หมายเหตุ'), _t('รายละเอียดเพิ่มเติม'), { multiline: true });
        return { reason: reason, note: note, nodes: [reason, note] };
      },
      validate: function (f) { return /^อื่น/.test(f.reason.input.value) && !f.note.input.value.trim() ? _t('เลือก "อื่น ๆ" กรุณาระบุหมายเหตุ') : null; },
      payload: function (lines, f, status) { return { lines: lines, fromStatus: status, reason: f.reason.input.value, note: f.note.input.value.trim() }; },
      rows: function (f, status) { return [[_t('ตัดจาก'), STATUS_LABEL[status]], [_t('เหตุผล'), f.reason.input.value]].concat(f.note.input.value.trim() ? [[_t('หมายเหตุ'), f.note.input.value.trim()]] : []); }
    });
  }

  /* ================================================================ */
  /* 3.2 ขายสินค้าออก — แยกตามออเดอร์                                    */
  /* ================================================================ */
  function channelPicker(onPick, selected, chans) {
    return el('div', { class: 'choice-grid' }, (chans || State.channels).map(function (c) {
      return el('button', { class: 'choice' + (selected === c.channelId ? ' on' : ''), onclick: function () { onPick(c); } },
        c.name, el('small', null, c.mode === 'AUTO' ? _t('ขายตรง · เลขบิลจากระบบ') : _t('แพลตฟอร์ม · สแกนเลขออเดอร์จริง')));
    }));
  }

  function orderNoStep(pg, cfg) {
    var bar = scanBar({ title: _t('สแกนเลขออเดอร์'), placeholder: _t('สแกน / พิมพ์เลขออเดอร์ แล้วกด Enter'), onCode: cfg.onNo });
    append(pg, [
      el('div', { class: 'card' }, el('div', { class: 'small muted' }, _t('ช่องทางขาย')), el('div', { style: 'font-weight:700;font-size:18px' }, cfg.channel.name),
        el('button', { class: 'chip', style: 'margin-top:8px', onclick: cfg.changeChannel }, _t('เปลี่ยนช่องทาง'))),
      el('div', { class: 'field' }, el('div', { class: 'label' }, cfg.label || _t('เลขออเดอร์')), bar),
      el('div', { class: 'hint' }, cfg.hint || _t('ใช้หมายเลขคำสั่งซื้อของแพลตฟอร์ม ห้ามใช้หมายเลขติดตามพัสดุ'))
    ]);
    setTimeout(function () { bar.input.focus(); }, 100);
  }

  function viewSale(app, st) {
    st = st || { step: 1 };
    var pg = page(app, _t('ขายสินค้าออก'), [stepsBar(st.step, 3)]);
    if (st.step === 1) {
      var plats = platformChannels();
      append(pg, [el('div', { class: 'label' }, _t('ขั้นที่ 1 — เลือกแพลตฟอร์ม')), channelPicker(function (c) {
        replaceTop(viewSale, { step: 2, channel: c });
      }, st.channel && st.channel.channelId, plats),
      el('div', { class: 'hint' }, _t('ขายตรง (หน้าร้าน, LINE, Facebook) ใช้เมนู "ขายหน้าร้าน" ซึ่งมีราคาและบิลเงินสด'))]);
      if (!plats.length) append(pg, el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('ยังไม่มีช่องทางแพลตฟอร์มที่เปิดใช้งาน กรุณาแจ้งผู้ดูแลระบบ'))));
      return;
    }
    if (st.step === 2) {
      orderNoStep(pg, {
        channel: st.channel, label: _t('ขั้นที่ 2 — ระบุเลขออเดอร์'),
        changeChannel: function () { replaceTop(viewSale, { step: 1 }); },
        onNo: function (no) {
          busy(_t('กำลังตรวจสอบเลขออเดอร์…'));
          Api.read('order.check', { channelId: st.channel.channelId, orderNo: no }).then(function (d) {
            unbusy();
            if (d.exists) {
              beep(false);
              return sheet(function (close) {
                return [el('h2', null, _t('ออเดอร์นี้ถูกบันทึกแล้ว')),
                  el('div', { class: 'banner error' }, icon('alert'), el('div', null, I18N.srv(d.message, 'ออเดอร์เลขนี้เคยบันทึกขายไปแล้ว') + _t('\nระบบจะไม่ตัดสต๊อกซ้ำ'))),
                  el('div', { class: 'card', style: 'box-shadow:none;background:var(--bg)' }, d.order.items.map(function (i) {
                    return el('div', { class: 'row' }, el('div', { class: 'grow' }, i.name, el('div', { class: 'small muted mono' }, i.sku)), el('b', null, fmt(i.qty) + ' ' + _u(i.unit)));
                  })),
                  el('button', { class: 'btn btn-primary btn-block', onclick: function () { close(); } }, _t('สแกนออเดอร์อื่น'))];
              });
            }
            beep(true);
            replaceTop(viewSale, { step: 3, channel: st.channel, orderNo: d.orderNo });
          }).catch(showError);
        }
      });
      return;
    }
    // step 3 — สแกนสินค้าในออเดอร์
    var footerBtn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1' });
    var cart = Cart({ checkStatus: 'AVAILABLE', requireActive: true, onChange: upd, scanTitle: _t('สแกนสินค้าในออเดอร์') });
    var tracking = textField(_t('เลขพัสดุ (ถ้ามี)'), _t('กรอกแยกจากเลขออเดอร์'), {max:80});
    var note = textField(_t('หมายเหตุ (ถ้ามี)'), _t('เช่น ชื่อลูกค้า'), { max: 300 });
    function upd() { footerBtn.disabled = !cart.count(); footerBtn.textContent = cart.count() ? _t('ตรวจสอบและยืนยัน (') + cart.count() + _t(' รายการ / ') + fmt(cart.total()) + _t(' ชิ้น)') : _t('สแกนสินค้าในออเดอร์'); }
    upd();
    append(pg, [
      el('div', { class: 'card row' },
        el('div', { class: 'grow' }, el('div', { class: 'small muted' }, st.channel.name + _t(' · ขั้นที่ 3 สแกนสินค้า')),
          el('div', { class: 'mono', style: 'font-weight:700;font-size:20px;word-break:break-all' }, st.orderNo || _t('ออกเลขอัตโนมัติเมื่อยืนยัน'))),
        el('button', { class: 'chip', onclick: function () { replaceTop(viewSale, st.channel.mode === 'AUTO' ? { step: 1 } : { step: 2, channel: st.channel }); } }, _t('เปลี่ยน'))),
      tracking, cart.el, note
    ]);
    app.appendChild(el('div', { class: 'footer-bar' }, el('div', { class: 'inner' }, footerBtn)));
    footerBtn.addEventListener('click', function () {
      var over = cart.overStock();
      if (over.length) { showError({ code: 'INSUFFICIENT_STOCK', message: over.map(function (l) { return l.product.name + ' (' + l.product.sku + _t(') พร้อมขายมี ') + l.product.balance.available + _t(' แต่ใส่ ') + l.qty; }).join('\n') }); return; }
      confirmSheet({
        title: _t('ยืนยันตัดสต๊อกออเดอร์'), confirmText: _t('ยืนยันขายและตัดสต๊อก'),
        rows: [[_t('ช่องทาง'), st.channel.name], [_t('เลขออเดอร์'), st.orderNo || _t('ระบบออกให้อัตโนมัติ')], [_t('เลขพัสดุ (ถ้ามี)'),tracking.input.value.trim()||'—']],
        lines: cart.summary().map(function (l) { l.sign = '−'; return l; })
      }).then(function (ok) {
        if (!ok) return;
        var payload = { channelId: st.channel.channelId, orderNo: st.orderNo, trackingNumber:tracking.input.value.trim(), lines: cart.lines(), note: note.input.value.trim() };
        submitWrite('order.create', payload, _t('ขายออเดอร์ ') + (st.orderNo || st.channel.name)).then(function (d) {
          if (!d) return;
          var packOrder = { channelId: d.channelId, channelName: d.channelName, orderNo: d.orderNo, status: 'COMPLETED', completedAt: d.createdAt, createdBy: d.createdBy,
            items: (d.lines || []).map(function (l) { return { sku: l.sku, name: l.name, unit: l.unit, qty: l.qty }; }) };
          replaceTop(resultView, {
            title: _t('ขายสินค้าออก'), data: d, refLabel: _t('เลขออเดอร์ (') + d.channelName + ')', ref: d.orderNo, sub: _t('รหัสภายใน ') + d.internalOrderId, sign: '−',
            extra: el('button', { class: 'btn btn-outline btn-block', onclick: function () { printPacking(packOrder, false); } }, icon('printer'), _t('พิมพ์ใบรายการสินค้า (') + paperSize() + ')'),
            againText: _t('ออเดอร์ถัดไป (') + st.channel.name + ')',
            again: function () { replaceTop(viewSale, st.channel.mode === 'AUTO' ? { step: 3, channel: st.channel, orderNo: null } : { step: 2, channel: st.channel }); }
          });
        }).catch(function (e) {
          if (e.code === 'DUPLICATE_ORDER') { showError(e).then(function () { replaceTop(viewSale, { step: 2, channel: st.channel }); }); return; }
          showError(e);
        });
      });
    });
    setTimeout(function () { cart.focus(); }, 100);
  }

  /* ================================================================ */
  /* หาออเดอร์ (ใช้กับรับคืน / ยกเลิก)                                     */
  /* ================================================================ */
  function orderFinderView(app, st, cfg) {
    var pg = page(app, cfg.title, [stepsBar(st.step, 3)]);
    if (st.step === 1) {
      append(pg, [el('div', { class: 'label' }, _t('ขั้นที่ 1 — เลือกช่องทางขายเดิม')), channelPicker(function (c) { replaceTop(cfg.self, { step: 2, channel: c }); })]);
      return null;
    }
    if (st.step === 2) {
      orderNoStep(pg, {
        channel: st.channel, label: _t('ขั้นที่ 2 — สแกน/ค้นหาเลขออเดอร์เดิม'),
        hint: _t('ใช้เลขออเดอร์เดียวกับตอนขาย (ช่องทาง LINE/หน้าร้าน เช่น LINE-20261019-0001)'),
        changeChannel: function () { replaceTop(cfg.self, { step: 1 }); },
        onNo: function (no) {
          busy(_t('กำลังค้นหาออเดอร์…'));
          Api.read('order.get', { channelId: st.channel.channelId, orderNo: no }).then(function (d) {
            unbusy(); beep(true);
            replaceTop(cfg.self, { step: 3, channel: st.channel, order: d.order });
          }).catch(showError);
        }
      });
      return null;
    }
    var o = st.order;
    append(pg, el('div', { class: 'card' },
      el('div', { class: 'row' }, el('div', { class: 'grow' }, el('div', { class: 'small muted' }, o.channelName), el('div', { class: 'mono', style: 'font-weight:700;font-size:19px;word-break:break-all' }, o.orderNo)),
        el('span', { class: 'badge ' + (o.status === 'CANCELLED' ? 'c-red' : o.status === 'COMPLETED' ? 'c-green' : 'c-violet') }, ORDER_STATUS_LABEL[o.status] || o.status)),
      el('div', { class: 'small muted', style: 'margin-top:6px' }, _t('ขายเมื่อ ') + o.completedAt + _t(' โดย ') + o.createdBy + ' · ' + o.totalQty + _t(' ชิ้น'))));
    return pg;
  }

  /* 3.3 รับคืนสินค้าจากลูกค้า */
  function viewCustomerReturn(app, st) {
    st = st || { step: 1 };
    var pg = orderFinderView(app, st, { title: _t('รับคืนสินค้า'), self: viewCustomerReturn });
    if (!pg) return;
    var o = st.order;
    if (o.status === 'CANCELLED') { append(pg, el('div', { class: 'banner error' }, icon('alert'), el('div', null, _t('ออเดอร์นี้ถูกยกเลิกแล้ว ไม่สามารถรับคืนได้')))); return; }
    var picks = {};
    var footerBtn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1' });
    function total() { return Object.keys(picks).reduce(function (s, k) { return s + picks[k].qty; }, 0); }
    function upd() { var t = total(); footerBtn.disabled = !t; footerBtn.textContent = t ? _t('ตรวจสอบและยืนยันรับคืน (') + t + ')' : _t('เลือกจำนวนที่ลูกค้าคืน'); }
    append(pg, el('div', { class: 'label' }, _t('ขั้นที่ 3 — เลือกสินค้าและสภาพสินค้าที่คืน')));
    o.items.forEach(function (it) {
      picks[it.sku] = { qty: 0, condition: 'GOOD' };
      var pick = picks[it.sku];
      var qIn = el('input', { type: 'number', inputmode: 'numeric', value: 0, min: 0, max: it.returnableQty, 'aria-label': _t('จำนวนคืน') });
      function setQ(v) { v = Math.max(0, Math.min(it.returnableQty, Math.floor(Number(v) || 0))); pick.qty = v; qIn.value = v; upd(); }
      qIn.addEventListener('change', function () { setQ(qIn.value); });
      var cond = choiceGroup(COND.map(function (c) { return [c[0], c[1], c[2]]; }), 'GOOD', function (v) { pick.condition = v; });
      cond.style.gridTemplateColumns = 'repeat(3,1fr)';
      append(pg, el('div', { class: 'line' },
        el('div', { class: 'top' }, el('div', { class: 'grow' }, el('div', { class: 'name' }, it.name), el('div', { class: 'sku' }, it.sku),
          el('div', { class: 'meta' }, _t('ขาย ') + it.qty + _t(' · คืนแล้ว ') + it.returnedQty + _t(' · คืนได้อีก ') + it.returnableQty + ' ' + _u(it.unit)))),
        it.returnableQty > 0 ? [
          el('div', { class: 'row' }, el('div', { class: 'grow label' }, _t('จำนวนที่คืน')),
            el('div', { class: 'stepper' }, el('button', { onclick: function () { setQ(pick.qty - 1); } }, '−'), qIn, el('button', { onclick: function () { setQ(pick.qty + 1); } }, '+'))),
          cond] : el('div', { class: 'muted small' }, _t('คืนครบแล้ว'))));
    });
    var note = textField(_t('หมายเหตุ'), _t('เช่น เหตุผลที่ลูกค้าคืน'), { multiline: true });
    append(pg, note);
    upd();
    app.appendChild(el('div', { class: 'footer-bar' }, el('div', { class: 'inner' }, footerBtn)));
    footerBtn.addEventListener('click', function () {
      var lines = [], summary = [];
      o.items.forEach(function (it) {
        var p = picks[it.sku];
        if (p.qty > 0) {
          lines.push({ sku: it.sku, qty: p.qty, condition: p.condition });
          var cl = COND.filter(function (c) { return c[0] === p.condition; })[0];
          summary.push({ sku: it.sku, name: it.name, unit: it.unit, qty: p.qty, sign: '+', extra: cl[1] + ' → ' + cl[2] });
        }
      });
      confirmSheet({ title: _t('ยืนยันรับคืนสินค้า'), rows: [[_t('ช่องทาง'), o.channelName], [_t('เลขออเดอร์'), o.orderNo]], lines: summary }).then(function (ok) {
        if (!ok) return;
        submitWrite('return.customer', { channelId: o.channelId, orderNo: o.orderNo, lines: lines, note: note.input.value.trim() }, _t('รับคืนออเดอร์ ') + o.orderNo).then(function (d) {
          if (!d) return;
          replaceTop(resultView, { title: _t('รับคืนสินค้า'), data: d, refLabel: _t('เลขเอกสารรับคืน'), ref: d.docNo, sub: _t('ออเดอร์ ', 'one') + d.orderNo, sign: '+', againText: _t('รับคืนออเดอร์อื่น'), again: function () { replaceTop(viewCustomerReturn, { step: 2, channel: st.channel }); } });
        }).catch(showError);
      });
    });
  }

  /* ยกเลิกออเดอร์ */
  function viewCancel(app, st) {
    st = st || { step: 1 };
    var pg = orderFinderView(app, st, { title: _t('ยกเลิกออเดอร์'), self: viewCancel });
    if (!pg) return;
    var o = st.order;
    append(pg, el('div', { class: 'card' }, el('h3', null, _t('สินค้าในออเดอร์')), o.items.map(function (i) {
      return el('div', { class: 'row', style: 'padding:6px 0' }, el('div', { class: 'grow' }, i.name, el('div', { class: 'small muted mono' }, i.sku)),
        el('div', { class: 'right' }, el('b', null, fmt(i.qty) + ' ' + _u(i.unit)), i.returnedQty ? el('div', { class: 'small muted' }, _t('คืนแล้ว ') + i.returnedQty) : null));
    })));
    if (o.status === 'CANCELLED') { append(pg, el('div', { class: 'banner error' }, icon('alert'), el('div', null, _t('ยกเลิกไปแล้วเมื่อ ') + o.cancelledAt + ' (' + I18N.d(o.cancelReason) + ')'))); return; }
    var reason = selectField(_t('เหตุผลการยกเลิก'), list(State.settings.CANCEL_REASONS));
    var note = textField(_t('หมายเหตุ'), '', { multiline: true });
    append(pg, [el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('ระบบจะคืนสต๊อกเข้ายอดพร้อมขายเฉพาะจำนวนที่ยังไม่ได้รับคืน และเก็บประวัติเดิมไว้ทั้งหมด'))), reason, note]);
    var btn = el('button', { class: 'btn btn-danger btn-lg', style: 'flex:1' }, _t('ยกเลิกออเดอร์นี้'));
    app.appendChild(el('div', { class: 'footer-bar' }, el('div', { class: 'inner' }, btn)));
    btn.addEventListener('click', function () {
      if (/^อื่น/.test(reason.input.value) && !note.input.value.trim()) { showError({ message: _t('เลือก "อื่น ๆ" กรุณาระบุหมายเหตุ') }); return; }
      confirmSheet({ title: _t('ยืนยันยกเลิกออเดอร์'), danger: true, confirmText: _t('ยืนยันยกเลิกและคืนสต๊อก'),
        rows: [[_t('ช่องทาง'), o.channelName], [_t('เลขออเดอร์'), o.orderNo], [_t('เหตุผล'), reason.input.value]],
        lines: o.items.filter(function (i) { return i.returnableQty > 0; }).map(function (i) { return { sku: i.sku, name: i.name, unit: i.unit, qty: i.returnableQty, sign: '+' }; })
      }).then(function (ok) {
        if (!ok) return;
        submitWrite('order.cancel', { channelId: o.channelId, orderNo: o.orderNo, reason: reason.input.value, note: note.input.value.trim() }, _t('ยกเลิกออเดอร์ ') + o.orderNo).then(function (d) {
          if (!d) return;
          replaceTop(resultView, { title: _t('ยกเลิกออเดอร์'), data: d, refLabel: _t('เลขออเดอร์'), ref: d.orderNo, sign: '+' });
        }).catch(showError);
      });
    });
  }

  /* ================================================================ */
  /* 3.6 เช็กสต๊อก                                                      */
  /* ================================================================ */
  function viewCheck(app, st) {
    st = st || {};
    var holder = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    function show(p) {
      clear(holder);
      var hist = el('div', { class: 'card' }, el('h3', null, _t('ประวัติล่าสุด')), el('div', { class: 'empty' }, el('div', { class: 'spinner', style: 'margin:0 auto' })));
      var actions = el('div', { class: 'row', style: 'flex-wrap:wrap' },
        State.perms.write && p.balance.inspection > 0 ? el('button', { class: 'btn btn-outline', onclick: function () { go(viewInspect, { product: p }); } }, icon('shield'), _t('ผลตรวจสอบ')) : null,
        State.perms.write ? el('button', { class: 'btn btn-outline', onclick: function () { go(viewCount, { product: p }); } }, icon('clip'), _t('ตรวจนับ')) : null,
        State.perms.write ? el('button', { class: 'btn btn-outline', onclick: function () { productForm(p, false).then(function (np) { if (np) show(np); }); } }, _t('แก้ไขสินค้า')) : null);
      append(holder, [productCard(p, el('div', { style: 'margin-top:12px' }, actions)), hist]);
      Api.read('product.history', { sku: p.sku, limit: 30 }).then(function (d) {
        var body = d.items.length ? d.items.map(txRow) : el('div', { class: 'empty' }, _t('ยังไม่มีการเคลื่อนไหว'));
        clear(hist); append(hist, [el('h3', null, _t('ประวัติล่าสุด (') + d.items.length + ')'), body]);
      }).catch(function (e) { clear(hist); append(hist, el('div', { class: 'err-text' }, e.message)); });
    }
    function lookup(code) {
      busy(_t('กำลังค้นหา…'));
      productCache = {};
      lookupProduct(code).then(function (p) {
        unbusy();
        if (p.notFound) return notFoundSheet(p.sku).then(function (np) { if (np) show(np); });
        beep(true); show(p);
      }).catch(showError);
    }
    var bar = scanBar({ title: _t('สแกนเพื่อเช็กสต๊อก'), onCode: lookup, search: function () { productPicker().then(function (p) { if (p) lookup(p.sku); }); } });
    page(app, _t('เช็กสต๊อก'), [bar, holder]);
    append(holder, el('div', { class: 'empty' }, _t('สแกนบาร์โค้ดหรือค้นหาจากชื่อสินค้า')));
    if (st.sku) lookup(st.sku); else setTimeout(function () { bar.input.focus(); }, 100);
  }

  /* ================================================================ */
  /* 3.7 ตรวจนับและปรับยอด                                              */
  /* ================================================================ */
  function viewCount(app, st) {
    st = st || {};
    var holder = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    var footerBtn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1', disabled: true }, _t('สแกนสินค้าที่จะตรวจนับ'));
    var cur = null;
    function show(p) {
      cur = { product: p, status: 'AVAILABLE' };
      clear(holder);
      var sysEl = el('div', { style: 'font-size:28px;font-weight:700' });
      var diffEl = el('div', { style: 'font-size:28px;font-weight:700' });
      var counted = el('input', { class: 'input', type: 'number', inputmode: 'numeric', min: 0, placeholder: _t('จำนวนที่นับได้จริง'), style: 'font-size:26px;text-align:center;font-weight:700;min-height:64px' });
      var reason = selectField(_t('เหตุผล'), list(State.settings.ADJUST_REASONS));
      var note = textField(_t('หมายเหตุ'), '', { multiline: true });
      function sys() { return cur.status === 'INSPECTION' ? p.balance.inspection : p.balance.available; }
      function upd() {
        sysEl.textContent = fmt(sys());
        var v = counted.value === '' ? null : Number(counted.value);
        if (v == null || v < 0 || Math.floor(v) !== v) { diffEl.textContent = '–'; diffEl.style.color = ''; footerBtn.disabled = true; footerBtn.textContent = _t('กรอกจำนวนที่นับได้'); return; }
        var d = v - sys();
        diffEl.textContent = (d > 0 ? '+' : '') + fmt(d);
        diffEl.style.color = d === 0 ? 'var(--brand-dark)' : d > 0 ? 'var(--info)' : 'var(--danger)';
        footerBtn.disabled = false;
        footerBtn.textContent = d === 0 ? _t('บันทึกผล (ยอดตรง)') : _t('ตรวจสอบและยืนยันปรับยอด');
      }
      counted.addEventListener('input', upd);
      var stPick = choiceGroup([['AVAILABLE', _t('นับยอดพร้อมขาย')], ['INSPECTION', _t('นับยอดรอตรวจสอบ')]], 'AVAILABLE', function (v) { cur.status = v; upd(); });
      append(holder, [productCard(p), el('div', { class: 'field' }, el('div', { class: 'label' }, _t('ตรวจนับสถานะ')), stPick),
        el('div', { class: 'card' }, el('div', { class: 'row' },
          el('div', { class: 'grow' }, el('div', { class: 'small muted' }, _t('ยอดในระบบ')), sysEl),
          el('div', { class: 'grow right' }, el('div', { class: 'small muted' }, _t('ส่วนต่าง')), diffEl))),
        el('div', { class: 'field' }, el('label', null, _t('จำนวนที่นับได้จริง (') + _u(p.unit) + ')'), counted), reason, note]);
      cur.counted = counted; cur.reason = reason; cur.note = note; cur.sys = sys;
      upd();
      setTimeout(function () { counted.focus(); }, 100);
    }
    function lookup(code) {
      busy(_t('กำลังโหลดยอด…')); productCache = {};
      lookupProduct(code).then(function (p) {
        unbusy();
        if (p.notFound) return notFoundSheet(p.sku).then(function (np) { if (np) show(np); });
        beep(true); show(p);
      }).catch(showError);
    }
    footerBtn.addEventListener('click', function () {
      if (!cur) return;
      var p = cur.product, v = Number(cur.counted.value), sys = cur.sys(), d = v - sys;
      if (/^อื่น/.test(cur.reason.input.value) && !cur.note.input.value.trim()) { showError({ message: _t('เลือก "อื่น ๆ" กรุณาระบุหมายเหตุ') }); return; }
      confirmSheet({ title: _t('ยืนยันผลตรวจนับ'), confirmText: d === 0 ? _t('บันทึกผลตรวจนับ') : _t('ยืนยันปรับยอด'), danger: d < 0,
        rows: [[_t('สินค้า'), p.name], ['SKU', p.sku], [_t('สถานะ'), STATUS_LABEL[cur.status]], [_t('ยอดในระบบ'), fmt(sys)], [_t('นับได้จริง'), fmt(v)], [_t('ส่วนต่าง'), (d > 0 ? '+' : '') + fmt(d)], [_t('เหตุผล'), cur.reason.input.value]]
      }).then(function (ok) {
        if (!ok) return;
        submitWrite('adjust', { sku: p.sku, status: cur.status, expectedQty: sys, countedQty: v, reason: cur.reason.input.value, note: cur.note.input.value.trim() }, _t('ตรวจนับ ') + p.sku).then(function (data) {
          if (!data) return;
          replaceTop(resultView, { title: _t('ตรวจนับสินค้า'), data: data, refLabel: _t('เลขเอกสาร'), ref: data.docNo, sign: data.diff > 0 ? '+' : '', againText: _t('ตรวจนับสินค้าถัดไป'), again: function () { replaceTop(viewCount); } });
        }).catch(function (e) {
          showError(e).then(function () { if (e.code === 'STALE_BALANCE') lookup(p.sku); });
        });
      });
    });
    var bar = scanBar({ title: _t('สแกนสินค้าที่จะตรวจนับ'), onCode: lookup, search: function () { productPicker().then(function (p) { if (p) lookup(p.sku); }); } });
    page(app, _t('ตรวจนับสินค้า'), [bar, holder], footerBtn);
    if (st.product) lookup(st.product.sku); else setTimeout(function () { bar.input.focus(); }, 100);
  }

  /* ================================================================ */
  /* ผลตรวจสอบ: ย้ายของรอตรวจสอบ → พร้อมขาย / ตัดเสีย                    */
  /* ================================================================ */
  function viewInspect(app, st) {
    st = st || {};
    var holder = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    var footerBtn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1', disabled: true }, _t('สแกนสินค้าที่ตรวจแล้ว'));
    var cur = null;
    function show(p) {
      clear(holder);
      if (p.balance.inspection <= 0) {
        cur = null; footerBtn.disabled = true;
        append(holder, [productCard(p), el('div', { class: 'banner info' }, icon('alert'), el('div', null, _t('สินค้านี้ไม่มียอดรอตรวจสอบ')))]);
        return;
      }
      cur = { product: p, target: 'TO_AVAILABLE' };
      var qty = el('input', { class: 'input', type: 'number', inputmode: 'numeric', min: 1, max: p.balance.inspection, value: p.balance.inspection, style: 'font-size:24px;text-align:center;font-weight:700' });
      var reasonF = selectField(_t('เหตุผลการตัดเสีย'), list(State.settings.WRITE_OFF_REASONS));
      reasonF.classList.add('hidden');
      var note = textField(_t('หมายเหตุ'), '', { multiline: true });
      var pick = choiceGroup([['TO_AVAILABLE', _t('ตรวจผ่าน'), _t('ย้ายเข้ายอดพร้อมขาย')], ['TO_WRITE_OFF', _t('ตรวจไม่ผ่าน'), _t('ตัดเสีย')]], 'TO_AVAILABLE', function (v) {
        cur.target = v; reasonF.classList.toggle('hidden', v !== 'TO_WRITE_OFF');
        footerBtn.className = 'btn btn-lg ' + (v === 'TO_WRITE_OFF' ? 'btn-danger' : 'btn-primary');
      });
      cur.qty = qty; cur.reason = reasonF; cur.note = note;
      footerBtn.disabled = false; footerBtn.textContent = _t('ตรวจสอบและยืนยัน');
      append(holder, [productCard(p), el('div', { class: 'field' }, el('div', { class: 'label' }, _t('ผลการตรวจสอบ')), pick),
        el('div', { class: 'field' }, el('label', null, _t('จำนวน (รอตรวจสอบมี ') + p.balance.inspection + ' ' + _u(p.unit) + ')'), qty), reasonF, note]);
    }
    function lookup(code) {
      busy(_t('กำลังโหลด…')); productCache = {};
      lookupProduct(code).then(function (p) { unbusy(); if (p.notFound) return notFoundSheet(p.sku); beep(true); show(p); }).catch(showError);
    }
    footerBtn.addEventListener('click', function () {
      if (!cur) return;
      var p = cur.product, q = Number(cur.qty.value);
      if (!q || q < 1 || Math.floor(q) !== q || q > p.balance.inspection) { showError({ message: _t('จำนวนต้องอยู่ระหว่าง 1 ถึง ') + p.balance.inspection }); return; }
      var toAv = cur.target === 'TO_AVAILABLE';
      confirmSheet({ title: toAv ? _t('ยืนยันย้ายเข้ายอดพร้อมขาย') : _t('ยืนยันตัดเสียจากยอดรอตรวจสอบ'), danger: !toAv,
        rows: [[_t('สินค้า'), p.name], ['SKU', p.sku], [_t('จำนวน'), fmt(q) + ' ' + _u(p.unit)], [_t('ผล'), toAv ? _t('ตรวจผ่าน → พร้อมขาย') : _t('ตรวจไม่ผ่าน → ตัดเสีย (') + I18N.d(cur.reason.input.value) + ')']]
      }).then(function (ok) {
        if (!ok) return;
        submitWrite('transfer', { sku: p.sku, qty: q, target: cur.target, reason: toAv ? '' : cur.reason.input.value, note: cur.note.input.value.trim() }, _t('ผลตรวจสอบ ') + p.sku).then(function (d) {
          if (!d) return;
          replaceTop(resultView, { title: _t('ผลตรวจสอบ'), data: d, refLabel: _t('เลขเอกสาร'), ref: d.docNo, againText: _t('ตรวจสินค้าถัดไป'), again: function () { replaceTop(viewInspect); } });
        }).catch(showError);
      });
    });
    var bar = scanBar({ title: _t('สแกนสินค้าที่ตรวจแล้ว'), onCode: lookup, search: function () { productPicker().then(function (p) { if (p) lookup(p.sku); }); } });
    page(app, _t('ผลตรวจสอบสินค้า'), [el('div', { class: 'hint' }, _t('สำหรับสินค้าที่อยู่ในยอด "รอตรวจสอบ" (เช่น ของคืนที่ชำรุด) เมื่อตรวจแล้วให้บันทึกผลที่นี่')), bar, holder], footerBtn);
    if (st.product) lookup(st.product.sku); else setTimeout(function () { bar.input.focus(); }, 100);
  }

  /* ================================================================ */
  /* ประวัติรายการ                                                       */
  /* ================================================================ */
  function viewHistory(app) {
    var from = el('input', { class: 'input', type: 'date', value: todayStr(6) });
    var to = el('input', { class: 'input', type: 'date', value: todayStr(0) });
    var type = selectField(_t('ประเภท'), [['', _t('ทั้งหมด')]].concat(Object.keys(TX_LABEL).map(function (k) { return [k, TX_LABEL[k]]; })));
    var ch = selectField(_t('ช่องทางขาย'), [['', _t('ทั้งหมด')]].concat(State.channels.map(function (c) { return [c.channelId, c.name]; })));
    var staff = selectField(_t('พนักงาน'), [['', _t('ทั้งหมด')]]);
    var sku = el('input', { class: 'input mono', placeholder: 'SKU', autocapitalize: 'characters' });
    var ord = el('input', { class: 'input mono', placeholder: _t('เลขออเดอร์'), autocapitalize: 'characters' });
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    Api.read('users.options', {}).then(function (d) { d.users.forEach(function (u) { append(staff.input, el('option', { value: u.id }, u.name)); }); }).catch(function () { });
    function run() {
      clear(out); append(out, el('div', { class: 'empty' }, el('div', { class: 'spinner', style: 'margin:0 auto' })));
      Api.read('history.search', { dateFrom: from.value, dateTo: to.value, type: type.input.value, channelId: ch.input.value, userId: staff.input.value, sku: sku.value.trim(), orderNo: ord.value.trim() }).then(function (d) {
        clear(out);
        append(out, el('div', { class: 'kpis' },
          el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmt(d.matched)), el('div', { class: 'k' }, _t('รายการที่พบ'))),
          el('div', { class: 'kpi' }, el('div', { class: 'v', style: 'font-size:18px' }, '+' + fmt(d.sumIn) + ' / −' + fmt(d.sumOut)), el('div', { class: 'k' }, _t('รวมเข้า / ออก')))));
        append(out, el('div', { class: 'card' }, d.items.length ? d.items.map(txRow) : el('div', { class: 'empty' }, _t('ไม่พบรายการ')),
          d.truncated ? el('div', { class: 'hint' }, _t('แสดง ') + d.items.length + _t(' รายการล่าสุด — ใช้ตัวกรองเพื่อจำกัดผล')) : null));
      }).catch(function (e) { clear(out); append(out, el('div', { class: 'banner error' }, icon('alert'), el('div', null, e.message))); });
    }
    page(app, _t('ประวัติรายการ'), [
      el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:10px' },
        el('div', { class: 'row' }, el('div', { class: 'field grow' }, el('label', null, _t('ตั้งแต่')), from), el('div', { class: 'field grow' }, el('label', null, _t('ถึง')), to)),
        el('div', { class: 'row' }, el('div', { class: 'grow' }, type), el('div', { class: 'grow' }, ch)),
        staff,
        el('div', { class: 'row' }, el('div', { class: 'grow' }, sku), el('div', { class: 'grow' }, ord)),
        el('button', { class: 'btn btn-primary btn-block', onclick: run }, icon('search'), _t('ค้นหา'))),
      out
    ]);
    run();
  }

  /* ================================================================ */
  /* Dashboard                                                          */
  /* ================================================================ */
  function makeMonthTotals(year, records, expenses, legacy) {
    var byMonth = {};
    for (var m = 1; m <= 12; m++) byMonth[year + '-' + ('0' + m).slice(-2)] = { sales: 0, income: 0, fees: 0, orders: 0, expense: 0, netExpense: 0, expenseEntries: 0 };
    (records || []).forEach(function (r) { var k = String(r.receivedDate || '').slice(0, 7); if (byMonth[k]) {
      byMonth[k].sales += Number(r.salePrice) || 0; byMonth[k].income += Number(r.receivedAmount) || 0;
      byMonth[k].fees += Number(r.feeAmount) || 0; byMonth[k].orders++;
    } });
    (expenses || []).forEach(function (e) { var k = String(e.date || '').slice(0, 7); if (byMonth[k]) byMonth[k].expense += Number(e.amount) || 0; });
    (expenses || []).forEach(function (e) { var k = String(e.date || '').slice(0, 7); if (byMonth[k]) {
      byMonth[k].expenseEntries++; if (String(e.category || '').toLowerCase() !== 'shopee fees') byMonth[k].netExpense += Number(e.amount) || 0;
    } });
    (legacy || []).forEach(function (r) {
      var k = String(r.month || '').slice(0, 7), amount = Number(r.amount) || 0, count = Number(r.count) || 0;
      if (!byMonth[k]) return;
      if (r.kind === 'income' && r.category === 'Actual Received') { byMonth[k].income += amount; byMonth[k].orders += count; }
      else if (r.kind === 'income' && r.category === 'Net Sales') byMonth[k].sales += amount;
      else if (r.kind === 'expense') {
        byMonth[k].expense += amount; byMonth[k].expenseEntries += count;
        if (String(r.category || '').toLowerCase() === 'shopee fees') byMonth[k].fees += amount;
        else byMonth[k].netExpense += amount;
      }
    });
    var total = Object.keys(byMonth).reduce(function (s, k) { ['sales', 'income', 'fees', 'orders', 'expense', 'netExpense', 'expenseEntries'].forEach(function (x) { s[x] += byMonth[k][x]; }); return s; }, { sales: 0, income: 0, fees: 0, orders: 0, expense: 0, netExpense: 0, expenseEntries: 0 });
    var byChannel = {}, byCategory = {};
    (records || []).forEach(function (r) { var key = r.channelName || r.channelId || _t('ไม่ระบุช่องทาง'); if (!byChannel[key]) byChannel[key] = { orders: 0, sales: 0, income: 0, fees: 0 };
      byChannel[key].orders++; byChannel[key].sales += Number(r.salePrice) || 0; byChannel[key].income += Number(r.receivedAmount) || 0; byChannel[key].fees += Number(r.feeAmount) || 0;
    });
    (expenses || []).forEach(function (e) { var key = e.category || _t('ไม่ระบุหมวดหมู่'); if (!byCategory[key]) byCategory[key] = { count: 0, amount: 0 };
      byCategory[key].count++; byCategory[key].amount += Number(e.amount) || 0;
    });
    (legacy || []).forEach(function (r) {
      if (r.kind !== 'expense') return;
      var key = r.category || _t('ไม่ระบุหมวดหมู่'); if (!byCategory[key]) byCategory[key] = { count: 0, amount: 0 };
      byCategory[key].count += Number(r.count) || 0; byCategory[key].amount += Number(r.amount) || 0;
    });
    var legacyChannel = { orders: 0, sales: 0, income: 0, fees: 0 };
    (legacy || []).forEach(function (r) {
      if(r.channelName){
        var c=byChannel[r.channelName]||(byChannel[r.channelName]={orders:0,sales:0,income:0,fees:0});
        if(r.kind==='income'&&r.category==='Actual Received'){c.income+=Number(r.amount)||0;c.orders+=Number(r.count)||0;}
        else if(r.kind==='income'&&r.category==='Net Sales')c.sales+=Number(r.amount)||0;
        else if(r.kind==='expense'&&String(r.category||'').toLowerCase()==='shopee fees')c.fees+=Number(r.amount)||0;
        return;
      }
      if (r.kind === 'income' && r.category === 'Actual Received') { legacyChannel.orders += Number(r.count) || 0; legacyChannel.income += Number(r.amount) || 0; }
      else if (r.kind === 'income' && r.category === 'Net Sales') legacyChannel.sales += Number(r.amount) || 0;
      else if (r.kind === 'expense' && String(r.category || '').toLowerCase() === 'shopee fees') legacyChannel.fees += Number(r.amount) || 0;
    });
    if (legacyChannel.orders || legacyChannel.income || legacyChannel.sales || legacyChannel.fees) byChannel[_t('ยอดย้อนหลัง (ไม่แยกช่องทาง)')] = legacyChannel;
    return { byMonth: byMonth, total: total, byChannel: byChannel, byCategory: byCategory };
  }

  function viewDashboard(app) {
    var loadVersion = 0;
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:14px' });
    var from = el('input', { class: 'input', type: 'date', value: todayStr(6) });
    var to = el('input', { class: 'input', type: 'date', value: todayStr(0) });
    var chartType = el('select', { class: 'input' },
      el('option', { value: 'bar' }, _t('กราฟแท่ง')),
      el('option', { value: 'pie' }, _t('กราฟวงกลม')));
    var rangeError = el('div', { class: 'err-text' });
    function load() {
      if (!from.value || !to.value || from.value > to.value) {
        rangeError.textContent = _t('กรุณาเลือกช่วงวันที่ให้ถูกต้อง');
        return;
      }
      rangeError.textContent = '';
      var requestVersion=++loadVersion, selectedFrom=from.value, selectedTo=to.value;
      clear(out); append(out, el('div', { class: 'empty' }, el('div', { class: 'spinner', style: 'margin:0 auto' })));
      var year = todayStr(0).slice(0, 4);
      var financePromise = State.user && State.user.role === 'ADMIN'
        ? Promise.all([
          supabaseAction('finance.records', { dateFrom: year + '-01-01', dateTo: year + '-12-31', limit: 500 }),
          supabaseAction('finance.expenses.list', { dateFrom: year + '-01-01', dateTo: year + '-12-31' }),
          supabaseAction('finance.legacy.monthly', { year: year })
        ]).then(function (x) { return { records: x[0], expenses: x[1], legacy: x[2] }; }).catch(function (e) { return { error: e }; })
        : Promise.resolve(null);
      Promise.all([
        Api.read('dashboard', { dateFrom: selectedFrom, dateTo: selectedTo }),
        Api.read('history.search', { dateFrom: selectedFrom, dateTo: selectedTo, limit: 500 }),
        financePromise
      ]).then(function (result) {
        if(requestVersion!==loadVersion)return;
        var d = result[0], h = result[1], finance = result[2];
        clear(out);
        var t = d.todayStats, tot = d.totals;
        var sales=d.productSales;
        function kpi(v, k, c) { return el('div', { class: 'kpi' }, el('div', { class: 'v', style: c ? 'color:' + c : '' }, fmt(v)), el('div', { class: 'k' }, k)); }
        var typeNames = { IN: _t('รับเข้า'), OUT: _t('ขายออก'), RETURN: _t('รับคืน'), SUPPLIER_RETURN: _t('ส่งคืนซัพพลายเออร์'), WRITE_OFF: _t('ตัดเสีย'), ADJUST: _t('ปรับยอด'), TRANSFER: _t('ย้ายสถานะ'), CANCEL: _t('ยกเลิกออเดอร์') };
        var chartColors = ['#247c67', '#e27153', '#5492c5', '#d7a647', '#9167b7', '#6b7b8c', '#35a1a0', '#cf6b9d'];
        var grouped = {};
        h.items.forEach(function (x) { var k = x.type || 'OTHER'; grouped[k] = (grouped[k] || 0) + Math.abs(Number(x.qty) || 0); });
        var chartItems = Object.keys(grouped).map(function (k) { return { key: k, name: typeNames[k] || k, value: grouped[k] }; }).sort(function (a, b) { return b.value - a.value; });
        var maxQ = Math.max.apply(null, chartItems.map(function (x) { return x.value; }).concat([1]));
        var totalQ = chartItems.reduce(function (s, x) { return s + x.value; }, 0);
        var chartBody;
        if (!chartItems.length) chartBody = el('div', { class: 'empty' }, _t('ไม่มีความเคลื่อนไหวในช่วงวันที่เลือก'));
        else if (chartType.value === 'pie') {
          var cursor = 0, slices = [];
          chartItems.forEach(function (x, i) { var start = cursor; cursor += x.value / totalQ * 100; slices.push(chartColors[i % chartColors.length] + ' ' + start.toFixed(2) + '% ' + cursor.toFixed(2) + '%'); });
          chartBody = el('div', { style: 'display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding:10px 0' },
            el('div', { role: 'img', 'aria-label': _t('สัดส่วนความเคลื่อนไหว'), style: 'width:156px;height:156px;flex:0 0 156px;border-radius:50%;background:conic-gradient(' + slices.join(',') + ')' }),
            el('div', { style: 'display:flex;flex-direction:column;gap:7px' }, chartItems.map(function (x, i) { return el('div', { class: 'row small' }, el('i', { style: 'width:10px;height:10px;border-radius:50%;background:' + chartColors[i % chartColors.length] }), el('span', { class: 'grow' }, x.name), el('b', null, fmt(x.value)), el('span', { class: 'muted' }, (x.value / totalQ * 100).toFixed(1) + '%')); })));
        } else {
          chartBody = chartItems.map(function (x, i) { return el('div', { style: 'display:grid;grid-template-columns:minmax(90px,1fr) 3fr auto;align-items:center;gap:8px;margin:8px 0' },
            el('span', { class: 'small' }, x.name), el('span', { style: 'height:12px;background:var(--line);border-radius:8px;overflow:hidden' }, el('i', { style: 'display:block;height:100%;width:' + Math.max(2, Math.round(x.value / maxQ * 100)) + '%;background:' + chartColors[i % chartColors.length] })), el('b', { class: 'small right' }, fmt(x.value))); });
        }
        append(out, [
          el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:10px' },
            el('div', { class: 'section-title', style: 'margin:0' }, _t('เลือกช่วงเวลาและรูปแบบกราฟ')),
            el('div', { class: 'row' }, el('div', { class: 'field grow' }, el('label', null, _t('ตั้งแต่')), from), el('div', { class: 'field grow' }, el('label', null, _t('ถึง')), to)),
            el('div', { class: 'row' }, el('div', { class: 'field grow' }, el('label', null, _t('รูปแบบกราฟ')), chartType), el('button', { class: 'btn btn-primary', onclick: load }, icon('search'), _t('แสดงผล'))), rangeError,
            null),
          el('div', { class: 'section-title' }, _t('ภาพรวมสต๊อก')),
          el('div', { class: 'kpis' }, kpi(tot.skuCount, _t('SKU ที่ใช้งาน')), kpi(tot.available, _t('สินค้าพร้อมขาย'), 'var(--brand-dark)'), kpi(tot.inspection, _t('สินค้ารอตรวจสอบ'), 'var(--warn)'), kpi(d.lowStockCount, _t('SKU ใกล้หมด'), d.lowStockCount ? 'var(--danger)' : '')),
          el('div', { class: 'section-title' }, _t('วันนี้ ') + d.today),
          el('div', { class: 'kpis' }, kpi(t.ordersToday, _t('ออเดอร์', 'kpi')), kpi(t.soldToday, _t('ชิ้นที่ขายออก')), kpi(t.inToday, _t('ชิ้นที่รับเข้า')), kpi(t.returnToday, _t('ชิ้นที่รับคืน')), kpi(t.writeOffToday, _t('ชิ้นที่ตัดเสีย')), kpi(t.cancelToday, _t('ชิ้นคืนจากยกเลิก'))),
          el('div', { class: 'card product-sales-card' }, el('h3',null,_t('จำนวนขายแยกตามสินค้า')),
            el('div',{class:'small muted'},selectedFrom+' — '+selectedTo),
            sales ? el('div',{class:'kpis'},kpi(sales.totals.sold,_t('จำนวนขายออกทั้งหมด (หน่วย)')),kpi(sales.items.length,_t('สินค้าที่มีรายการ (SKU)')),kpi(sales.totals.net,_t('จำนวนขายสุทธิ (หน่วย)'))) : null,
            sales && sales.items.length ? el('div',{class:'annual-table-scroll'},el('table',{class:'doc-table annual-report-table product-sales-table'},
              el('thead',null,el('tr',null,[_t('สินค้า'),_t('ขายออก'),_t('ยกเลิก'),_t('ลูกค้าคืน'),_t('ขายสุทธิ')].map(function(label,i){return el('th',{class:i?'num':''},label);}))),
              el('tbody',null,sales.items.map(function(r){return el('tr',null,
                el('td',null,el('div',null,r.name),el('div',{class:'small muted mono'},r.sku+' · '+_u(r.unit))),
                [r.sold,r.cancelled,r.returned,r.net].map(function(q){return el('td',{class:'num'},fmt(q));}));}))))
              : el('div',{class:'empty'},_t('ไม่มีรายการขาย ยกเลิก หรือคืนสินค้าในช่วงวันที่เลือก')),
            el('div',{class:'small muted'},_t('ขายสุทธิ = ขายออก − ยกเลิก − ลูกค้าคืน โดยนับวันที่เกิดแต่ละรายการตามเวลาไทย จึงอาจติดลบหากคืนสินค้าที่ขายก่อนช่วงนี้')),
            el('div',{class:'small muted'},_t('นับจากรายการสินค้าใน WMS ไม่รวมยอดย้อนหลังที่นำเข้าเฉพาะจำนวนเงิน'))),
          el('div', { class: 'card' }, el('h3', null, _t('ความเคลื่อนไหวตามประเภท')), el('div', { class: 'small muted' }, selectedFrom + ' — ' + selectedTo + (h.truncated ? _t(' · แสดงรายการล่าสุด 500 รายการ') : '')), chartBody,
            el('div', { class: 'small muted' }, _t('กราฟนับจำนวนชิ้นแบบค่าสัมบูรณ์ตามประเภทธุรกรรม'))),
          el('div', { class: 'card' }, el('h3', null, _t('สินค้าใกล้หมด')),
            d.lowStock.length ? d.lowStock.map(function (l) {
              return el('button', { class: 'row', style: 'width:100%;border:0;background:none;padding:8px 0;border-bottom:1px solid var(--line);text-align:left;cursor:pointer', onclick: function () { go(viewCheck, { sku: l.sku }); } },
                el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, l.name), el('div', { class: 'small muted mono' }, l.sku)),
                el('div', { class: 'right' }, el('b', { style: 'color:var(--danger)' }, fmt(l.available) + ' ' + _u(l.unit)), el('div', { class: 'small muted' }, _t('แจ้งเตือนที่ ') + fmt(l.minStock))));
            }) : el('div', { class: 'empty' }, _t('ไม่มีสินค้าใกล้หมด'))),
          el('div', { class: 'card' }, el('h3', null, _t('ความเคลื่อนไหวล่าสุด')), d.recent.length ? d.recent.map(txRow) : el('div', { class: 'empty' }, _t('ยังไม่มีรายการ')))
        ]);
        if (finance && !finance.error) {
          var annual = makeMonthTotals(year, finance.records.items, finance.expenses.items, finance.legacy.items);
          function moneyKpi(value, label, color) { return el('div', { class: 'kpi' }, el('div', { class: 'v', style: color ? 'color:' + color : '' }, money(value)), el('div', { class: 'k' }, label)); }
          append(out, el('div', { class: 'card' }, el('h3', null, _t('สรุปรายปี') + ' · ' + year),
            el('div', { class: 'kpis' },
              moneyKpi(annual.total.income, _t('รวมรายรับ')),
              moneyKpi(annual.total.expense, _t('รวมรายจ่าย'), 'var(--danger)'),
              moneyKpi(annual.total.income - annual.total.netExpense, _t('คงเหลือสุทธิ'))),
            el('div', { class: 'small muted' }, _t('รายรับย้อนหลังมาจากยอดรวมรายเดือน ส่วนรายจ่ายมาจากยอดย้อนหลังและรายการที่บันทึกไว้ ค่าธรรมเนียม Shopee แสดงแยกเพราะหักจากยอดรับจริงแล้ว')),
            finance.records.truncated ? el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('รายรับมีเกิน 500 รายการ แสดงยอดไม่ครบ กรุณาจำกัดช่วงรายงานก่อนสรุป'))) : null,
            el('button', { class: 'btn btn-outline btn-block', onclick: function () { go(viewAnnualSummary, { year: year }); } }, icon('chart'), _t('ดูรายเดือนทั้งปี'))));
        } else if (finance && finance.error) {
          append(out, el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('โหลดสรุปรายเดือนหรือรายการค่าใช้จ่ายไม่ได้: ') + finance.error.message)));
        }
      }).catch(function (e) { if(requestVersion!==loadVersion)return;clear(out); append(out, el('div', { class: 'banner error' }, icon('alert'), el('div', null, e.message))); });
    }
    page(app, _t('แดชบอร์ด'), out, null, el('button', { class: 'icon-btn', 'aria-label': _t('รีเฟรช'), onclick: load }, icon('refresh')));
    load();
  }

  function viewAnnualSummary(app, st) {
    st = st || {};
    var year = el('input', { class: 'input', type: 'number', min: 2000, max: 2100, step: 1, value: st.year || todayStr(0).slice(0, 4) });
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    var err = el('div', { class: 'err-text' });
    function load() {
      var y = String(year.value || '').trim();
      if (!/^\d{4}$/.test(y) || Number(y) < 2000 || Number(y) > 2100) { err.textContent = _t('กรุณาระบุปี ค.ศ. 4 หลัก'); return; }
      err.textContent = ''; clear(out); append(out, loadingBox());
      var dateFrom = y + '-01-01', dateTo = y + '-12-31';
      Promise.all([
        supabaseAction('finance.records', { dateFrom: dateFrom, dateTo: dateTo, limit: 500 }),
        supabaseAction('finance.expenses.list', { dateFrom: dateFrom, dateTo: dateTo }),
        supabaseAction('finance.legacy.monthly', { year: y })
      ]).then(function (res) {
        var annual = makeMonthTotals(y, res[0].items, res[1].items, res[2].items);
        clear(out);
        function reportTable(headers, rows) {
          return el('div', { class: 'annual-table-scroll' }, el('table', { class: 'doc-table annual-report-table' },
            el('thead', null, el('tr', null, headers.map(function (h, i) { return el('th', { class: i ? 'num' : '' }, h); }))),
            el('tbody', null, rows)));
        }
        function totalRow(label, values) {
          return el('tr', { class: 'annual-total-row' }, [el('td', null, label)].concat(values.map(function (v) { return el('td', { class: 'num' }, v); })));
        }
        var months = Object.keys(annual.byMonth).sort().map(function (key) {
          var m = annual.byMonth[key];
          return el('tr', null, el('td', null, monthLabel(key)), el('td', { class: 'num' }, fmt(m.orders)),
            el('td', { class: 'num' }, money(m.sales)), el('td', { class: 'num' }, money(m.income)),
            el('td', { class: 'num' }, money(m.fees)), el('td', { class: 'num' }, money(m.expense)),
            el('td', { class: 'num' }, money(m.income - m.netExpense)));
        });
        months.push(totalRow(_t('รวมทั้งปี'), [fmt(annual.total.orders), money(annual.total.sales), money(annual.total.income), money(annual.total.fees), money(annual.total.expense), money(annual.total.income - annual.total.netExpense)]));
        var channelRows = Object.keys(annual.byChannel).sort(function (a, b) { return annual.byChannel[b].income - annual.byChannel[a].income; }).map(function (key) {
          var c = annual.byChannel[key]; return el('tr', null, el('td', null, key), el('td', { class: 'num' }, fmt(c.orders)), el('td', { class: 'num' }, money(c.sales)), el('td', { class: 'num' }, money(c.fees)), el('td', { class: 'num' }, money(c.income)));
        });
        channelRows.push(totalRow(_t('รวมรายรับ'), [fmt(annual.total.orders), money(annual.total.sales), money(annual.total.fees), money(annual.total.income)]));
        var categoryRows = Object.keys(annual.byCategory).sort(function (a, b) { return annual.byCategory[b].amount - annual.byCategory[a].amount; }).map(function (key) {
          var c = annual.byCategory[key]; return el('tr', null, el('td', null, _t(key)), el('td', { class: 'num' }, fmt(c.count)), el('td', { class: 'num' }, money(c.amount)));
        });
        categoryRows.push(totalRow(_t('รวมรายจ่าย'), [fmt(annual.total.expenseEntries), money(annual.total.expense)]));
        var expenseRows = res[1].items.slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).map(function (e) {
          return el('tr', null, el('td', null, e.date || '—'), el('td', null, _t(e.category || 'ไม่ระบุหมวดหมู่')),
            el('td', null, [e.description || '—', e.vendor || ''].filter(Boolean).join(' · ')), el('td', { class: 'num' }, money(e.amount)));
        });
        res[2].items.filter(function (r) { return r.kind === 'expense'; }).forEach(function (r) {
          expenseRows.push(el('tr', null, el('td', null, r.month || '—'), el('td', null, _t(r.category || 'ไม่ระบุหมวดหมู่')),
            el('td', null, _t('ยอดรวมย้อนหลังจาก ZEONWON') + ' · ' + fmt(r.count) + ' ' + _t('รายการ')),
            el('td', { class: 'num' }, money(r.amount))));
        });
        expenseRows.sort(function (a, b) { return String(a.firstChild && a.firstChild.textContent || '').localeCompare(String(b.firstChild && b.firstChild.textContent || '')); });
        if (!expenseRows.length) expenseRows.push(el('tr', null, el('td', { colspan: 4 }, _t('ยังไม่มีรายการค่าใช้จ่ายในปีนี้'))));
        function sections() { return [
          el('div', { class: 'card annual-section' }, el('h3', null, _t('ยอดรายเดือน')), reportTable([_t('เดือน'), _t('จำนวนออเดอร์'), _t('ยอดขายรวม'), _t('ยอดรับจริง'), _t('ค่าธรรมเนียม'), _t('รายจ่าย'), _t('คงเหลือหลังรายจ่าย')], months)),
          el('div', { class: 'card annual-section' }, el('h3', null, _t('รายรับแยกตามช่องทาง')), reportTable([_t('ช่องทางขาย'), _t('จำนวนออเดอร์'), _t('ยอดขายรวม'), _t('ค่าธรรมเนียม'), _t('ยอดรับจริง')], channelRows)),
          el('div', { class: 'card annual-section' }, el('h3', null, _t('รายจ่ายแยกตามหมวด')), reportTable([_t('หมวดหมู่'), _t('จำนวนรายการ'), _t('ยอดรวม')], categoryRows)),
          el('div', { class: 'card annual-section' }, el('h3', null, _t('รายละเอียดรายการจ่าย')), reportTable([_t('วันที่'), _t('หมวดหมู่'), _t('รายละเอียด / ผู้รับเงิน'), _t('จำนวนเงิน (บาท)')], expenseRows))
        ]; }
        var net = annual.total.income - annual.total.netExpense;
        var reportTitle = el('div', { class: 'annual-report-heading' }, el('h2', null, _t('รายงานการเงินประจำปี') + ' ' + y), el('div', { class: 'small muted' }, _t('ช่วงรายงาน') + ': ' + monthLabel(y + '-01') + ' – ' + monthLabel(y + '-12')));
        function summaryCards() { return el('div', { class: 'kpis annual-kpis' },
          el('div', { class: 'kpi' }, el('div', { class: 'v' }, money(annual.total.sales)), el('div', { class: 'k' }, _t('ยอดขายรวม (บาท)'))),
          el('div', { class: 'kpi' }, el('div', { class: 'v' }, money(annual.total.income)), el('div', { class: 'k' }, _t('ยอดรับจริง (บาท)'))),
          el('div', { class: 'kpi' }, el('div', { class: 'v' }, money(annual.total.fees)), el('div', { class: 'k' }, _t('ค่าธรรมเนียมรวม (บาท)'))),
          el('div', { class: 'kpi' }, el('div', { class: 'v', style: 'color:var(--danger)' }, money(annual.total.expense)), el('div', { class: 'k' }, _t('รายจ่ายรวม (บาท)'))),
          el('div', { class: 'kpi' }, el('div', { class: 'v' }, money(net)), el('div', { class: 'k' }, _t('เงินรับหลังหักรายจ่ายที่บันทึก (บาท)')))); }
        var basis = _t('ยอดย้อนหลังรวมจาก ZEONWON และเอกสาร Shopee ที่ยืนยันนำเข้าแล้ว ยอดขายจากเอกสารอิงวันที่สั่งซื้อ ยอดรับจริงอิงวันที่โอนและหักค่าธรรมเนียมแล้ว จึงไม่หักค่าธรรมเนียมซ้ำ ยอดสุทธิไม่ใช่กำไรทางบัญชี');
        append(out, [
          reportTitle,
          el('div', { class: 'row annual-report-actions' }, el('div', { class: 'small muted grow' }, basis),
            el('button', { class: 'btn btn-outline', onclick: function () {
              printDocNode(el('div', { class: 'doc annual-print' }, reportTitle.cloneNode(true), summaryCards(), el('p', { class: 'small' }, basis),
              res[0].truncated ? el('p', { class: 'small' }, _t('รายรับมีเกิน 500 รายการ แสดงยอดไม่ครบ กรุณาจำกัดช่วงรายงานก่อนสรุป')) : null, sections()), _t('รายงานประจำปี') + ' ' + y);
            } }, icon('doc'), _t('พิมพ์ / บันทึก PDF'))),
          res[0].truncated ? el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('รายรับมีเกิน 500 รายการ แสดงยอดไม่ครบ กรุณาจำกัดช่วงรายงานก่อนสรุป'))) : null,
          summaryCards(), sections()
        ]);
      }).catch(function (e) { clear(out); append(out, errorBox(e)); });
    }
    page(app, _t('สรุปรายปี'), [
      el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:10px' },
        el('div', { class: 'field' }, el('label', null, _t('เลือกปี')), year), err,
        el('button', { class: 'btn btn-primary btn-block', onclick: load }, icon('search'), _t('ดูสรุป'))),
      out
    ], null, el('button', { class: 'icon-btn', 'aria-label': _t('รีเฟรช'), onclick: load }, icon('refresh')));
    load();
  }

  function monthLabel(key) {
    var month = Number(key.slice(5, 7));
    var names = I18N.lang === 'en' ? ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
      : I18N.lang === 'zh' ? ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月']
      : ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
    return names[month - 1] + ' ' + key.slice(0, 4);
  }

  function expenseForm() {
    return sheet(function (close) {
      var date = el('input', { class: 'input', type: 'date', value: todayStr(0) });
      var category = el('select', { class: 'input' },
        el('option', { value: 'สินค้าและต้นทุน' }, _t('สินค้าและต้นทุน')),
        el('option', { value: 'ขนส่ง' }, _t('ขนส่ง')),
        el('option', { value: 'ค่าเช่า' }, _t('ค่าเช่า')),
        el('option', { value: 'สาธารณูปโภค' }, _t('สาธารณูปโภค')),
        el('option', { value: 'ค่าจ้าง' }, _t('ค่าจ้าง')),
        el('option', { value: 'การตลาด' }, _t('การตลาด')),
        el('option', { value: 'อื่นๆ' }, _t('อื่นๆ')));
      var description = el('input', { class: 'input', maxLength: 240, placeholder: _t('รายละเอียดค่าใช้จ่าย') });
      var amount = moneyInput('', '0.00');
      var payment = el('select', { class: 'input' }, el('option', { value: 'TRANSFER' }, _t('โอนเงิน')), el('option', { value: 'CASH' }, _t('เงินสด')), el('option', { value: 'OTHER' }, _t('อื่นๆ')));
      var vendor = el('input', { class: 'input', maxLength: 120, placeholder: _t('ร้านค้า / ผู้รับเงิน (ถ้ามี)') });
      var note = el('textarea', { class: 'input', maxLength: 500, rows: 2, placeholder: _t('หมายเหตุ (ถ้ามี)') });
      var err = el('div', { class: 'err-text' });
      var save = el('button', { class: 'btn btn-primary btn-block btn-lg' }, _t('บันทึกค่าใช้จ่าย'));
      save.addEventListener('click', function () {
        var value = parseMoney(amount.value);
        if (!date.value || !description.value.trim() || value == null || value <= 0) {
          err.textContent = _t('กรุณากรอกวันที่ รายละเอียด และจำนวนเงินให้ถูกต้อง'); return;
        }
        save.disabled = true; err.textContent = '';
        submitWrite('finance.expenses.save', { id: uuid(), date: date.value, category: category.value, description: description.value.trim(), amount: value, paymentMethod: payment.value, vendor: vendor.value.trim(), note: note.value.trim() }, _t('บันทึกค่าใช้จ่าย ') + description.value.trim())
          .then(function (d) { toast(I18N.srv(d.message, 'บันทึกเรียบร้อย'), 'ok'); close(true); })
          .catch(function (e) { save.disabled = false; err.textContent = e.message; });
      });
      return [el('h2', null, _t('เพิ่มค่าใช้จ่าย')), el('div', { class: 'field' }, el('label', null, _t('วันที่')), date),
        el('div', { class: 'field' }, el('label', null, _t('หมวดหมู่')), category),
        el('div', { class: 'field' }, el('label', null, _t('รายละเอียด')), description),
        el('div', { class: 'field' }, el('label', null, _t('จำนวนเงิน (บาท)')), amount),
        el('div', { class: 'field' }, el('label', null, _t('วิธีชำระ')), payment),
        el('div', { class: 'field' }, el('label', null, _t('ร้านค้า / ผู้รับเงิน')), vendor),
        el('div', { class: 'field' }, el('label', null, _t('หมายเหตุ')), note), err, save,
        el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(false); } }, _t('ยกเลิก'))];
    });
  }

  function viewExpenses(app) {
    var today = todayStr(0);
    var from = el('input', { class: 'input', type: 'date', value: today.slice(0, 7) + '-01' });
    var to = el('input', { class: 'input', type: 'date', value: today });
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    var err = el('div', { class: 'err-text' });
    function load() {
      if (!from.value || !to.value || from.value > to.value) { err.textContent = _t('กรุณาเลือกช่วงวันที่ให้ถูกต้อง'); return; }
      err.textContent = ''; clear(out); append(out, loadingBox());
      supabaseAction('finance.expenses.list', { dateFrom: from.value, dateTo: to.value }).then(function (d) {
        clear(out);
        var total = d.items.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
        append(out, el('div', { class: 'kpis' },
          el('div', { class: 'kpi' }, el('div', { class: 'v' }, money(total)), el('div', { class: 'k' }, _t('รายจ่ายในช่วงนี้ (บาท)'))),
          el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmt(d.items.length)), el('div', { class: 'k' }, _t('รายการ')))));
        if (!d.items.length) { append(out, el('div', { class: 'card empty' }, _t('ยังไม่มีรายการค่าใช้จ่ายในช่วงนี้'))); return; }
        append(out, d.items.map(function (x) {
          return el('div', { class: 'list-btn', style: 'cursor:default' },
            el('div', { class: 'ic c-amber' }, icon('receipt')),
            el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, x.description),
              el('div', { class: 'small muted' }, [x.date, x.category, x.vendor].filter(Boolean).join(' · ')),
              x.note ? el('div', { class: 'small muted' }, x.note) : null),
            el('div', { class: 'right' }, el('b', { style: 'color:var(--danger);white-space:nowrap' }, '−' + money(x.amount)),
              el('div', { class: 'small muted' }, x.paymentMethod === 'CASH' ? _t('เงินสด') : x.paymentMethod === 'TRANSFER' ? _t('โอนเงิน') : _t('อื่นๆ'))));
        }));
      }).catch(function (e) { clear(out); append(out, errorBox(e)); });
    }
    page(app, _t('ค่าใช้จ่าย'), [
      el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:10px' },
        el('div', { class: 'row' }, el('div', { class: 'field grow' }, el('label', null, _t('ตั้งแต่')), from), el('div', { class: 'field grow' }, el('label', null, _t('ถึง')), to)),
        err, el('button', { class: 'btn btn-outline btn-block', onclick: load }, icon('search'), _t('ค้นหารายจ่าย')),
        el('button', { class: 'btn btn-primary btn-block', onclick: function () { expenseForm().then(function (saved) { if (saved) load(); }); } }, icon('plus'), _t('เพิ่มค่าใช้จ่าย'))),
      out
    ], null, el('button', { class: 'icon-btn', 'aria-label': _t('รีเฟรช'), onclick: load }, icon('refresh')));
    load();
  }

  /* ================================================================ */
  /* การเงิน (ADMIN เท่านั้น) — ต้นทุนสินค้า / ยอดเงินที่ได้รับ / กำไรต่อออเดอร์  */
  /* ================================================================ */
  function money(n) {
    var v = Number(n || 0);
    return v.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function parseMoney(s) {
    var t = String(s == null ? '' : s).replace(/[,\s฿]/g, '');
    if (t === '' || !/^\d+(\.\d{1,2})?$/.test(t)) return null;
    return Number(t);
  }
  function moneyInput(value, placeholder) {
    return el('input', { class: 'input money-in', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: placeholder || '0.00', value: value == null ? '' : String(value) });
  }
  function profitColor(p) { return p < 0 ? 'var(--danger)' : 'var(--brand-dark)'; }
  function loadingBox() { return el('div', { class: 'empty' }, el('div', { class: 'spinner', style: 'margin:0 auto' })); }
  function errorBox(e) { return el('div', { class: 'banner error' }, icon('alert'), el('div', null, e.message)); }

  function costForm(item) {
    return sheet(function (close) {
      var inp = moneyInput(item.unitCost, _t('ต้นทุนต่อ ') + _u(item.unit));
      inp.setAttribute('autofocus', '');
      var note = el('input', { class: 'input', maxLength: 200, value: item.note || '', placeholder: _t('เช่น ล็อตตู้ 10/2026 รวมค่าขนส่ง') });
      var err = el('div', { class: 'err-text' });
      var save = el('button', { class: 'btn btn-primary btn-block btn-lg' }, _t('บันทึกต้นทุน'));
      function doSave() {
        var v = parseMoney(inp.value);
        if (v == null) { err.textContent = _t('กรุณาใส่ตัวเลข 0 ขึ้นไป (ทศนิยมไม่เกิน 2 ตำแหน่ง)'); return; }
        save.disabled = true; err.textContent = '';
        submitWrite('finance.cost.save', { sku: item.sku, unitCost: v, note: note.value.trim() }, _t('ต้นทุน ') + item.sku)
          .then(function (d) { if (d) { toast(I18N.srv(d.message, 'บันทึกเรียบร้อย'), 'ok'); close(true); } else close(false); })
          .catch(function (e) { save.disabled = false; err.textContent = e.message; beep(false); });
      }
      save.addEventListener('click', doSave);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doSave(); } });
      return [el('h2', null, _t('ต้นทุนต่อชิ้น')),
        el('div', null, el('div', { style: 'font-weight:600' }, item.name), el('div', { class: 'small muted mono' }, item.sku)),
        el('div', { class: 'field' }, el('label', null, _t('ต้นทุนต่อ ') + _u(item.unit) + _t(' (บาท)')), inp),
        el('div', { class: 'hint' }, _t('สินค้านำเข้าจากจีน: รวมราคาซื้อ + ค่าขนส่งจีน-ไทยเฉลี่ยต่อชิ้น + ภาษีนำเข้า + ค่าส่งในไทย')),
        el('div', { class: 'field' }, el('label', null, _t('หมายเหตุ (ถ้ามี)')), note),
        item.updatedAt ? el('div', { class: 'small muted' }, _t('แก้ล่าสุด ') + item.updatedAt + _t(' โดย ') + item.updatedBy) : null,
        err, save, el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(false); } }, _t('ยกเลิก'))];
    });
  }

  /** หน้ารวมเมนูการเงิน */
  function viewFinance(app) {
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    page(app, _t('การเงิน'), [
      el('div', { class: 'banner info' }, icon('shield'), el('div', null, _t('เมนูนี้เห็นเฉพาะผู้ดูแลระบบ พนักงานไม่เห็นต้นทุนและกำไร'))),
      out
    ]);
    append(out, loadingBox());
    Api.read('finance.summary', {}).then(function (d) {
      clear(out);
      function big(n, label, sub, color, onclick) {
        return el('button', { class: 'list-btn fin-big', onclick: onclick },
          el('div', { class: 'fin-num', style: 'color:' + color }, fmt(n)),
          el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, label), el('div', { class: 'small muted' }, sub)),
          icon('chev'));
      }
      append(out, [
        big(d.pendingCount, _t('ออเดอร์รอบันทึกยอดเงิน'), _t('ส่งของแล้ว ยังไม่ได้กรอกเงินที่ได้รับ'), d.pendingCount ? 'var(--warn)' : 'var(--ink-3)', function () { go(viewFinPending); }),
        big(d.missingCostCount, _t('สินค้ายังไม่มีต้นทุน'), _t('จากสินค้าที่ใช้งาน ') + fmt(d.activeProductCount) + _t(' รายการ'), d.missingCostCount ? 'var(--danger)' : 'var(--ink-3)', function () { go(viewFinCosts, { onlyMissing: true }); }),
        big(d.recordedCount, _t('กำไรต่อออเดอร์'), d.lossCount ? _t('ขาดทุน ') + fmt(d.lossCount) + _t(' ออเดอร์') : _t('ออเดอร์ที่บันทึกยอดเงินแล้ว'), 'var(--brand-dark)', function () { go(viewFinRecords); }),
        el('button', { class: 'list-btn fin-big', onclick: function () { go(viewFinCosts, {}); } },
          el('div', { class: 'fin-num' }, el('div', { class: 'ic c-blue fin-ic' }, icon('coin'))),
          el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, _t('ต้นทุนสินค้า')), el('div', { class: 'small muted' }, _t('กรอก/แก้ต้นทุนต่อชิ้นของสินค้าทุกตัว'))),
          icon('chev')),
        el('div', { class: 'card' }, el('h3', null, _t('บันทึกล่าสุด')),
          d.recent.length ? d.recent.map(finRecordRow) : el('div', { class: 'empty' }, _t('ยังไม่มีการบันทึกยอดเงิน')))
      ]);
    }).catch(function (e) { clear(out); append(out, errorBox(e)); });
  }

  function finRecordRow(r) {
    return el('button', { class: 'fin-row', onclick: function () { go(viewFinPayment, { internalOrderId: r.internalOrderId }); } },
      el('div', { class: 'grow' },
        el('div', { class: 'mono', style: 'font-weight:600;word-break:break-all' }, r.orderNo),
        el('div', { class: 'small muted' }, r.channelName + _t(' · รับเงิน ') + r.receivedDate + (r.orderStatus === 'CANCELLED' ? _t(' · ยกเลิกแล้ว') : ''))),
      el('div', { class: 'right' },
        el('div', { style: 'font-weight:700;color:' + profitColor(r.profit) }, (r.profit > 0 ? '+' : '') + money(r.profit)),
        el('div', { class: 'small muted' }, money(r.marginPct) + _t('% · รับ ') + money(r.receivedAmount))));
  }

  function channelChips(cur, onPick) {
    var opts = [['', _t('ทุกช่องทาง')]].concat(State.channels.map(function (c) { return [c.channelId, c.name]; }));
    return el('div', { class: 'tabs' }, opts.map(function (o) {
      return el('button', { class: 'chip' + (cur === o[0] ? ' on' : ''), onclick: function () { onPick(o[0]); } }, o[1]);
    }));
  }

  /** ออเดอร์รอบันทึกยอดเงิน */
  function viewFinPending(app, st) {
    st = st || { channelId: '', q: '' };
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    var bar = scanBar({
      title: _t('สแกนเลขออเดอร์'), placeholder: _t('ค้นหา/สแกนเลขออเดอร์'),
      onCode: function (v) { load(v, true); }
    });
    page(app, _t('รอบันทึกยอดเงิน'), [
      channelChips(st.channelId, function (c) { replaceTop(viewFinPending, { channelId: c, q: '' }); }),
      bar,
      el('div', { class: 'hint' }, _t('แตะออเดอร์เพื่อกรอก "ราคาที่ลูกค้าจ่าย" และ "เงินที่ได้รับจริง"')),
      out
    ]);
    function load(q, auto) {
      st.q = q || '';
      clear(out); append(out, loadingBox());
      Api.read('finance.pending', { channelId: st.channelId, q: st.q }).then(function (d) {
        clear(out);
        if (auto && d.items.length === 1) { beep(true); go(viewFinPayment, { internalOrderId: d.items[0].internalOrderId }); return; }
        if (st.q) append(out, el('div', { class: 'row' }, el('div', { class: 'grow small muted' }, _t('ผลค้นหา "') + st.q + '" — ' + fmt(d.total) + _t(' ออเดอร์')),
          el('button', { class: 'chip', onclick: function () { load(''); } }, _t('ล้างค้นหา'))));
        if (!d.items.length) {
          append(out, el('div', { class: 'card empty' }, st.q ? _t('ไม่พบออเดอร์นี้ในรายการรอบันทึก (อาจบันทึกยอดเงินไปแล้ว ดูได้ที่ "กำไรต่อออเดอร์")') : _t('ไม่มีออเดอร์รอบันทึกยอดเงิน')));
          return;
        }
        if (!st.q) append(out, el('div', { class: 'small muted' }, _t('ทั้งหมด ') + fmt(d.total) + _t(' ออเดอร์ (ล่าสุดอยู่บนสุด)')));
        append(out, d.items.map(function (o) {
          return el('button', { class: 'list-btn', onclick: function () { go(viewFinPayment, { internalOrderId: o.internalOrderId }); } },
            el('div', { class: 'grow' },
              el('div', { class: 'mono', style: 'font-weight:600;word-break:break-all' }, o.orderNo),
              el('div', { class: 'small muted' }, o.channelName + ' · ' + fmt(o.totalQty) + _t(' ชิ้น · ส่ง ') + String(o.createdAt).substring(0, 16))),
            el('span', { class: 'badge ' + (o.days > 14 ? 'c-red' : o.days > 7 ? 'c-amber' : 'c-gray') }, o.days === 0 ? _t('วันนี้') : o.days + _t(' วัน')));
        }));
        if (d.truncated) append(out, el('div', { class: 'hint' }, _t('แสดง ') + d.items.length + _t(' ออเดอร์ล่าสุด — ค้นหาด้วยเลขออเดอร์เพื่อหาออเดอร์เก่า')));
      }).catch(function (e) { clear(out); append(out, errorBox(e)); });
    }
    load(st.q);
  }

  /** กรอกยอดเงินของ 1 ออเดอร์ (ใช้ทั้งบันทึกใหม่และแก้ไข) */
  function viewFinPayment(app, st) {
    var holder = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    var footerBtn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1', disabled: true }, _t('บันทึกยอดเงิน'));
    page(app, _t('บันทึกยอดเงิน'), holder, footerBtn);
    append(holder, loadingBox());
    Api.read('finance.order', { internalOrderId: st.internalOrderId }).then(function (d) { build(d); })
      .catch(function (e) { clear(holder); append(holder, errorBox(e)); });

    function build(d) {
      clear(holder);
      var o = d.order, rec = d.record;
      var cancelled = o.status === 'CANCELLED';
      append(holder, el('div', { class: 'card' },
        el('div', { class: 'row' }, el('div', { class: 'grow' }, el('div', { class: 'small muted' }, o.channelName),
          el('div', { class: 'mono', style: 'font-weight:700;font-size:19px;word-break:break-all' }, o.orderNo)),
          el('span', { class: 'badge ' + (rec ? 'c-green' : 'c-amber') }, rec ? _t('บันทึกแล้ว') : _t('รอบันทึก'))),
        el('div', { class: 'small muted', style: 'margin-top:6px' }, _t('ส่งเมื่อ ') + o.completedAt + ' · ' + fmt(o.totalQty) + _t(' ชิ้น · ') + (ORDER_STATUS_LABEL[o.status] || o.status))));
      if (cancelled) {
        append(holder, el('div', { class: 'banner error' }, icon('alert'), el('div', null, _t('ออเดอร์นี้ถูกยกเลิกแล้ว ไม่ต้องบันทึกยอดเงิน'))));
        if (rec) append(holder, el('div', { class: 'card' }, el('h3', null, _t('ยอดเงินที่เคยบันทึก')), finRecordRow(rec)));
        return;
      }
      // ---- ต้นทุนสินค้า ----
      var costInputs = {};
      var costCard = el('div', { class: 'card' }, el('h3', null, _t('ต้นทุนสินค้า')));
      d.lines.forEach(function (l) {
        var right;
        if (l.unitCost == null) {
          var ci = moneyInput('', _t('ทุน/') + _u(l.unit));
          ci.style.width = '120px'; ci.style.textAlign = 'right';
          ci.addEventListener('input', recalc);
          costInputs[l.sku] = ci;
          right = el('div', { class: 'right' }, ci, el('div', { class: 'small', style: 'color:var(--danger);margin-top:4px' }, _t('ยังไม่มีต้นทุน')));
        } else {
          right = el('div', { class: 'right' }, el('div', { style: 'font-weight:600' }, money(l.lineCost)),
            el('div', { class: 'small muted' }, money(l.unitCost) + ' × ' + fmt(l.qty)));
        }
        append(costCard, el('div', { class: 'row fin-line' },
          el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, l.name),
            el('div', { class: 'small muted mono' }, l.sku),
            el('div', { class: 'small muted' }, _t('คิดต้นทุน ') + fmt(l.qty) + ' ' + _u(l.unit) + (l.qtyReturned ? _t(' (ขาย ') + fmt(l.qtySold) + _t(' คืน ') + fmt(l.qtyReturned) + ')' : ''))),
          right));
      });
      if (Object.keys(costInputs).length) append(costCard, el('div', { class: 'hint' }, _t('ต้นทุนที่กรอกตรงนี้จะถูกจำไว้ใช้กับออเดอร์ต่อไปด้วย')));
      else append(costCard, el('div', { class: 'hint' }, _t('แก้ต้นทุนได้ที่ การเงิน → ต้นทุนสินค้า')));

      // ---- ยอดเงิน ----
      var sale = moneyInput(rec ? rec.salePrice : (d.bill ? d.bill.total : ''), _t('เช่น 500'));
      var recv = moneyInput(rec ? rec.receivedAmount : (d.bill ? d.bill.total : ''), _t('เช่น 420'));
      if (d.bill && !rec) append(holder, el('div', { class: 'banner info' }, icon('alert'), el('div', null, _t('ขายตรง บิล ') + d.bill.billNo + _t(' ยอด ') + money(d.bill.total) + _t(' บาท (') + (d.bill.paymentMethod === 'CASH' ? _t('เงินสด') : _t('โอนเงิน')) + _t(') — ใส่ยอดให้แล้ว เหลือกรอกต้นทุนสินค้า'))));
      var date = el('input', { class: 'input', type: 'date', value: rec ? rec.receivedDate : todayStr(0), max: todayStr(0) });
      var note = el('input', { class: 'input', maxLength: 300, value: rec ? rec.note : '', placeholder: _t('เช่น รอบโอน 15/10') });
      [sale, recv].forEach(function (i) { i.addEventListener('input', recalc); });
      append(holder, el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:12px' },
        el('div', { class: 'field' }, el('label', null, _t('ราคาที่ลูกค้าจ่าย (บาท)')), sale),
        el('div', { class: 'field' }, el('label', null, _t('เงินที่ได้รับจริง (บาท)')), recv,
          el('div', { class: 'hint' }, _t('ยอดที่แพลตฟอร์มโอนเข้าบัญชี หลังหักค่าธรรมเนียมแล้ว'))),
        el('div', { class: 'row' }, el('div', { class: 'field grow' }, el('label', null, _t('วันที่ได้รับเงิน')), date)),
        el('div', { class: 'field' }, el('label', null, _t('หมายเหตุ (ถ้ามี)')), note)));
      append(holder, costCard);

      // ---- ผลกำไร (คำนวณสด) ----
      var calcBox = el('div', { class: 'card fin-calc' });
      append(holder, calcBox);
      if (rec) append(holder, el('div', { class: 'small muted', style: 'text-align:center' }, _t('บันทึกล่าสุด ') + rec.updatedAt + _t(' โดย ') + rec.updatedBy));

      function current() {
        var s = parseMoney(sale.value), r = parseMoney(recv.value);
        var cost = 0, missing = [], newCosts = {}, bad = false;
        d.lines.forEach(function (l) {
          if (l.unitCost != null) { cost += l.lineCost; return; }
          if (!l.qty) return;
          var raw = costInputs[l.sku].value.trim();
          var c = parseMoney(raw);
          if (raw && c == null) bad = true;
          if (c == null) { missing.push(l.sku); return; }
          newCosts[l.sku] = c;
          cost += Math.round(c * l.qty * 100) / 100;
        });
        cost = Math.round(cost * 100) / 100;
        return { s: s, r: r, cost: cost, missing: missing, newCosts: newCosts, bad: bad,
          badSale: sale.value.trim() !== '' && s == null, badRecv: recv.value.trim() !== '' && r == null };
      }
      function recalc() {
        var c = current();
        clear(calcBox);
        var rows = [[_t('ราคาที่ลูกค้าจ่าย'), c.s == null ? '—' : money(c.s)],
          [_t('ค่าธรรมเนียม/ส่วนลดที่ถูกหัก'), c.s == null || c.r == null ? '—' : '−' + money(c.s - c.r)],
          [_t('เงินที่ได้รับจริง'), c.r == null ? '—' : money(c.r)],
          [_t('ต้นทุนสินค้า'), c.missing.length ? _t('ยังขาด ') + c.missing.length + _t(' รายการ') : '−' + money(c.cost)]];
        append(calcBox, el('dl', { class: 'kv' }, rows.map(function (r) { return [el('dt', null, r[0]), el('dd', null, r[1])]; })));
        var ready = c.s != null && c.r != null && !c.missing.length && !c.bad;
        if (ready) {
          var profit = Math.round((c.r - c.cost) * 100) / 100;
          var pct = c.s > 0 ? Math.round(profit / c.s * 10000) / 100 : 0;
          append(calcBox, el('div', { class: 'fin-profit', style: 'color:' + profitColor(profit) },
            el('div', { class: 'small' }, profit < 0 ? _t('ขาดทุนต่อออเดอร์') : _t('กำไรต่อออเดอร์')),
            el('div', { class: 'v' }, (profit > 0 ? '+' : '') + money(profit) + _t(' บาท')),
            el('div', null, money(pct) + _t('% ของราคาขาย'))));
          if (c.r > c.s) append(calcBox, el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('เงินที่ได้รับมากกว่าราคาที่ลูกค้าจ่าย — ตรวจตัวเลขอีกครั้ง'))));
        } else {
          var why = c.badSale || c.badRecv || c.bad ? _t('ตัวเลขไม่ถูกต้อง (ใส่ได้ทศนิยมไม่เกิน 2 ตำแหน่ง)') :
            c.missing.length ? _t('กรอกต้นทุนสินค้าให้ครบเพื่อดูกำไร') : _t('กรอกราคาที่ลูกค้าจ่ายและเงินที่ได้รับ');
          append(calcBox, el('div', { class: 'hint', style: 'text-align:center;margin-top:8px' }, why));
        }
        footerBtn.disabled = !ready;
        footerBtn.textContent = rec ? _t('บันทึกการแก้ไข') : _t('บันทึกยอดเงิน');
        return c;
      }
      recalc();
      setTimeout(function () { (rec ? recv : sale).focus(); }, 120);

      footerBtn.addEventListener('click', function () {
        var c = recalc();
        if (footerBtn.disabled) return;
        if (!date.value || date.value > todayStr(0)) { showError({ message: _t('วันที่ได้รับเงินต้องไม่เป็นวันในอนาคต') }); return; }
        var profit = Math.round((c.r - c.cost) * 100) / 100;
        var rows = [[_t('ออเดอร์', 'one'), o.orderNo], [_t('ราคาที่ลูกค้าจ่าย'), money(c.s)], [_t('เงินที่ได้รับจริง'), money(c.r)], [_t('ต้นทุนสินค้า'), money(c.cost)],
          [profit < 0 ? _t('ขาดทุน') : _t('กำไร'), money(profit) + _t(' บาท')], [_t('วันที่ได้รับเงิน'), date.value]];
        Object.keys(c.newCosts).forEach(function (k) { rows.push([_t('ต้นทุนใหม่ ') + k, money(c.newCosts[k]) + _t(' / ชิ้น')]); });
        confirmSheet({ title: rec ? _t('ยืนยันแก้ไขยอดเงิน') : _t('ยืนยันบันทึกยอดเงิน'), confirmText: _t('ยืนยันบันทึก'), rows: rows, lines: [] }).then(function (ok) {
          if (!ok) return;
          submitWrite('finance.payment.save', {
            internalOrderId: o.internalOrderId, salePrice: c.s, receivedAmount: c.r, receivedDate: date.value,
            note: note.value.trim(), newCosts: c.newCosts
          }, _t('ยอดเงินออเดอร์ ') + o.orderNo).then(function (res) {
            if (!res) return;
            replaceTop(finResultView, res);
          }).catch(function (e) {
            if (e.code === 'COST_MISSING') { showError(e).then(function () { replaceTop(viewFinPayment, st); }); return; }
            showError(e);
          });
        });
      });
    }
  }

  function finResultView(app, d) {
    beep(true);
    var r = d.record;
    page(app, _t('บันทึกยอดเงิน'), [
      el('div', { class: 'card result' },
        el('div', { class: 'big' }, icon('check')),
        el('h2', null, I18N.srv(d.message, 'บันทึกเรียบร้อย')),
        el('div', { class: 'muted', style: 'margin-top:6px' }, r.channelName + _t(' · เลขออเดอร์')),
        el('div', { class: 'doc' }, r.orderNo)),
      el('div', { class: 'card fin-calc' },
        el('dl', { class: 'kv' },
          el('dt', null, _t('ราคาที่ลูกค้าจ่าย')), el('dd', null, money(r.salePrice)),
          el('dt', null, _t('ค่าธรรมเนียม/ส่วนลด')), el('dd', null, '−' + money(r.feeAmount)),
          el('dt', null, _t('เงินที่ได้รับจริง')), el('dd', null, money(r.receivedAmount)),
          el('dt', null, _t('ต้นทุนสินค้า')), el('dd', null, '−' + money(r.costAmount))),
        el('div', { class: 'fin-profit', style: 'color:' + profitColor(r.profit) },
          el('div', { class: 'small' }, r.profit < 0 ? _t('ขาดทุนต่อออเดอร์') : _t('กำไรต่อออเดอร์')),
          el('div', { class: 'v' }, (r.profit > 0 ? '+' : '') + money(r.profit) + _t(' บาท')),
          el('div', null, money(r.marginPct) + _t('% ของราคาขาย'))))
    ], [
      el('button', { class: 'btn btn-outline', style: 'flex:1', onclick: function () { stack = stack.slice(0, 2); render(); } }, _t('เมนูการเงิน')),
      el('button', { class: 'btn btn-primary', style: 'flex:2', onclick: function () { stack = stack.slice(0, 2); go(viewFinPending); } }, _t('ออเดอร์ถัดไป'))
    ]);
  }

  /** กำไรต่อออเดอร์ (รายการที่บันทึกแล้ว) */
  function viewFinRecords(app, st) {
    st = st || { channelId: '', q: '', onlyLoss: false, from: '', to: '' };
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    var q = el('input', { class: 'input mono', placeholder: _t('ค้นหาเลขออเดอร์'), value: st.q, autocapitalize: 'characters', enterkeyhint: 'search' });
    var from = el('input', { class: 'input', type: 'date', value: st.from });
    var to = el('input', { class: 'input', type: 'date', value: st.to });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    function apply() { replaceTop(viewFinRecords, { channelId: st.channelId, q: q.value.trim(), onlyLoss: st.onlyLoss, from: from.value, to: to.value }); }
    page(app, _t('กำไรต่อออเดอร์'), [
      channelChips(st.channelId, function (c) { st.channelId = c; apply(); }),
      el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:10px' },
        q,
        el('div', { class: 'row' }, el('div', { class: 'field grow' }, el('label', null, _t('รับเงินตั้งแต่')), from), el('div', { class: 'field grow' }, el('label', null, _t('ถึง')), to)),
        el('div', { class: 'row' },
          el('button', { class: 'chip' + (st.onlyLoss ? ' on' : ''), onclick: function () { st.onlyLoss = !st.onlyLoss; apply(); } }, _t('เฉพาะออเดอร์ขาดทุน')),
          el('div', { class: 'grow' }),
          el('button', { class: 'btn btn-primary', style: 'min-height:44px', onclick: apply }, icon('search'), _t('ค้นหา')))),
      out
    ]);
    append(out, loadingBox());
    Api.read('finance.records', { channelId: st.channelId, q: st.q, onlyLoss: st.onlyLoss, dateFrom: st.from, dateTo: st.to }).then(function (d) {
      clear(out);
      append(out, el('div', { class: 'small muted' }, _t('พบ ') + fmt(d.total) + _t(' ออเดอร์ · แตะเพื่อดูหรือแก้ไข')));
      append(out, el('div', { class: 'card' }, d.items.length ? d.items.map(finRecordRow) : el('div', { class: 'empty' }, _t('ไม่พบรายการ'))));
      if (d.truncated) append(out, el('div', { class: 'hint' }, _t('แสดง ') + d.items.length + _t(' รายการล่าสุด — ใช้ตัวกรองเพื่อจำกัดผล')));
    }).catch(function (e) { clear(out); append(out, errorBox(e)); });
  }

  /** ต้นทุนสินค้า */
  function viewFinCosts(app, st) {
    st = st || {};
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    var bar = scanBar({ title: _t('สแกนสินค้า'), placeholder: _t('ค้นหา/สแกน SKU หรือชื่อสินค้า'), onCode: function (v) { st.q = v; load(true); } });
    page(app, _t('ต้นทุนสินค้า'), [
      el('div', { class: 'tabs' },
        el('button', { class: 'chip' + (!st.onlyMissing ? ' on' : ''), onclick: function () { replaceTop(viewFinCosts, { onlyMissing: false }); } }, _t('ทั้งหมด')),
        el('button', { class: 'chip' + (st.onlyMissing ? ' on' : ''), onclick: function () { replaceTop(viewFinCosts, { onlyMissing: true }); } }, _t('ยังไม่มีต้นทุน'))),
      bar, out
    ]);
    function open(item) { costForm(item).then(function (ok) { if (ok) load(false); }); }
    function load(auto) {
      clear(out); append(out, loadingBox());
      Api.read('finance.costs', { q: st.q || '', onlyMissing: !!st.onlyMissing }).then(function (d) {
        clear(out);
        if (auto && d.items.length === 1) open(d.items[0]);
        if (st.q) append(out, el('div', { class: 'row' }, el('div', { class: 'grow small muted' }, _t('ผลค้นหา "') + st.q + '" — ' + fmt(d.total) + _t(' รายการ')),
          el('button', { class: 'chip', onclick: function () { st.q = ''; load(false); } }, _t('ล้างค้นหา'))));
        if (!d.items.length) { append(out, el('div', { class: 'card empty' }, st.onlyMissing && !st.q ? _t('สินค้าทุกตัวมีต้นทุนแล้ว') : _t('ไม่พบสินค้า'))); return; }
        append(out, d.items.map(function (it) {
          return el('button', { class: 'list-btn', onclick: function () { open(it); } },
            el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, it.name), el('div', { class: 'small muted mono' }, it.sku)),
            it.unitCost == null ? el('span', { class: 'badge c-red' }, _t('ยังไม่มีต้นทุน'))
              : el('div', { class: 'right' }, el('div', { style: 'font-weight:700' }, money(it.unitCost)), el('div', { class: 'small muted' }, _t('บาท/') + _u(it.unit))));
        }));
        if (d.truncated) append(out, el('div', { class: 'hint' }, _t('แสดง ') + d.items.length + _t(' รายการแรก — พิมพ์ค้นหาเพื่อหาสินค้าอื่น')));
      }).catch(function (e) { clear(out); append(out, errorBox(e)); });
    }
    load(false);
  }

  /* ================================================================ */
  /* ขายหน้าร้าน / ขายตรง (v1.2) — สแกนสินค้า ราคาขึ้นเอง แก้ราคา ลดท้ายบิล  */
  /* ================================================================ */
  function r2(n) { return Math.round(Number(n || 0) * 100) / 100; }
  function directChannels() { return State.channels.filter(function (c) { return c.kind === 'DIRECT' || (!c.kind && c.mode === 'AUTO'); }); }
  function platformChannels() { return State.channels.filter(function (c) { return c.kind === 'PLATFORM' || (!c.kind && c.mode !== 'AUTO'); }); }
  var POS_CH_KEY = 'wms_pos_channel';

  function viewPos(app, st) {
    st = st || {};
    var chans = directChannels();
    if (!chans.length) {
      page(app, _t('ขายหน้าร้าน'), el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('ยังไม่มีช่องทางขายตรงที่เปิดใช้งาน (เช่น หน้าร้าน, LINE) กรุณาแจ้งผู้ดูแลระบบให้เพิ่มในเมนู ตั้งค่าระบบ → ช่องทางขาย'))));
      return;
    }
    var saved = null; try { saved = localStorage.getItem(POS_CH_KEY); } catch (e) { /* */ }
    var channel = chans.filter(function (c) { return c.channelId === (st.channelId || saved); })[0] ||
      chans.filter(function (c) { return c.channelId === 'POS'; })[0] || chans[0];
    var lines = [];          // { product, qty, price (string ที่พิมพ์) }
    var payment = 'CASH';
    var queue = Promise.resolve();

    var listEl = el('div', { class: 'lines' });
    var discIn = moneyInput('', '0.00'); discIn.classList.add('pos-small-money');
    var cashIn = moneyInput('', _t('ยอดพอดี')); cashIn.classList.add('pos-small-money');
    var subEl = el('dd'), discShow = el('dd'), totalEl = el('div', { class: 'pos-total-v' }), changeEl = el('div', { class: 'pos-change' });
    var cashChips = el('div', { class: 'chips' });
    var cashBox = el('div', { class: 'field' }, el('label', null, _t('รับเงินมา (ถ้าต้องการคิดเงินทอน)')), cashIn, cashChips, changeEl);
    var custName = el('input', { class: 'input', maxLength: 80, placeholder: _t('ชื่อลูกค้า (ไม่บังคับ)') });
    var custPhone = el('input', { class: 'input', maxLength: 20, inputmode: 'tel', placeholder: _t('เบอร์โทร (ไม่บังคับ)') });
    var note = el('input', { class: 'input', maxLength: 300, placeholder: _t('หมายเหตุ (ไม่บังคับ)') });
    var footerBtn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1' });

    function find(sku) { for (var i = 0; i < lines.length; i++) if (lines[i].product.sku === sku) return lines[i]; return null; }
    function priceOf(l) { return parseMoney(l.price); }

    function calc() {
      var subtotal = 0, bad = [], missing = [], over = [];
      lines.forEach(function (l) {
        var p = priceOf(l);
        if (String(l.price).trim() === '') missing.push(l);
        else if (p == null) bad.push(l);
        else subtotal += r2(p * l.qty);
        if (l.qty > l.product.balance.available) over.push(l);
      });
      subtotal = r2(subtotal);
      var discRaw = discIn.value.trim();
      var disc = discRaw === '' ? 0 : parseMoney(discRaw);
      var total = disc == null ? null : r2(subtotal - disc);
      var cashRaw = cashIn.value.trim();
      var cash = cashRaw === '' ? null : parseMoney(cashRaw);
      return { subtotal: subtotal, disc: disc, total: total, bad: bad, missing: missing, over: over, cash: cash, cashBad: cashRaw !== '' && cash == null };
    }

    function addProduct(p, qty) {
      if (!p.active) { beep(false); toast(_t('สินค้า ') + p.sku + _t(' ถูกปิดใช้งาน'), 'error'); return; }
      var l = find(p.sku);
      if (l) l.qty += qty;
      else { l = { product: p, qty: qty, price: p.price == null ? '' : String(p.price) }; lines.push(l); }
      beep(true);
      renderLines(p.sku);
      if (Scanner.isOpen()) Scanner.status('+' + qty + '  ' + p.name + (p.price != null ? '  ' + money(p.price) : _t('  (ยังไม่มีราคา)')), true);
      if (p.price == null && !Scanner.isOpen()) toast(_t('สินค้านี้ยังไม่มีราคาขายหลัก กรุณาใส่ราคา'), 'error');
    }
    function handleCode(code) {
      queue = queue.then(function () {
        return lookupProduct(code).then(function (p) {
          if (p.notFound) {
            if (Scanner.isOpen()) { Scanner.status(_t('ไม่พบสินค้า ') + p.sku, false); beep(false); return; }
            return notFoundSheet(p.sku).then(function (np) { if (np) addProduct(np, 1); });
          }
          addProduct(p, 1);
        }).catch(function (e) { if (Scanner.isOpen()) Scanner.status(e.message, false); else showError(e); });
      });
      return queue;
    }

    function renderLines(flashSku) {
      clear(listEl);
      if (!lines.length) {
        append(listEl, el('div', { class: 'empty' }, icon('scan'), el('div', null, _t('สแกนบาร์โค้ดสินค้า หรือกดค้นหาจากชื่อ — ราคาขึ้นให้อัตโนมัติ'))));
        update(); return;
      }
      lines.forEach(function (l, idx) {
        var p = l.product;
        var qtyIn = el('input', { type: 'number', inputmode: 'numeric', value: l.qty, min: 1, 'aria-label': _t('จำนวน ') + p.name });
        qtyIn.addEventListener('change', function () { var v = Math.floor(Number(qtyIn.value)); l.qty = v > 0 ? v : 1; renderLines(); });
        var priceIn = moneyInput(l.price, p.price == null ? _t('ใส่ราคา') : money(p.price));
        priceIn.classList.add('pos-price-in');
        priceIn.setAttribute('aria-label', _t('ราคาต่อ') + _u(p.unit) + ' ' + p.name);
        var lineTotal = el('div', { class: 'pos-line-total' });
        var priceNote = el('div', { class: 'small' });
        function paintLine() {
          var v = priceOf(l);
          lineTotal.textContent = v == null ? '—' : money(r2(v * l.qty));
          clear(priceNote);
          if (p.price == null) { priceNote.style.color = 'var(--danger)'; priceNote.textContent = _t('ยังไม่มีราคาขายหลัก — ใส่ราคาที่ขาย'); }
          else if (String(l.price).trim() !== '' && v == null) { priceNote.style.color = 'var(--danger)'; priceNote.textContent = _t('ราคาไม่ถูกต้อง'); }
          else if (v != null && v !== p.price) {
            priceNote.style.color = 'var(--warn)';
            append(priceNote, [_t('ราคาปกติ ') + money(p.price) + ' ', el('button', { class: 'link-btn', onclick: function () { l.price = String(p.price); priceIn.value = l.price; paintLine(); update(); } }, _t('ใช้ราคาปกติ'))]);
          } else { priceNote.style.color = ''; priceNote.className = 'small muted'; priceNote.textContent = _t('ราคาขายหลัก'); return; }
          priceNote.className = 'small';
        }
        priceIn.addEventListener('input', function () { l.price = priceIn.value; paintLine(); update(); });
        var over = l.qty > p.balance.available;
        var node = el('div', { class: 'line pos-line' + (flashSku === p.sku ? ' flash' : '') },
          el('div', { class: 'top' },
            el('div', { class: 'grow' }, el('div', { class: 'name' }, p.name), el('div', { class: 'sku' }, p.sku),
              el('div', { class: 'meta' }, _t('พร้อมขาย ') + fmt(p.balance.available) + ' ' + _u(p.unit)), over ? el('div', { class: 'warn' }, _t('เกินยอดคงเหลือ ') + fmt(l.qty - p.balance.available) + ' ' + _u(p.unit)) : null),
            el('button', { class: 'icon-btn del-btn', 'aria-label': _t('ลบ ') + p.name, onclick: function () { lines.splice(idx, 1); renderLines(); } }, icon('trash'))),
          el('div', { class: 'pos-line-row' },
            el('div', { class: 'stepper' },
              el('button', { 'aria-label': _t('ลด'), onclick: function () { if (l.qty > 1) { l.qty--; renderLines(); } } }, '−'), qtyIn,
              el('button', { 'aria-label': _t('เพิ่ม'), onclick: function () { l.qty++; renderLines(); } }, '+')),
            el('div', { class: 'pos-x' }, '×'),
            el('div', { class: 'grow' }, priceIn, priceNote),
            lineTotal));
        paintLine();
        listEl.appendChild(node);
      });
      update();
    }

    function update() {
      var c = calc();
      subEl.textContent = money(c.subtotal);
      discShow.textContent = c.disc == null ? _t('ไม่ถูกต้อง') : (c.disc ? '−' + money(c.disc) : '0.00');
      totalEl.textContent = c.total == null ? '—' : money(c.total);
      clear(cashChips); clear(changeEl);
      if (payment === 'CASH' && c.total != null && c.total > 0) {
        var opts = [c.total];
        [100, 500, 1000].forEach(function (step) { var v = Math.ceil(c.total / step) * step; if (v > c.total) opts.push(v); });
        opts.filter(function (v, i, a) { return a.indexOf(v) === i; }).forEach(function (v, i) {
          append(cashChips, el('button', { class: 'chip', onclick: function () { cashIn.value = String(v); update(); } }, i === 0 ? _t('พอดี ') + money(v) : money(v)));
        });
        if (c.cashBad) append(changeEl, el('span', { style: 'color:var(--danger)' }, _t('จำนวนเงินไม่ถูกต้อง')));
        else if (c.cash != null && c.cash < c.total) append(changeEl, el('span', { style: 'color:var(--danger)' }, _t('รับเงินมาไม่พอ ขาดอีก ') + money(r2(c.total - c.cash))));
        else if (c.cash != null) append(changeEl, [_t('เงินทอน '), el('b', null, money(r2(c.cash - c.total)) + _t(' บาท'))]);
      }
      var problem = !lines.length ? _t('สแกนสินค้าก่อน') :
        c.missing.length ? _t('ใส่ราคาให้ครบ (') + c.missing.length + _t(' รายการ)') :
        c.bad.length ? _t('แก้ราคาที่ไม่ถูกต้อง') :
        c.disc == null ? _t('แก้ส่วนลดให้ถูกต้อง') :
        c.total < 0 ? _t('ส่วนลดมากกว่ายอดรวม') :
        (payment === 'CASH' && (c.cashBad || (c.cash != null && c.cash < c.total))) ? _t('ตรวจเงินที่รับมา') : null;
      footerBtn.disabled = !!problem;
      footerBtn.textContent = problem || (_t('ยืนยันขาย ') + money(c.total) + _t(' บาท'));
      return c;
    }

    var payPick = choiceGroup([['CASH', _t('เงินสด')], ['TRANSFER', _t('โอนเงิน')]], payment, function (v) {
      payment = v; cashBox.classList.toggle('hidden', v !== 'CASH'); update();
    });
    [discIn, cashIn].forEach(function (i) { i.addEventListener('input', update); });

    var bar = scanBar({
      title: _t('สแกนสินค้า (ทีละชิ้น)'), continuous: function () { return true; }, onCode: handleCode,
      search: function () { productPicker().then(function (p) { if (p) addProduct(p, 1); }); }
    });
    var chChips = chans.length > 1 ? el('div', { class: 'tabs' }, chans.map(function (c) {
      return el('button', { class: 'chip' + (c.channelId === channel.channelId ? ' on' : ''), onclick: function () {
        channel = c; try { localStorage.setItem(POS_CH_KEY, c.channelId); } catch (e) { /* */ }
        Array.prototype.forEach.call(chChips.children, function (b) { b.classList.toggle('on', b === this); }, this);
      } }, c.name);
    })) : el('div', { class: 'small muted' }, _t('ช่องทาง: ') + channel.name);

    page(app, _t('ขายหน้าร้าน'), [
      chChips, bar, listEl,
      el('div', { class: 'card pos-sum' },
        el('dl', { class: 'kv' }, el('dt', null, _t('รวมเป็นเงิน')), subEl),
        el('div', { class: 'row', style: 'margin-top:8px' }, el('div', { class: 'grow label' }, _t('ส่วนลดท้ายบิล (บาท)')), discIn),
        el('dl', { class: 'kv', style: 'margin-top:8px' }, el('dt', null, _t('ส่วนลด')), discShow),
        el('div', { class: 'pos-total' }, el('span', null, _t('ยอดสุทธิ')), totalEl)),
      el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:12px' },
        el('div', { class: 'field' }, el('div', { class: 'label' }, _t('วิธีรับเงิน')), payPick), cashBox),
      el('details', { class: 'card pos-more' }, el('summary', null, _t('ข้อมูลลูกค้าบนบิล (ไม่บังคับ)')),
        el('div', { style: 'display:flex;flex-direction:column;gap:10px;margin-top:10px' }, custName, custPhone, note))
    ], footerBtn);
    renderLines();
    setTimeout(function () { bar.input.focus(); }, 100);

    footerBtn.addEventListener('click', function () {
      var c = update();
      if (footerBtn.disabled) return;
      if (c.over.length) { showError({ code: 'INSUFFICIENT_STOCK', message: c.over.map(function (l) { return l.product.name + ' (' + l.product.sku + _t(') พร้อมขายมี ') + l.product.balance.available + _t(' แต่ใส่ ') + l.qty; }).join('\n') }); return; }
      var rows = [[_t('ช่องทาง'), channel.name], [_t('วิธีรับเงิน'), payment === 'CASH' ? _t('เงินสด') : _t('โอนเงิน')], [_t('ยอดสุทธิ'), money(c.total) + _t(' บาท')]];
      if (c.disc) rows.splice(2, 0, [_t('ส่วนลดท้ายบิล'), money(c.disc)]);
      if (payment === 'CASH' && c.cash != null) rows.push([_t('รับเงินมา / ทอน'), money(c.cash) + ' / ' + money(r2(c.cash - c.total))]);
      confirmSheet({
        title: _t('ยืนยันขายและตัดสต๊อก'), confirmText: _t('ยืนยันขาย ') + money(c.total) + _t(' บาท'), rows: rows,
        lines: lines.map(function (l) { var pr = priceOf(l); return { sku: l.product.sku, name: l.product.name, unit: l.product.unit, qty: l.qty, extra: '@' + money(pr) + ' = ' + money(r2(pr * l.qty)), sign: '−' }; })
      }).then(function (ok) {
        if (!ok) return;
        var payload = {
          channelId: channel.channelId, paymentMethod: payment, billDiscount: c.disc || 0, expectedTotal: c.total,
          cashReceived: payment === 'CASH' && c.cash != null ? c.cash : '',
          lines: lines.map(function (l) { return { sku: l.product.sku, qty: l.qty, unitPrice: priceOf(l) }; }),
          customerName: custName.value.trim(), customerPhone: custPhone.value.trim(), note: note.value.trim()
        };
        submitWrite('pos.sale', payload, _t('ขายหน้าร้าน ') + money(c.total) + _t(' บาท')).then(function (d) {
          if (!d) return;
          replaceTop(posResultView, { data: d, channelId: channel.channelId });
        }).catch(showError);
      });
    });
  }

  function posResultView(app, st) {
    var d = st.data;
    beep(true);
    page(app, _t('ขายหน้าร้าน'), [
      el('div', { class: 'card result' },
        el('div', { class: 'big' }, icon('check')),
        el('h2', null, I18N.srv(d.message, 'ขายสำเร็จ')),
        el('div', { class: 'muted', style: 'margin-top:6px' }, _t('เลขบิล (') + d.channelName + ')'),
        el('div', { class: 'doc' }, d.billNo),
        el('div', { class: 'pos-result-total' }, money(d.total) + _t(' บาท')),
        el('div', { class: 'muted' }, d.paymentMethod === 'CASH' ? _t('เงินสด') + (d.cashReceived ? _t(' · รับมา ') + money(d.cashReceived) : '') : _t('โอนเงิน')),
        d.paymentMethod === 'CASH' && d.cashReceived ? el('div', { class: 'pos-change-big' }, _t('เงินทอน '), el('b', null, money(d.change) + _t(' บาท'))) : null,
        el('div', { style: 'margin-top:14px' }, el('button', { class: 'btn btn-outline btn-block', onclick: function () { printBill(d.bill, false); } }, icon('printer'), _t('พิมพ์บิลเงินสด (') + paperSize() + ')'))),
      d.noListPrice && d.noListPrice.length ? el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('สินค้า ') + d.noListPrice.join(', ') + _t(' ยังไม่มีราคาขายหลัก แจ้งผู้ดูแลตั้งราคาเพื่อให้ราคาขึ้นเองครั้งต่อไป'))) : null,
      el('div', { class: 'card' }, el('h3', null, _t('ยอดคงเหลือหลังขาย')),
        (d.lines || []).map(function (l) {
          return el('div', { class: 'row', style: 'padding:8px 0;border-bottom:1px solid var(--line)' },
            el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, l.name), el('div', { class: 'small muted mono' }, l.sku)),
            el('div', { class: 'right' }, el('div', { style: 'font-weight:700' }, '−' + fmt(l.qty) + ' ' + _u(l.unit)), el('div', { class: 'small muted' }, _t('พร้อมขาย ') + fmt(l.available))));
        }))
    ], [
      el('button', { class: 'btn btn-outline', style: 'flex:1', onclick: home }, icon('home'), _t('หน้าหลัก')),
      el('button', { class: 'btn btn-primary', style: 'flex:2', onclick: function () { replaceTop(viewPos, { channelId: st.channelId }); } }, _t('ขายบิลถัดไป'))
    ]);
  }

  /* ================================================================ */
  /* พิมพ์เอกสาร: บิลเงินสด (ขายตรง) / ใบรายการสินค้า (แพลตฟอร์ม)         */
  /* ไม่เก็บเป็นไฟล์ — สร้างจากข้อมูลทุกครั้งที่พิมพ์ (บันทึกเป็น PDF ได้จากหน้าต่างพิมพ์) */
  /* ================================================================ */
  function paperSize() { return String(State.settings.PAPER_SIZE || 'A5').toUpperCase() === 'A4' ? 'A4' : 'A5'; }

  var TH_NUM = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  var TH_POS = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
  function thaiInt(s) {
    s = String(s).replace(/^0+/, '');
    if (!s) return '';
    if (s.length > 6) {
      var head = s.slice(0, s.length - 6), tail = s.slice(-6);
      return thaiInt(head) + 'ล้าน' + thaiInt(tail);
    }
    var out = '', n = s.length;
    for (var i = 0; i < n; i++) {
      var d = Number(s.charAt(i)), pos = n - i - 1;
      if (!d) continue;
      if (pos === 1 && d === 1) out += 'สิบ';
      else if (pos === 1 && d === 2) out += 'ยี่สิบ';
      else if (pos === 0 && d === 1 && n > 1) out += 'เอ็ด';
      else out += TH_NUM[d] + TH_POS[pos];
    }
    return out;
  }
  /** จำนวนเงินเป็นตัวอักษร เช่น 1,469.00 → หนึ่งพันสี่ร้อยหกสิบเก้าบาทถ้วน */
  function bahtText(n) {
    var v = r2(n);
    if (v < 0) return 'ลบ' + bahtText(-v);
    var parts = v.toFixed(2).split('.');
    var baht = thaiInt(parts[0]), st = thaiInt(parts[1]);
    return (baht || (st ? '' : 'ศูนย์')) + (baht || !st ? 'บาท' : '') + (st ? st + 'สตางค์' : 'ถ้วน');
  }

  function thDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/.exec(String(s || ''));
    if (!m) return String(s || '');
    var mon = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][Number(m[2]) - 1];
    return Number(m[3]) + ' ' + mon + ' ' + (Number(m[1]) + 543) + (m[4] ? ' เวลา ' + m[4] + ':' + m[5] + ' น.' : '');
  }

  function docHeader(h, title, stamp) {
    h = h || {};
    return el('div', { class: 'doc-head' },
      el('div', { class: 'doc-shop' },
        el('div', { class: 'doc-shop-name' }, h.name || State.settings.SHOP_NAME || State.settings.COMPANY_NAME || ''),
        h.address ? el('div', null, h.address) : null,
        h.phone || h.taxId ? el('div', null, [h.phone ? 'โทร ' + h.phone : '', h.phone && h.taxId ? '   ' : '', h.taxId ? 'เลขประจำตัวผู้เสียภาษี ' + h.taxId : ''].join('')) : null),
      el('div', { class: 'doc-title' }, el('div', null, title), stamp ? el('div', { class: 'doc-stamp' }, stamp) : null));
  }

  /** บิลเงินสด (DOM สำหรับพิมพ์และแสดงตัวอย่าง) */
  function billDoc(b, copy) {
    var cancelled = b.status === 'CANCELLED';
    var anyDisc = b.items.some(function (it) { return it.lineDiscount > 0; });
    var head = el('tr', null, el('th', { class: 'c-no' }, 'ลำดับ'), el('th', null, 'รายการ'), el('th', { class: 'num' }, 'จำนวน'),
      el('th', { class: 'num' }, 'ราคา/หน่วย'), anyDisc ? el('th', { class: 'num' }, 'ส่วนลด') : null, el('th', { class: 'num' }, 'จำนวนเงิน'));
    var body = b.items.map(function (it, i) {
      var shown = it.lineDiscount > 0 && it.listPrice != null ? it.listPrice : it.unitPrice;
      return el('tr', null, el('td', { class: 'c-no' }, String(i + 1)),
        el('td', null, el('div', null, it.name), el('div', { class: 'doc-sku' }, it.sku)),
        el('td', { class: 'num' }, fmt(it.qty) + ' ' + it.unit), el('td', { class: 'num' }, money(shown)),
        anyDisc ? el('td', { class: 'num' }, it.lineDiscount ? money(it.lineDiscount) : '') : null,
        el('td', { class: 'num' }, money(it.lineTotal)));
    });
    var gross = r2(b.subtotal + b.lineDiscount);
    var sums = [];
    if (b.lineDiscount || b.billDiscount) {
      sums.push(['รวมเป็นเงิน', money(gross)]);
      if (b.lineDiscount) sums.push(['ส่วนลดรายการ', '−' + money(b.lineDiscount)]);
      if (b.billDiscount) sums.push(['ส่วนลดท้ายบิล', '−' + money(b.billDiscount)]);
    }
    var pay = b.paymentMethod === 'CASH' ? 'เงินสด' + (b.cashReceived ? '   รับเงิน ' + money(b.cashReceived) + '   เงินทอน ' + money(b.change) : '') : 'โอนเงิน';
    return el('div', { class: 'doc doc-bill' + (cancelled ? ' is-cancelled' : '') },
      docHeader(b.header, 'บิลเงินสด', cancelled ? 'ยกเลิกแล้ว' : (copy ? 'สำเนา' : 'ต้นฉบับ')),
      el('div', { class: 'doc-meta' },
        el('div', null, el('span', null, 'เลขที่ '), el('b', null, b.billNo)),
        el('div', null, el('span', null, 'วันที่ '), thDate(b.createdAt)),
        el('div', null, el('span', null, 'ลูกค้า '), b.customerName || 'ลูกค้าทั่วไป', b.customerPhone ? '  โทร ' + b.customerPhone : ''),
        el('div', null, el('span', null, 'ช่องทาง '), b.channelName)),
      el('table', { class: 'doc-table' }, el('thead', null, head), el('tbody', null, body)),
      el('div', { class: 'doc-foot' },
        el('div', { class: 'doc-words' }, el('div', { class: 'doc-words-l' }, 'ตัวอักษร'), el('div', null, '(' + bahtText(b.total) + ')'),
          el('div', { class: 'doc-pay' }, 'ชำระโดย ' + pay)),
        el('div', { class: 'doc-sums' },
          sums.map(function (s) { return el('div', { class: 'doc-sum' }, el('span', null, s[0]), el('span', null, s[1])); }),
          el('div', { class: 'doc-sum doc-grand' }, el('span', null, 'ยอดสุทธิ'), el('span', null, money(b.total))))),
      b.note ? el('div', { class: 'doc-note' }, 'หมายเหตุ: ' + b.note) : null,
      el('div', { class: 'doc-sign' },
        el('div', null, el('div', { class: 'doc-line' }), 'ผู้รับเงิน  ' + (b.seller || '')),
        el('div', null, el('div', { class: 'doc-line' }), 'ผู้ซื้อ')),
      b.header && b.header.footer ? el('div', { class: 'doc-thanks' }, b.header.footer) : null);
  }

  /** ใบรายการสินค้า (ออเดอร์แพลตฟอร์ม — ไม่มีราคา) */
  function packingDoc(o, copy) {
    var cancelled = o.status === 'CANCELLED';
    var total = 0;
    var rows = (o.items || []).map(function (it, i) {
      total += it.qty;
      return el('tr', null, el('td', { class: 'c-no' }, String(i + 1)), el('td', { class: 'doc-sku-col' }, it.sku), el('td', null, it.name),
        el('td', { class: 'num' }, fmt(it.qty)), el('td', null, it.unit), el('td', { class: 'c-check' }, el('span', { class: 'doc-box' })));
    });
    var h = { name: State.settings.SHOP_NAME || State.settings.COMPANY_NAME, address: State.settings.SHOP_ADDRESS, phone: State.settings.SHOP_PHONE };
    return el('div', { class: 'doc doc-pack' + (cancelled ? ' is-cancelled' : '') },
      docHeader(h, 'ใบรายการสินค้า', cancelled ? 'ยกเลิกแล้ว' : (copy ? 'สำเนา' : null)),
      el('div', { class: 'doc-meta' },
        el('div', null, el('span', null, 'ช่องทาง '), el('b', null, o.channelName)),
        el('div', null, el('span', null, 'เลขออเดอร์ '), el('b', { class: 'doc-order' }, o.orderNo)),
        el('div', null, el('span', null, 'วันที่แพ็ก '), thDate(o.completedAt || o.createdAt)),
        el('div', null, el('span', null, 'ผู้แพ็ก '), o.createdBy || '')),
      el('table', { class: 'doc-table' },
        el('thead', null, el('tr', null, el('th', { class: 'c-no' }, 'ลำดับ'), el('th', null, 'รหัสสินค้า'), el('th', null, 'รายการ'), el('th', { class: 'num' }, 'จำนวน'), el('th', null, 'หน่วย'), el('th', { class: 'c-check' }, 'ตรวจ'))),
        el('tbody', null, rows)),
      el('div', { class: 'doc-pack-total' }, 'รวม ' + (o.items || []).length + ' รายการ  ·  ' + fmt(total) + ' ชิ้น'),
      el('div', { class: 'doc-sign' },
        el('div', null, el('div', { class: 'doc-line' }), 'ผู้แพ็ก'),
        el('div', null, el('div', { class: 'doc-line' }), 'ผู้ตรวจ')));
  }

  /** สั่งพิมพ์ตามขนาดกระดาษในหน้าตั้งค่า (A4/A5) */
  function printDocNode(node, label) {
    var size = paperSize();
    var root = $('#print-root');
    if (!root) { root = el('div', { id: 'print-root', 'aria-hidden': 'true' }); document.body.appendChild(root); }
    clear(root);
    root.className = 'paper-' + size.toLowerCase();
    root.appendChild(node);
    var st = $('#print-page-style');
    if (!st) { st = el('style', { id: 'print-page-style' }); document.head.appendChild(st); }
    st.textContent = '@page { size: ' + size + ' portrait; margin: ' + (size === 'A4' ? '14mm 14mm 16mm' : '9mm 9mm 12mm') + '; @bottom-right { content: "หน้า " counter(page) "/" counter(pages); font-size: 8pt; color: #555; font-family: \'IBM Plex Sans Thai\', sans-serif; }' +
      (label ? ' @top-right { content: ' + JSON.stringify(String(label).replace(/[\\"]/g, '')) + '; font-size: 8pt; color: #555; font-family: \'IBM Plex Sans Thai\', sans-serif; }' : '') + ' }';
    window.__lastPrint = { size: size, at: Date.now() };
    // Call print synchronously: desktop browsers may suppress delayed print dialogs.
    // The printable DOM and @page rules have already been installed above.
    try {
      if (typeof window.print !== 'function') throw new Error('Printing is unavailable');
      window.print();
    } catch (e) {
      toast('เปิดหน้าต่างพิมพ์ไม่ได้ กรุณาใช้ Ctrl+P (Mac: Cmd+P)', 'error');
    }
  }

  /** ใน LINE บนมือถือ หน้าต่างพิมพ์มักไม่ขึ้น → เสนอเปิดในเบราว์เซอร์ */
  function printGuard(deep) {
    var inLine = false;
    try { inLine = !!(window.liff && liff.isInClient && liff.isInClient()); } catch (e) { inLine = false; }
    if (!inLine) return Promise.resolve('print');
    return sheet(function (close) {
      return [el('h2', null, _t('พิมพ์จากในแอป LINE')),
        el('div', { class: 'msg' }, _t('แอป LINE บนมือถือส่วนใหญ่สั่งพิมพ์ไม่ได้ แนะนำให้เปิดเอกสารนี้ในเบราว์เซอร์ (Chrome/Safari) หรือเปิดระบบบนคอมพิวเตอร์ที่ต่อเครื่องพิมพ์ แล้วไปที่ "บิลและเอกสาร"')),
        el('div', { class: 'actions' },
          el('button', { class: 'btn btn-primary btn-block', onclick: function () { close('open'); } }, _t('เปิดเอกสารนี้ในเบราว์เซอร์')),
          el('button', { class: 'btn btn-outline btn-block', onclick: function () { close('print'); } }, _t('ลองพิมพ์จากเครื่องนี้')),
          el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(null); } }, _t('ปิด')))];
    }).then(function (c) {
      if (c === 'open') {
        try { liff.openWindow({ url: 'https://liff.line.me/' + C.LIFF_ID + '?' + deep, external: true }); } catch (e) { toast(_t('เปิดเบราว์เซอร์ไม่ได้: ') + e.message, 'error'); }
        return null;
      }
      return c;
    });
  }

  function printBill(b, copy) {
    return printGuard('doc=bill&id=' + encodeURIComponent(b.internalOrderId)).then(function (c) { if (c === 'print') printDocNode(billDoc(b, copy), 'บิลเงินสด ' + b.billNo); });
  }
  function printPacking(o, copy) {
    return printGuard('doc=pack&ch=' + encodeURIComponent(o.channelId) + '&no=' + encodeURIComponent(o.orderNo)).then(function (c) { if (c === 'print') printDocNode(packingDoc(o, copy), o.channelName + ' ' + o.orderNo); });
  }

  /** หน้าตัวอย่างเอกสาร (เห็นก่อนพิมพ์) */
  function docPreview(node) {
    return el('div', { class: 'paper-wrap' }, el('div', { class: 'paper paper-' + paperSize().toLowerCase() }, node));
  }

  /* ================================================================ */
  /* บิลและเอกสาร: ยอดขายตรงวันนี้ / พิมพ์บิลซ้ำ / ใบรายการสินค้าแพลตฟอร์ม  */
  /* ================================================================ */
  function viewDocs(app, st) {
    st = st || { tab: 'bills', date: todayStr(0), q: '' };
    var tabs = el('div', { class: 'tabs' },
      el('button', { class: 'chip' + (st.tab === 'bills' ? ' on' : ''), onclick: function () { replaceTop(viewDocs, { tab: 'bills', date: st.date || todayStr(0), q: '' }); } }, _t('บิลขายตรง')),
      el('button', { class: 'chip' + (st.tab === 'pack' ? ' on' : ''), onclick: function () { replaceTop(viewDocs, { tab: 'pack' }); } }, _t('ใบรายการสินค้า (แพลตฟอร์ม)')));
    if (st.tab === 'pack') {
      var plats = platformChannels();
      var pick = st.channel || plats[0];
      var holder = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
      page(app, _t('บิลและเอกสาร'), [tabs, holder]);
      if (!plats.length) { append(holder, el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('ยังไม่มีช่องทางแพลตฟอร์ม')))); return; }
      var bar = scanBar({
        title: _t('สแกนเลขออเดอร์'), placeholder: _t('สแกน / พิมพ์เลขออเดอร์ แล้วกด Enter'),
        onCode: function (no) {
          busy(_t('กำลังค้นหาออเดอร์…'));
          Api.read('order.get', { channelId: pick.channelId, orderNo: no }).then(function (d) { unbusy(); beep(true); go(viewPackingDoc, { order: d.order }); }).catch(showError);
        }
      });
      append(holder, [
        el('div', { class: 'label' }, _t('ช่องทาง')),
        el('div', { class: 'tabs' }, plats.map(function (c) { return el('button', { class: 'chip' + (c.channelId === pick.channelId ? ' on' : ''), onclick: function () { replaceTop(viewDocs, { tab: 'pack', channel: c }); } }, c.name); })),
        el('div', { class: 'field' }, el('div', { class: 'label' }, _t('เลขออเดอร์')), bar),
        el('div', { class: 'hint' }, _t('พิมพ์ใบรายการสินค้าซ้ำของออเดอร์ที่แพ็กแล้ว (ไม่มีราคา — บิล/ใบเสร็จของแพลตฟอร์มเป็นงานของแผนกทำบิล)'))]);
      setTimeout(function () { bar.input.focus(); }, 100);
      return;
    }
    var date = el('input', { class: 'input', type: 'date', value: st.date || todayStr(0), max: todayStr(0) });
    var q = el('input', { class: 'input mono', placeholder: _t('ค้นหาเลขบิล / ชื่อลูกค้า'), value: st.q || '', autocapitalize: 'characters', enterkeyhint: 'search' });
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    function apply() { replaceTop(viewDocs, { tab: 'bills', date: date.value || todayStr(0), q: q.value.trim() }); }
    date.addEventListener('change', apply);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    page(app, _t('บิลและเอกสาร'), [tabs,
      el('div', { class: 'card', style: 'display:flex;flex-direction:column;gap:10px' },
        el('div', { class: 'row' }, el('div', { class: 'field grow' }, el('label', null, _t('วันที่')), date)),
        el('div', { class: 'row' }, el('div', { class: 'grow' }, q), el('button', { class: 'btn btn-primary', style: 'min-height:50px', onclick: apply }, icon('search')))),
      out], null, el('button', { class: 'icon-btn', 'aria-label': _t('รีเฟรช'), onclick: apply }, icon('refresh')));
    append(out, loadingBox());
    Api.read('pos.bills', { date: date.value, q: st.q || '' }).then(function (d) {
      clear(out);
      var s = d.summary;
      append(out, el('div', { class: 'card day-sum' },
        el('div', { class: 'day-sum-head' }, el('span', null, d.date === todayStr(0) ? _t('ยอดขายตรงวันนี้') : _t('ยอดขายตรง ') + (I18N.lang === 'th' ? thDate(d.date) : d.date)), el('span', { class: 'muted small' }, fmt(s.billCount) + _t(' บิล · ') + fmt(s.qty) + _t(' ชิ้น'))),
        el('div', { class: 'day-sum-total' }, money(s.total)),
        el('div', { class: 'day-sum-split' },
          el('div', null, el('div', { class: 'small muted' }, _t('เงินสด (นับลิ้นชัก)')), el('b', null, money(s.cash))),
          el('div', null, el('div', { class: 'small muted' }, _t('โอนเงิน')), el('b', null, money(s.transfer)))),
        s.discount ? el('div', { class: 'small muted' }, _t('ให้ส่วนลดรวม ') + money(s.discount) + _t(' บาท')) : null,
        s.cancelledCount ? el('div', { class: 'small muted' }, _t('ไม่นับบิลที่ยกเลิก ') + fmt(s.cancelledCount) + _t(' ใบ')) : null,
        d.showProfit && s.billCount ? (s.profitCount ? el('div', { class: 'day-sum-profit', style: 'color:' + profitColor(s.profit) }, _t('กำไรประมาณ ') + money(s.profit) + _t(' บาท'),
          s.noProfitCount ? el('div', { class: 'small muted', style: 'font-weight:400' }, _t('(ยังไม่รวม ') + s.noProfitCount + _t(' บิลที่สินค้ายังไม่มีต้นทุน — กรอกต้นทุนได้ที่เมนูการเงิน)')) : null)
          : el('div', { class: 'day-sum-profit small muted', style: 'font-weight:400' }, _t('กำไร: ยังคำนวณไม่ได้ เพราะสินค้าในบิลยังไม่มีต้นทุน (กรอกได้ที่เมนูการเงิน)'))) : null));
      if (st.q) append(out, el('div', { class: 'row' }, el('div', { class: 'grow small muted' }, _t('ผลค้นหา "') + st.q + _t('" (ทุกวัน) — ') + d.items.length + _t(' บิล')),
        el('button', { class: 'chip', onclick: function () { replaceTop(viewDocs, { tab: 'bills', date: st.date, q: '' }); } }, _t('ล้างค้นหา'))));
      if (!d.items.length) { append(out, el('div', { class: 'card empty' }, st.q ? _t('ไม่พบบิล') : _t('ยังไม่มีบิลขายตรงในวันนี้'))); return; }
      append(out, el('div', { class: 'card' }, d.items.map(function (b) {
        var cancelled = b.status === 'CANCELLED';
        return el('button', { class: 'fin-row', onclick: function () { go(viewBillDoc, { internalOrderId: b.internalOrderId }); } },
          el('div', { class: 'grow' },
            el('div', { class: 'mono', style: 'font-weight:600;word-break:break-all' + (cancelled ? ';text-decoration:line-through' : '') }, b.billNo),
            el('div', { class: 'small muted' }, String(b.createdAt).substring(st.q ? 0 : 11, 16) + ' · ' + b.channelName + (b.customerName ? ' · ' + b.customerName : '') + ' · ' + b.seller)),
          el('div', { class: 'right' },
            el('div', { style: 'font-weight:700' + (cancelled ? ';color:var(--ink-3);text-decoration:line-through' : '') }, money(b.total)),
            el('div', { class: 'small' }, cancelled ? el('span', { class: 'badge c-red' }, _t('ยกเลิก', 'badge')) : [el('span', { class: 'badge ' + (b.paymentMethod === 'CASH' ? 'c-green' : 'c-blue') }, I18N.lang === 'th' ? b.paymentLabel : (b.paymentMethod === 'CASH' ? _t('เงินสด') : _t('โอนเงิน'))), b.priceEdited ? el('span', { class: 'badge c-amber', style: 'margin-left:4px' }, _t('มีส่วนลด')) : null])));
      })));
    }).catch(function (e) { clear(out); append(out, errorBox(e)); });
  }

  /** ดูบิล + พิมพ์ซ้ำ (สำเนา) */
  function viewBillDoc(app, st) {
    var holder = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    var btn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1', disabled: true }, icon('printer'), _t('พิมพ์สำเนา (') + paperSize() + ')');
    page(app, _t('บิลเงินสด'), holder, btn);
    append(holder, loadingBox());
    Api.read('pos.bill', { internalOrderId: st.internalOrderId, billNo: st.billNo }).then(function (d) {
      clear(holder);
      var b = d.bill;
      if (b.status === 'CANCELLED') append(holder, el('div', { class: 'banner error' }, icon('alert'), el('div', null, _t('บิลนี้ถูกยกเลิกแล้ว (พิมพ์ได้โดยมีตรา "ยกเลิกแล้ว")'))));
      else if (b.status === 'RETURNED_PARTIAL' || b.status === 'RETURNED_FULL') append(holder, el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('มีการรับคืนสินค้าจากบิลนี้แล้ว — บิลแสดงรายการตอนขาย'))));
      if (I18N.lang !== 'th') append(holder, el('div', { class: 'hint' }, _t('เอกสารที่พิมพ์ออกเป็นภาษาไทย')));
      append(holder, docPreview(billDoc(b, true)));
      btn.disabled = false;
      btn.onclick = function () { printBill(b, true); };
    }).catch(function (e) { clear(holder); append(holder, errorBox(e)); });
  }

  /** ใบรายการสินค้าของออเดอร์แพลตฟอร์ม */
  function viewPackingDoc(app, st) {
    var holder = el('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    var btn = el('button', { class: 'btn btn-primary btn-lg', style: 'flex:1' }, icon('printer'), _t('พิมพ์ใบรายการสินค้า (') + paperSize() + ')');
    page(app, _t('ใบรายการสินค้า'), holder, btn);
    function show(o) {
      clear(holder);
      if (o.status === 'CANCELLED') append(holder, el('div', { class: 'banner error' }, icon('alert'), el('div', null, _t('ออเดอร์นี้ถูกยกเลิกแล้ว'))));
      if (I18N.lang !== 'th') append(holder, el('div', { class: 'hint' }, _t('เอกสารที่พิมพ์ออกเป็นภาษาไทย')));
      append(holder, docPreview(packingDoc(o, !st.fresh)));
      btn.onclick = function () { printPacking(o, !st.fresh); };
    }
    if (st.order) { show(st.order); return; }
    append(holder, loadingBox()); btn.disabled = true;
    Api.read('order.get', { channelId: st.channelId, orderNo: st.orderNo }).then(function (d) { btn.disabled = false; show(d.order); })
      .catch(function (e) { clear(holder); append(holder, errorBox(e)); });
  }

  /* ================================================================ */
  /* ราคาขายหลัก (ADMIN แก้ได้)                                          */
  /* ================================================================ */
  function priceForm(item) {
    return sheet(function (close) {
      var inp = moneyInput(item.salePrice, _t('ราคาต่อ ') + _u(item.unit));
      inp.setAttribute('autofocus', '');
      var note = el('input', { class: 'input', maxLength: 200, value: item.note || '', placeholder: _t('เช่น ราคาโปรเดือนนี้') });
      var err = el('div', { class: 'err-text' });
      var save = el('button', { class: 'btn btn-primary btn-block btn-lg' }, _t('บันทึกราคาขาย'));
      function doSave() {
        var v = parseMoney(inp.value);
        if (v == null) { err.textContent = _t('กรุณาใส่ตัวเลข 0 ขึ้นไป (ทศนิยมไม่เกิน 2 ตำแหน่ง)'); return; }
        save.disabled = true; err.textContent = '';
        submitWrite('product.price.save', { sku: item.sku, salePrice: v, note: note.value.trim() }, _t('ราคาขาย ') + item.sku)
          .then(function (d) { if (d) { productCache = {}; toast(I18N.srv(d.message, 'บันทึกเรียบร้อย'), 'ok'); close(true); } else close(false); })
          .catch(function (e) { save.disabled = false; err.textContent = e.message; beep(false); });
      }
      save.addEventListener('click', doSave);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doSave(); } });
      return [el('h2', null, _t('ราคาขายหลัก')),
        el('div', null, el('div', { style: 'font-weight:600' }, item.name), el('div', { class: 'small muted mono' }, item.sku)),
        el('div', { class: 'field' }, el('label', null, _t('ราคาขายต่อ ') + _u(item.unit) + _t(' (บาท)')), inp),
        el('div', { class: 'hint' }, _t('ราคานี้ขึ้นอัตโนมัติในเมนูขายหน้าร้าน พนักงานยังแก้ราคา/ให้ส่วนลดในแต่ละบิลได้')),
        el('div', { class: 'field' }, el('label', null, _t('หมายเหตุ (ถ้ามี)')), note),
        item.updatedAt ? el('div', { class: 'small muted' }, _t('แก้ล่าสุด ') + item.updatedAt + _t(' โดย ') + item.updatedBy) : null,
        err, save, el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(false); } }, _t('ยกเลิก'))];
    });
  }

  function viewPrices(app, st) {
    st = st || {};
    var out = el('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    var bar = scanBar({ title: _t('สแกนสินค้า'), placeholder: _t('ค้นหา/สแกน SKU หรือชื่อสินค้า'), onCode: function (v) { st.q = v; load(true); } });
    page(app, _t('ราคาขายหลัก'), [
      el('div', { class: 'tabs' },
        el('button', { class: 'chip' + (!st.onlyMissing ? ' on' : ''), onclick: function () { replaceTop(viewPrices, { onlyMissing: false }); } }, _t('ทั้งหมด')),
        el('button', { class: 'chip' + (st.onlyMissing ? ' on' : ''), onclick: function () { replaceTop(viewPrices, { onlyMissing: true }); } }, _t('ยังไม่มีราคา'))),
      bar, out
    ]);
    function open(item) { if (!State.perms.admin) return; priceForm(item).then(function (ok) { if (ok) load(false); }); }
    function load(auto) {
      clear(out); append(out, loadingBox());
      Api.read('product.prices', { q: st.q || '', onlyMissing: !!st.onlyMissing }).then(function (d) {
        clear(out);
        if (auto && d.items.length === 1) open(d.items[0]);
        if (!st.q && d.missingCount && !st.onlyMissing) append(out, el('div', { class: 'banner warn' }, icon('alert'), el('div', null, _t('สินค้า ', 'count') + fmt(d.missingCount) + _t(' รายการยังไม่มีราคาขายหลัก'))));
        if (st.q) append(out, el('div', { class: 'row' }, el('div', { class: 'grow small muted' }, _t('ผลค้นหา "') + st.q + '" — ' + fmt(d.total) + _t(' รายการ')),
          el('button', { class: 'chip', onclick: function () { st.q = ''; load(false); } }, _t('ล้างค้นหา'))));
        if (!d.items.length) { append(out, el('div', { class: 'card empty' }, st.onlyMissing && !st.q ? _t('สินค้าทุกตัวมีราคาขายแล้ว') : _t('ไม่พบสินค้า'))); return; }
        append(out, d.items.map(function (it) {
          return el('button', { class: 'list-btn', onclick: function () { open(it); } },
            el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, it.name), el('div', { class: 'small muted mono' }, it.sku)),
            it.salePrice == null ? el('span', { class: 'badge c-red' }, _t('ยังไม่มีราคา'))
              : el('div', { class: 'right' }, el('div', { style: 'font-weight:700' }, money(it.salePrice)), el('div', { class: 'small muted' }, _t('บาท/') + _u(it.unit))));
        }));
        if (d.truncated) append(out, el('div', { class: 'hint' }, _t('แสดง ') + d.items.length + _t(' รายการแรก — พิมพ์ค้นหาเพื่อหาสินค้าอื่น')));
      }).catch(function (e) { clear(out); append(out, errorBox(e)); });
    }
    load(false);
  }

  /* ================================================================ */
  /* ตั้งค่าระบบ (ADMIN)                                                */
  /* ================================================================ */
  function viewAdmin(app, st) {
    st = st || { tab: 'channels' };
    var tabs = [['channels', _t('ช่องทางขาย')], ['users', _t('พนักงาน')], ['products', _t('สินค้า')], ['settings', _t('ตั้งค่า')], ['system', _t('ตรวจระบบ')]];
    var body = el('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    page(app, _t('ตั้งค่าระบบ'), [el('div', { class: 'tabs' }, tabs.map(function (t) {
      return el('button', { class: 'chip' + (st.tab === t[0] ? ' on' : ''), onclick: function () { replaceTop(viewAdmin, { tab: t[0] }); } }, t[1]);
    })), body]);
    var loading = el('div', { class: 'empty' }, el('div', { class: 'spinner', style: 'margin:0 auto' }));
    append(body, loading);
    function fail(e) { clear(body); append(body, el('div', { class: 'banner error' }, icon('alert'), el('div', null, e.message))); }
    function reload() { replaceTop(viewAdmin, { tab: st.tab }); }

    if (st.tab === 'channels') {
      Api.read('admin.channels', {}).then(function (d) {
        clear(body);
        append(body, el('button', { class: 'btn btn-primary btn-block', onclick: function () { channelForm(null).then(function (s) { if (s) { refreshBoot(); reload(); } }); } }, icon('plus'), _t('เพิ่มช่องทางขาย')));
        d.channels.forEach(function (c) {
          append(body, el('button', { class: 'list-btn', onclick: function () { channelForm(c).then(function (s) { if (s) { refreshBoot(); reload(); } }); } },
            el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, c.name), el('div', { class: 'small muted' }, c.channelId + ' · ' + (c.mode === 'AUTO' ? _t('ขายตรง · บิลเงินสด เลข ') + c.prefix + '-yyyyMMdd-0001' : _t('แพลตฟอร์ม · ใบรายการสินค้า')))),
            el('span', { class: 'badge ' + (c.active ? 'c-green' : 'c-gray') }, c.active ? _t('เปิด') : _t('ปิด', 'state'))));
        });
      }).catch(fail);
    } else if (st.tab === 'users') {
      Api.read('admin.users', {}).then(function (d) {
        clear(body);
        append(body, el('div', { class: 'hint' }, _t('พนักงานใหม่ให้เปิดเมนูคลังสินค้าใน LINE หนึ่งครั้ง แล้วชื่อจะขึ้นที่นี่ในสถานะ "รออนุมัติ"')));
        d.users.sort(function (a, b) { return (a.status === 'PENDING' ? 0 : 1) - (b.status === 'PENDING' ? 0 : 1); }).forEach(function (u) {
          append(body, el('button', { class: 'list-btn', onclick: function () { userForm(u).then(function (s) { if (s) reload(); }); } },
            el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, u.name), el('div', { class: 'small muted' }, (ROLE_LABEL[u.role] || u.role) + ' · LINE: ' + (u.lineName || '-')), el('div', { class: 'small muted mono' }, u.userId)),
            el('span', { class: 'badge ' + (u.active ? 'c-green' : u.status === 'PENDING' ? 'c-amber' : 'c-gray') }, u.status === 'REJECTED' ? 'ปฏิเสธแล้ว' : u.status === 'SUSPENDED' ? 'ระงับ' : u.active ? _t('ใช้งาน') : _t('รออนุมัติ'))));
        });
      }).catch(fail);
    } else if (st.tab === 'products') {
      clear(body);
      append(body, [
        el('button', { class: 'btn btn-primary btn-block', onclick: function () {
          sheet(function (close) {
            var i = el('input', { class: 'input mono', placeholder: _t('สแกน/พิมพ์ SKU ใหม่'), autofocus: true, autocapitalize: 'characters' });
            return [el('h2', null, _t('สร้างสินค้าใหม่')), i, el('button', { class: 'btn btn-primary btn-block', onclick: function () { if (i.value.trim()) close(i.value.trim()); } }, _t('ถัดไป')),
              el('button', { class: 'btn btn-outline btn-block', onclick: function () { Scanner.open({ title: _t('สแกน SKU ใหม่'), onCode: function (c) { close(c); } }); } }, icon('scan'), _t('สแกนด้วยกล้อง'))];
          }).then(function (sku) { if (sku) productForm({ sku: sku.toUpperCase() }, true).then(function (p) { if (p) toast(_t('สร้างสินค้าแล้ว'), 'ok'); }); });
        } }, icon('plus'), _t('สร้างสินค้าใหม่')),
        el('button', { class: 'btn btn-outline btn-block', onclick: function () {
          productPicker({ includeInactive: true, allowEmpty: true }).then(function (p) { if (p) productForm(p, false); });
        } }, icon('search'), _t('ค้นหาและแก้ไขสินค้า')),
        el('button', { class: 'btn btn-outline btn-block', onclick: function () { go(viewPrices, {}); } }, icon('coin'), _t('ราคาขายหลัก'))]);
    } else if (st.tab === 'settings') {
      Api.read('admin.settings', {}).then(function (d) {
        clear(body);
        d.settings.forEach(function (s) {
          append(body, el('button', { class: 'list-btn', disabled: !s.editable, onclick: function () { settingForm(s).then(function (ok) { if (ok) { refreshBoot(); reload(); } }); } },
            el('div', { class: 'grow' }, el('div', { style: 'font-weight:600' }, I18N.setting(s.key, s.description)), el('div', { class: 'small muted' }, s.key), el('div', { style: 'word-break:break-word' + (s.value ? '' : ';color:var(--ink-3)') }, s.value || _t('(ว่าง)'))),
            s.editable ? null : el('span', { class: 'badge c-gray' }, _t('ล็อก'))));
        });
      }).catch(fail);
    } else {
      clear(body);
      var res = el('div');
      var supabaseRes = el('div');
      append(body, [
        el('div', { class: 'card' }, el('dl', { class: 'kv' },
          el('dt', null, _t('เวอร์ชัน')), el('dd', null, State.app.version),
          el('dt', null, _t('เวอร์ชันหน้าจอ')), el('dd', null, I18N.version),
          el('dt', null, 'API'), el('dd', { class: 'small mono' }, C.API_URL),
          el('dt', null, 'Supabase'), el('dd', { class: 'small mono' }, C.SUPABASE_API_URL || _t('ยังไม่ตั้งค่า')),
          el('dt', null, 'LIFF ID'), el('dd', { class: 'mono' }, C.LIFF_ID))),
        el('button', { class: 'btn btn-outline btn-block', onclick: function () {
          clear(supabaseRes); append(supabaseRes, loadingBox());
          connectSupabase().then(function (d) {
            clear(supabaseRes);
            append(supabaseRes, el('div', { class: 'banner ok' }, icon('check'), el('div', null,
              _t('Supabase ยืนยัน LINE ID และอ่านสิทธิ์ผู้ใช้สำเร็จ · ') + (ROLE_LABEL[d.user.role] || d.user.role) + _t(' · ') + d.channels.length + _t(' ช่องทาง'))));
          }).catch(function (e) {
            clear(supabaseRes);
            append(supabaseRes, el('div', { class: 'banner error' }, icon('alert'), el('div', null, e.message)));
          });
        } }, icon('shield'), _t('ทดลองเชื่อมต่อ LINE กับ Supabase')),
        supabaseRes,
        el('button', { class: 'btn btn-primary btn-block', onclick: function () {
          clear(res); append(res, el('div', { class: 'empty' }, el('div', { class: 'spinner', style: 'margin:0 auto' })));
          Api.read('reconcile', {}).then(function (r) {
            clear(res);
            append(res, r.ok ? el('div', { class: 'banner ok' }, icon('check'), el('div', null, _t('ยอดสต๊อกตรงกับประวัติธุรกรรมทุก SKU (') + r.checkedSkus + _t(' SKU) ตรวจเมื่อ ') + r.checkedAt))
              : el('div', { class: 'banner error' }, icon('alert'), el('div', null, _t('พบยอดไม่ตรง ') + r.mismatches.length + _t(' SKU, รายการค้าง ') + r.pendingOperations + ' — ' + r.mismatches.map(function (m) { return m.sku; }).join(', '))));
          }).catch(function (e) { clear(res); append(res, el('div', { class: 'err-text' }, e.message)); });
        } }, icon('shield'), _t('ตรวจความถูกต้องของยอดสต๊อก')), res]);
    }
  }

  function channelForm(c) {
    var isNew = !c; c = c || { mode: 'SCAN', active: true };
    return sheet(function (close) {
      var id = el('input', { class: 'input mono', value: c.channelId || '', readOnly: !isNew, placeholder: _t('เช่น FACEBOOK'), autocapitalize: 'characters' });
      var name = el('input', { class: 'input', value: c.name || '', placeholder: _t('ชื่อที่แสดง') });
      var prefix = el('input', { class: 'input mono', value: c.prefix || '', placeholder: _t('เช่น FB'), autocapitalize: 'characters' });
      var prefixF = el('div', { class: 'field' + (c.mode === 'AUTO' ? '' : ' hidden') }, el('label', null, _t('คำนำหน้าเลขบิล')), prefix);
      var mode = choiceGroup([['SCAN', _t('แพลตฟอร์ม'), _t('สแกนเลขออเดอร์จริง · ใบรายการสินค้า')], ['AUTO', _t('ขายตรง'), _t('ระบบออกเลขบิล · บิลเงินสด')]], c.mode, function (v) { prefixF.classList.toggle('hidden', v !== 'AUTO'); });
      var active = el('input', { type: 'checkbox', checked: c.active !== false, style: 'width:22px;height:22px' });
      var err = el('div', { class: 'err-text' });
      var save = el('button', { class: 'btn btn-primary btn-block btn-lg' }, _t('บันทึก'));
      save.addEventListener('click', function () {
        save.disabled = true; err.textContent = '';
        submitWrite('admin.channel.save', { isNew: isNew, channelId: id.value.trim().toUpperCase(), name: name.value.trim(), mode: mode.value(), prefix: prefix.value.trim().toUpperCase(), active: active.checked, sortOrder: c.sortOrder }, _t('บันทึกช่องทาง ') + name.value)
          .then(function (d) { if (d) { toast(I18N.srv(d.message, 'บันทึกเรียบร้อย'), 'ok'); close(true); } else close(false); })
          .catch(function (e) { save.disabled = false; err.textContent = e.message; });
      });
      return [el('h2', null, isNew ? _t('เพิ่มช่องทางขาย') : _t('แก้ไขช่องทางขาย')),
        el('div', { class: 'field' }, el('label', null, _t('รหัสช่องทาง (A-Z, 0-9)')), id), el('div', { class: 'field' }, el('label', null, _t('ชื่อช่องทาง')), name),
        el('div', { class: 'field' }, el('div', { class: 'label' }, _t('ประเภทช่องทาง')), mode), prefixF,
        el('label', { class: 'row' }, active, _t('เปิดใช้งาน')), err, save, el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(false); } }, _t('ยกเลิก'))];
    });
  }

  function userForm(u) {
    return sheet(function (close) {
      var name = el('input', { class: 'input', value: u.name });
      var role = choiceGroup([['STAFF', _t('พนักงาน'), _t('ทำรายการสต๊อกได้')], ['ADMIN', _t('ผู้ดูแลระบบ'), _t('ทำได้ทุกอย่าง')], ['VIEWER', _t('ดูอย่างเดียว'), _t('ดูยอด/รายงาน')]], u.role);
      var status = u.status || (u.active ? 'APPROVED' : 'PENDING');
      var err = el('div', { class: 'err-text' });
      var actions = el('div', { class: 'actions' });
      function saveStatus(next) {
        if (next === 'REJECTED' || next === 'SUSPENDED') {
          var msg = next === 'REJECTED' ? 'ยืนยันปฏิเสธคำขอของพนักงานคนนี้?' : 'ยืนยันระงับสิทธิ์พนักงานคนนี้?';
          if (!window.confirm(msg)) return;
        }
        Array.prototype.forEach.call(actions.querySelectorAll('button'), function (b) { b.disabled = true; });
        err.textContent = '';
        submitWrite('admin.user.save', { userId: u.userId, name: name.value.trim(), role: role.value(), active: next === 'APPROVED', status: next }, _t('บันทึกพนักงาน ') + name.value)
          .then(function (d) { if (d) { toast(I18N.srv(d.message, 'บันทึกเรียบร้อย'), 'ok'); close(true); } else close(false); })
          .catch(function (e) { Array.prototype.forEach.call(actions.querySelectorAll('button'), function (b) { b.disabled = false; }); err.textContent = e.message; });
      }
      append(actions, el('button', { class: 'btn btn-primary btn-block btn-lg', onclick: function () { saveStatus('APPROVED'); } }, status === 'APPROVED' ? 'บันทึก / เปิดใช้งาน' : 'อนุมัติให้ใช้งาน'));
      if (status === 'PENDING') append(actions, el('button', { class: 'btn btn-outline btn-block', style: 'color:var(--danger)', onclick: function () { saveStatus('REJECTED'); } }, 'ปฏิเสธคำขอ'));
      if (status === 'APPROVED') append(actions, el('button', { class: 'btn btn-outline btn-block', onclick: function () { saveStatus('SUSPENDED'); } }, 'ระงับสิทธิ์'));
      if (status === 'REJECTED' || status === 'SUSPENDED') append(actions, el('div', { class: 'hint' }, 'บัญชีนี้ไม่สามารถเข้าใช้งานได้ จนกว่าจะอนุมัติอีกครั้ง'));
      return [el('h2', null, _t('ข้อมูลพนักงาน')), el('div', { class: 'small muted mono' }, u.userId),
        el('div', { class: 'field' }, el('label', null, _t('ชื่อที่แสดงในประวัติ')), name),
        el('div', { class: 'field' }, el('div', { class: 'label' }, _t('บทบาท')), role),
        el('div', { class: 'hint' }, 'สถานะปัจจุบัน: ' + ({PENDING:'รออนุมัติ',APPROVED:'อนุมัติแล้ว',REJECTED:'ปฏิเสธแล้ว',SUSPENDED:'ระงับสิทธิ์'}[status] || status)),
        err, actions, el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(false); } }, _t('ยกเลิก'))];
    });
  }

  function settingForm(s) {
    return sheet(function (close) {
      var input;
      if (s.key === 'SCAN_MODE') input = choiceGroup([['QTY', _t('สแกนแล้วกรอกจำนวน')], ['EACH', _t('สแกนทีละชิ้น (+1)')]], s.value);
      else if (s.key === 'PAPER_SIZE') input = choiceGroup([['A5', 'A5', _t('บิลทั่วไป ประหยัดกระดาษ')], ['A4', 'A4', _t('เต็มแผ่น เหมาะกับรายการยาว')]], String(s.value).toUpperCase() === 'A4' ? 'A4' : 'A5');
      else input = el(/_REASONS$|_TYPES$|^SHOP_ADDRESS$/.test(s.key) ? 'textarea' : 'input', { class: 'input', value: s.value, placeholder: /^(SHOP_|BILL_)/.test(s.key) ? _t('เว้นว่างได้') : '' });
      var err = el('div', { class: 'err-text' });
      var save = el('button', { class: 'btn btn-primary btn-block btn-lg' }, _t('บันทึก'));
      save.addEventListener('click', function () {
        save.disabled = true;
        var v = typeof input.value === 'function' ? input.value() : input.value;
        submitWrite('admin.setting.save', { key: s.key, value: v }, _t('ตั้งค่า ') + s.key).then(function (d) { if (d) { toast(I18N.srv(d.message, 'บันทึกเรียบร้อย'), 'ok'); close(true); } else close(false); })
          .catch(function (e) { save.disabled = false; err.textContent = e.message; });
      });
      return [el('h2', null, I18N.setting(s.key, s.description)), el('div', { class: 'small muted' }, s.key + (/_REASONS$|_TYPES$/.test(s.key) ? _t(' — คั่นแต่ละรายการด้วยเครื่องหมายจุลภาค ( , )') : '')), input, err, save,
        el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(false); } }, _t('ยกเลิก'))];
    });
  }

  function refreshBoot() {
    return Api.read('bootstrap', {}).then(function (d) { State.settings = d.settings; State.channels = d.channels; State.perms = d.perms; }).catch(function () { });
  }

  /* ================================================================ */
  /* หน้าจอพิเศษ: ยังไม่ตั้งค่า / รออนุมัติ / ผิดพลาด                       */
  /* ================================================================ */
  function viewMessage(app, m) {
    clear(app);
    append(app, el('div', { class: 'boot' }, langButton('lang-btn-boot'),
      el('div', { class: 'boot-logo', style: m.kind === 'error' ? 'background:var(--danger)' : '' }, m.kind === 'error' ? '!' : 'WMS'),
      el('h2', { style: 'margin:0;color:var(--ink)' }, m.title),
      el('p', { style: 'white-space:pre-line;margin:0' }, m.message),
      m.code ? el('div', { class: 'card', style: 'width:100%' }, el('div', { class: 'small muted' }, m.codeLabel || _t('รหัส')), el('div', { class: 'mono', style: 'word-break:break-all;font-weight:600' }, m.code),
        el('button', { class: 'btn btn-outline btn-block', style: 'margin-top:10px', onclick: function () {
          try { navigator.clipboard.writeText(m.code).then(function () { toast(_t('คัดลอกแล้ว'), 'ok'); }); } catch (e) { toast(_t('คัดลอกไม่ได้ กรุณาจดรหัส'), 'error'); }
        } }, _t('คัดลอกรหัส'))) : null,
      el('button', { class: 'btn btn-primary btn-block', onclick: function () { location.reload(); } }, icon('refresh'), m.pending ? _t('ตรวจสอบสถานะอีกครั้ง') : _t('ลองใหม่')),
      el('div', { class: 'small muted', style: 'max-width:320px;text-align:center' }, _t('ระบบใช้บัญชี LINE ที่กำลังเข้าสู่ระบบบนเครื่องนี้ หากเป็นบัญชีคนละคนให้เปิด WMS จาก LINE ของพนักงานคนนั้น'))));
  }

  /* ================================================================ */
  /* Boot                                                               */
  /* ================================================================ */
  /** ลิงก์ตรงไปเอกสาร (เปิดจากปุ่ม "เปิดในเบราว์เซอร์") เช่น ?doc=bill&id=ORD-... */
  function deepLink() {
    var sp;
    try {
      sp = new URLSearchParams(location.search);
      if (!sp.get('doc') && sp.get('liff.state')) sp = new URLSearchParams(String(sp.get('liff.state')).replace(/^[^?]*\?/, ''));
    } catch (e) { return null; }
    var doc = sp.get('doc');
    if (doc === 'bill' && sp.get('id')) return [viewBillDoc, { internalOrderId: sp.get('id') }];
    if (doc === 'pack' && sp.get('ch') && sp.get('no')) return [viewPackingDoc, { channelId: sp.get('ch'), orderNo: sp.get('no') }];
    return null;
  }

  function configured() {
    return C.LIFF_ID && C.API_URL && C.LIFF_ID.indexOf('YOUR_') !== 0 && C.API_URL.indexOf('YOUR_') < 0;
  }

  function appendLoginReset(root) {
    var status = el('p', { class: 'small', role: 'status' });
    var reset = el('button', { type: 'button', class: 'btn btn-outline btn-block', onclick: function () {
      try {
        sessionStorage.removeItem('wms_relogin');
        if (window.liff && liff.isInClient()) {
          liff.closeWindow();
          return;
        }
        if (window.liff && liff.isLoggedIn()) liff.logout();
        location.replace(location.origin + location.pathname);
      } catch (error) {
        status.textContent = _t('รีเซ็ตไม่ได้ กรุณาปิดหน้านี้แล้วเปิด WMS จากลิงก์หลักหรือเมนูใน LINE อีกครั้ง');
      }
    } }, _t('รีเซ็ตการเข้าสู่ระบบ'));
    append(root, reset, status);
  }

  function appendLoginDiagnostics(root, error, attemptedAt) {
    var label = _t('ข้อมูลแจ้งแอดมิน');
    var details = el('textarea', { readOnly: true, rows: 4, 'aria-label': label, style: 'width:100%;white-space:pre-wrap' });
    var status = el('p', { class: 'small', role: 'status' });
    function show(support) {
      support = support || {};
      details.value = [
        _t('เวลา (UTC)') + ': ' + attemptedAt,
        _t('IP ที่เซิร์ฟเวอร์เห็น') + ': ' + (support.ip || _t('ไม่ทราบ')),
        _t('รหัสข้อผิดพลาด') + ': ' + ((error && error.code) || 'LOGIN_ERROR'),
        _t('รหัสอ้างอิง') + ': ' + (support.reference || _t('ไม่ทราบ'))
      ].join('\n');
    }
    function selectDetails() {
      details.focus();
      details.select();
      status.textContent = _t('เลือกข้อความแล้ว กรุณาคัดลอกด้วยตนเอง');
    }
    var copy = el('button', { type: 'button', class: 'btn btn-outline btn-block', onclick: function () {
      if (!navigator.clipboard || !navigator.clipboard.writeText) return selectDetails();
      navigator.clipboard.writeText(details.value).then(function () {
        status.textContent = _t('คัดลอกแล้ว');
      }, selectDetails);
    } }, _t('คัดลอกข้อมูลแจ้งแอดมิน'));
    append(root, el('div', { class: 'card', style: 'width:100%;text-align:start' },
      el('div', { class: 'small muted' }, label), details, copy, status));
    show(error && error.support);
    if (!(error && error.support)) {
      Api.raw('login.diagnostics', {}).then(function (result) { show(result.data); }).catch(function () {});
    }
  }

  function boot() {
    var app = $('#app');
    State.user = null; State.perms = {}; State.settings = {}; State.channels = []; State.app = {};
    if (!configured()) {
      viewMessage(app, { title: _t('ยังไม่ได้ตั้งค่าการเชื่อมต่อ'), message: _t('ผู้ดูแลระบบต้องแก้ไฟล์ config.js ใส่ LIFF_ID และ API_URL ก่อนใช้งาน (ดูคู่มือติดตั้ง ขั้นตอนที่ 7)'), kind: 'error' });
      return;
    }
    var attemptedAt = new Date().toISOString();
    Auth.init().then(function () {
      var identity = liff.getDecodedIDToken();
      if (!identity || !identity.sub) throw appErr('AUTH_EXPIRED', _t('ไม่สามารถยืนยันบัญชี LINE ได้'));
      Pending.useAccount(identity.sub);
      return Api.raw('bootstrap', {});
    }).then(function (j) {
      sessionStorage.removeItem('wms_relogin');
      var d = j.data;
      State.user = d.user; State.perms = d.perms; State.settings = d.settings; State.channels = d.channels; State.app = d.app;
      stack = [[viewHome]];
      var deep = deepLink();
      if (deep) stack.push(deep);
      try { history.replaceState({ d: 1 }, '', deep ? location.pathname : undefined); } catch (e) { /* */ }
      render();
      return checkPending(false).then(function (r) { if (r !== null) render(); });
    }).catch(function (e) {
      if (e && e.code === 'USER_PENDING') {
        viewMessage(app, { title: _t('รอผู้ดูแลอนุมัติ'), message: _t('ระบบลงทะเบียนชื่อ LINE ของคุณ') + (e.details && e.details.name ? ' (' + e.details.name + ')' : '') + _t(' แล้ว\nกรุณาแจ้งผู้ดูแลระบบให้อนุมัติในเมนู ตั้งค่าระบบ > พนักงาน'), code: e.details && e.details.userId, codeLabel: _t('รหัสผู้ใช้ LINE ของคุณ'), pending: true });
      } else {
        viewMessage(app, { title: e && e.code === 'USER_BLOCKED' ? 'บัญชีไม่ได้รับอนุญาต' : _t('เปิดระบบไม่สำเร็จ'), message: (e && e.message) || String(e), kind: 'error' });
      }
      var panel = app.firstElementChild;
      appendLoginReset(panel);
      appendLoginDiagnostics(panel, e, e && e.support && e.support.timestamp || attemptedAt);
    });
  }

  // เปิดให้ทดสอบอัตโนมัติเข้าถึงสถานะได้ (ไม่มีข้อมูลลับ)
  window.__WMS__ = { State: State, Scanner: Scanner, Pending: Pending, bahtText: bahtText };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
