/* การเงิน: ตารางออเดอร์ — สถานะการผูก ที่มาของเงิน และออเดอร์ทดลอง */
(function () {
  'use strict';
  var STATUS = [['', 'ทั้งหมด'], ['unlinked', 'ยังไม่ผูก'], ['fix', 'ต้องแก้'], ['wait', 'รอเงิน'], ['ok', 'เรียบร้อย'], ['trial', 'ทดลอง'], ['cancelled', 'ยกเลิก/คืน'], ['before', 'ก่อนใช้ WMS']];
  var COLOR = { unlinked: 'c-red', fix: 'c-red', wait: 'c-amber', ok: 'c-green', trial: 'c-violet', cancelled: 'c-gray', before: 'c-gray' };
  var REASON = {
    NOT_IN_WMS: 'มียอดจาก Shopee แต่ยังไม่ได้ผูกกับออเดอร์ใน WMS',
    BEFORE_WMS: 'ออเดอร์นี้เกิดก่อนเริ่มใช้ WMS ไม่ต้องผูก ยอดเงินยังนับตามปกติ',
    CANCELLED_WITH_MONEY: 'ออเดอร์ใน WMS ถูกยกเลิก แต่มีเงินโอนเข้ามา',
    WMS_CANCELLED_ONLY: 'ใน WMS ยกเลิกแล้ว แต่ใน Shopee ยังไม่ยกเลิก',
    SHOPEE_CANCELLED: 'Shopee ยกเลิกแล้ว แต่ใน WMS ยังตัดสต๊อกอยู่',
    COST_MISSING: 'ยังไม่มีต้นทุนของสินค้าในออเดอร์นี้',
    NO_ITEMS: 'ออเดอร์นี้ไม่มีรายการสินค้าใน WMS'
  };
  var PARTS = [['goods', 'ราคาสินค้าปกติ'], ['sellerDiscount', 'ส่วนลดจากร้าน'], ['voucher', 'โค้ดส่วนลดร้าน'], ['refund', 'คืนเงินลูกค้า'], ['shipping', 'ค่าส่งสุทธิ'], ['fees', 'ค่าธรรมเนียม Shopee'], ['other', 'รายการอื่นใน Shopee']];

  function mount(root, api, st) {
    var el = api.el, append = api.append, clear = api.clear, t = window._t, version = 0;
    function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
    function amount(n) { return n == null ? '—' : (n < 0 ? '−' : '') + api.money(Math.abs(n)); }
    function signed(n) { return n == null ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + api.money(Math.abs(n)); }
    function tone(n) { return n == null ? '' : 'color:' + (n < 0 ? 'var(--danger)' : 'var(--brand-dark)'); }
    /** กำไร หรือค่าใช้จ่ายทดลอง (แสดงเป็นลบ) */
    function result(r) { return r.trial ? (r.trial.cost == null ? null : -r.trial.cost) : r.profit; }
    function line(label, value, strong) { return el('div', { class: 'fo-line' + (strong ? ' fo-strong' : '') }, el('span', { class: strong ? '' : 'muted' }, label), el('span', null, value)); }
    function badge(key) { return el('span', { class: 'badge ' + COLOR[key] }, t(STATUS.filter(function (s) { return s[0] === key; })[0][1])); }
    function badges(r) { return r.trial ? [badge('trial'), r.status === 'ok' ? null : badge(r.status)] : badge(r.status); }

    var chips = el('div', { class: 'chips' });
    var q = el('input', { class: 'input', placeholder: t('ค้นหาเลขออเดอร์หรือเลขพัสดุ'), 'aria-label': t('ค้นหาเลขออเดอร์หรือเลขพัสดุ'), value: st.q || '', enterkeyhint: 'search' });
    var month = el('select', { class: 'input', 'aria-label': t('เดือนที่สั่งซื้อ') }, el('option', { value: '' }, t('ทุกเดือน')));
    var now = api.today().slice(0, 7).split('-').map(Number);
    for (var i = 0; i < 24; i++) {
      var d = new Date(Date.UTC(now[0], now[1] - 1 - i, 1)).toISOString().slice(0, 7);
      append(month, el('option', { value: d }, api.monthLabel(d)));
    }
    month.value = st.month || '';
    var channel = el('select', { class: 'input', 'aria-label': t('ช่องทางขาย') }, el('option', { value: '' }, t('ทุกช่องทาง')), api.channels.map(function (c) { return el('option', { value: c.channelId }, c.name); }));
    channel.value = st.channelId || '';
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); st.q = q.value.trim(); load(); } });
    month.addEventListener('change', function () { st.month = month.value; load(); });
    channel.addEventListener('change', function () { st.channelId = channel.value; load(); });
    var out = el('div', { class: 'card fo-card' });
    append(root, [
      el('div', { class: 'fo-filters' }, q, month, channel, el('button', { class: 'btn btn-primary', onclick: function () { st.q = q.value.trim(); load(); } }, api.icon('search'), t('ค้นหา'))),
      chips, out
    ]);

    function load() {
      var mine = ++version;
      clear(out); append(out, api.loadingBox());
      return api.read('finance.orders.list', { status: st.status || '', month: st.month || '', channelId: st.channelId || '', q: st.q || '', limit: st.limit || 200 }).then(function (data) {
        if (mine === version) draw(data);
      }).catch(function (e) { if (mine === version) { clear(out); append(out, api.errorBox(e)); } });
    }

    function draw(data) {
      clear(chips); clear(out);
      append(chips, STATUS.map(function (s) {
        var on = (st.status || '') === s[0];
        return el('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: function () { st.status = s[0]; st.open = ''; load(); } }, t(s[1]) + ' ' + api.fmt(data.counts[s[0] || 'all']));
      }));
      if (!data.items.length) { append(out, el('div', { class: 'empty' }, t('ไม่พบออเดอร์ตามที่เลือก'))); return; }
      var body = el('tbody');
      data.items.forEach(function (r) { append(body, rowPair(r)); });
      append(out, el('div', { class: 'fo-scroll' }, el('table', { class: 'fo-table' },
        el('thead', null, el('tr', null,
          el('th', null, t('เลขออเดอร์')), el('th', { class: 'fo-wide' }, t('วันที่สั่งซื้อ')), el('th', { class: 'num fo-wide' }, t('ยอดขาย')),
          el('th', { class: 'num' }, t('เงินเข้า')), el('th', { class: 'num fo-wide' }, t('ต้นทุน')), el('th', { class: 'num fo-wide' }, t('กำไร / ค่าใช้จ่าย')), el('th', null, t('สถานะ')))),
        body,
        el('tfoot', null, el('tr', null, el('td', null, t('รวม') + ' ' + api.fmt(data.total)), el('td', { class: 'fo-wide' }), el('td', { class: 'fo-wide' }),
          el('td', { class: 'num' }, amount(data.totals.received)), el('td', { class: 'fo-wide' }), el('td', { class: 'num fo-wide', style: tone(data.totals.profit - data.totals.trialCost) }, signed(r2(data.totals.profit - data.totals.trialCost))), el('td'))))));
      if (data.truncated) append(out, el('button', { class: 'btn btn-outline btn-block', style: 'margin-top:12px', onclick: function () { st.limit = Math.min((st.limit || 200) + 200, 1000); load(); } },
        t('แสดงเพิ่ม') + ' (' + api.fmt(data.items.length) + '/' + api.fmt(data.total) + ')'));
    }

    function rowPair(r) {
      var open = st.open === r.key, detail = null;
      var btn = el('button', { class: 'fo-open', 'aria-expanded': String(open) }, api.icon('chev'), el('span', { class: 'mono' }, r.orderNo));
      var tr = el('tr', { class: 'fo-row' + (open ? ' on' : ''), onclick: toggle },
        el('td', null, btn, el('div', { class: 'small muted fo-sub' }, r.channelName)), el('td', { class: 'fo-wide' }, r.date || '—'), el('td', { class: 'num fo-wide' }, amount(r.sale)),
        el('td', { class: 'num' }, amount(r.received)), el('td', { class: 'num fo-wide' }, amount(r.cost)), el('td', { class: 'num fo-wide', style: tone(result(r)) }, signed(result(r))), el('td', null, badges(r)));
      function show() { detail = el('tr', { class: 'fo-detail' }, el('td', { colSpan: 7 }, el('div', { class: 'fo-grid' }, moneyCard(r), wmsCard(r), trialCard(r)))); return detail; }
      function toggle() {
        open = !open; st.open = open ? r.key : '';
        tr.classList.toggle('on', open); btn.setAttribute('aria-expanded', String(open));
        if (open) tr.after(show()); else if (detail) { detail.remove(); detail = null; }
      }
      return open ? [tr, show()] : tr;
    }

    function moneyCard(r) {
      var box = el('div', { class: 'fo-box' }, el('h3', null, t('ที่มาของเงิน'))), parts = r.income && r.income.details;
      if (parts) {
        PARTS.forEach(function (p) { if (parts[p[0]]) append(box, line(t(p[1]), amount(parts[p[0]]))); });
      } else {
        append(box, line(t('ยอดขาย'), amount(r.sale)));
        if (r.income) append(box, [line(t('ค่าธรรมเนียม Shopee'), amount(-r.income.fees)), el('div', { class: 'small muted' }, t('อยากเห็นค่าส่งและส่วนลด ให้เลือกไฟล์รายรับเดิมในเมนูนำเข้าเอกสารอีกครั้ง ยอดเงินจะไม่เปลี่ยน'))]);
        else if (r.source === 'manual' && r.sale != null) append(box, line(t('ค่าธรรมเนียม/ส่วนลดที่ถูกหัก'), amount(r2(r.received - r.sale))));
      }
      if (r.income && r.adjustments.length) append(box, line(t('Shopee โอน'), amount(r.income.amount)));
      r.adjustments.forEach(function (a) { append(box, line(t('รายการปรับปรุง') + ' ' + a.date, amount(a.amount))); });
      if (r.received == null) append(box, el('div', { class: 'small muted' }, t('ยังไม่พบเงินโอนของออเดอร์นี้')));
      else append(box, line(t('เงินเข้าบัญชี') + (r.receivedDate ? ' ' + r.receivedDate : ''), amount(r.received), true));
      if (r.received != null && r.internalOrderId && !r.trial) append(box, [line(t('ต้นทุนสินค้า'), r.cost == null ? '—' : amount(-r.cost)), line(t('กำไร'), signed(r.profit), true)]);
      return box;
    }

    function wmsCard(r) {
      var box = el('div', { class: 'fo-box' }, el('h3', null, t('ออเดอร์ใน WMS')));
      if (r.reason) append(box, el('div', { class: 'banner ' + (r.status === 'unlinked' || r.status === 'fix' ? 'error' : 'info') }, t(REASON[r.reason])));
      if (!r.internalOrderId) {
        if (r.status === 'cancelled') { append(box, el('div', { class: 'small muted' }, t('ยกเลิกใน Shopee แล้ว ไม่ต้องทำอะไร'))); return box; }
        if (r.suggestion) append(box, [
          el('div', null, el('div', { class: 'small muted' }, t(r.suggestion.by === 'ORDER_NO' ? 'เลขออเดอร์ตรงกับ' : 'เลขพัสดุตรงกับ')), el('div', { class: 'mono' }, r.suggestion.orderNo + ' · ' + api.fmt(r.suggestion.totalQty) + t(' ชิ้น'))),
          el('button', { class: 'btn btn-primary btn-block', onclick: function () { link(r, r.suggestion); } }, t('ผูกกับออเดอร์นี้'))]);
        else if (r.status === 'unlinked') append(box, el('div', { class: 'small muted' }, t('ไม่เจอเลขออเดอร์หรือเลขพัสดุที่ตรงกัน')));
        append(box, el('button', { class: 'btn btn-outline btn-block', onclick: function () { pick(r); } }, t('ค้นหาออเดอร์เอง')));
        return box;
      }
      append(box, line(t('เลขออเดอร์ใน WMS'), r.wmsOrderNo));
      if (r.tracking && r.tracking !== r.wmsOrderNo) append(box, line(t('เลขพัสดุ'), r.tracking));
      append(box, r.lines.map(function (l) { return line(l.name + ' × ' + api.fmt(l.qty), l.unitCost == null ? t('ยังไม่มีต้นทุน') : amount(l.lineCost)); }));
      if (r.missingCost.length) append(box, el('button', { class: 'btn btn-outline btn-block', onclick: api.openCosts }, t('กรอกต้นทุนสินค้า')));
      if (r.orderStatus !== 'CANCELLED' && r.source !== 'shopee') append(box, el('button', { class: 'btn btn-outline btn-block', onclick: function () { api.openPayment(r.internalOrderId); } }, t(r.source === 'manual' ? 'แก้ไขยอดเงิน' : 'กรอกยอดเงินเอง')));
      if (r.manualLink) append(box, el('button', { class: 'btn btn-outline btn-block', onclick: function () { unlink(r); } }, t('ยกเลิกการผูก')));
      return box;
    }

    function trialCard(r) {
      if (!r.internalOrderId || r.orderStatus === 'CANCELLED') return null;
      var saved = r.trial, form = el('div', { class: 'fo-form' });
      var on = el('input', { type: 'checkbox', checked: !!saved });
      var paid = el('input', { class: 'input', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': t('เงินที่เราจ่ายไป (บาท)'), value: saved ? String(saved.paid) : r.sale == null ? '' : String(r.sale) });
      var returned = el('input', { type: 'checkbox', checked: !!(saved && saved.returned) }), recorded = el('input', { type: 'checkbox', checked: !!(saved && saved.inExpenses) });
      var calc = el('div', { 'aria-live': 'polite' }), err = el('div', { class: 'err-text' });
      function update() {
        clear(calc); err.textContent = '';
        var p = api.parseMoney(paid.value);
        if (p == null) { append(calc, line(t('ค่าใช้จ่ายทดลอง'), '—', true)); return; }
        append(calc, line(t('เงินที่เราจ่ายไป (บาท)'), amount(p)));
        append(calc, line(t('เงินที่ได้กลับ'), r.received == null ? t('รอเงิน') : amount(-r.received)));
        if (!returned.checked) append(calc, line(t('ต้นทุนสินค้า'), amount(r.cost)));
        var cost = r.received == null || (!returned.checked && r.cost == null) ? null : r2(p - r.received + (returned.checked ? 0 : r.cost));
        append(calc, line(t('ค่าใช้จ่ายทดลอง'), amount(cost), true));
      }
      [paid, returned].forEach(function (x) { x.addEventListener('input', update); });
      function save() {
        var p = api.parseMoney(paid.value);
        if (p == null) { err.textContent = t('กรุณาใส่จำนวนเงินให้ถูกต้อง'); paid.focus(); return; }
        run('finance.orders.trial', { internalOrderId: r.internalOrderId, on: true, paid: p, returned: returned.checked, inExpenses: recorded.checked }, t('บันทึกออเดอร์ทดลองแล้ว'));
      }
      append(form, [el('label', { class: 'field' }, el('span', { class: 'small muted' }, t('เงินที่เราจ่ายไป (บาท)')), paid), err,
        el('label', { class: 'fo-check' }, returned, el('span', null, t('ได้ของกลับมาแล้ว (ใช้คิดเงินเท่านั้น ไม่เพิ่มสต๊อก)'))),
        el('label', { class: 'fo-check' }, recorded, el('span', null, t('เงินนี้บันทึกในค่าใช้จ่ายแล้ว'))), calc,
        el('button', { class: 'btn btn-primary btn-block', onclick: save }, t('บันทึกออเดอร์ทดลอง'))]);
      form.hidden = !on.checked;
      on.addEventListener('change', function () {
        if (on.checked) { form.hidden = false; return; }
        if (!saved) { form.hidden = true; return; }
        on.checked = true;
        api.confirm({ title: t('เลิกเป็นออเดอร์ทดลอง?'), banner: t('ออเดอร์นี้จะกลับไปนับเป็นยอดขายตามปกติ'), confirmText: t('เลิกเป็นออเดอร์ทดลอง') }).then(function (yes) {
          if (yes) run('finance.orders.trial', { internalOrderId: r.internalOrderId, on: false }, t('กลับเป็นออเดอร์ปกติแล้ว'));
        });
      });
      update();
      return el('div', { class: 'fo-box' }, el('label', { class: 'fo-check fo-head' }, on, el('h3', null, t('ออเดอร์ทดลอง'))),
        el('div', { class: 'small muted' }, t('ไม่นับเป็นยอดขาย แต่เงินเข้าบัญชียังแสดงเหมือนเดิม')), form);
    }

    function run(action, payload, done, openKey) {
      api.busy();
      return api.read(action, payload).then(function () {
        api.unbusy(); api.toast(done, 'ok'); if (openKey) st.open = openKey;
        return load();
      }).catch(function (e) { api.unbusy(); api.showError(e); });
    }
    function link(r, target) {
      return api.confirm({ title: t('ผูกออเดอร์นี้?'), banner: t('การผูกไม่ตัดสต๊อกและไม่เปลี่ยนยอดเงิน'), confirmText: t('ผูกออเดอร์'),
        rows: [['Shopee', r.orderNo], ['WMS', target.orderNo], [t('เงินเข้า'), amount(r.received)], [t('จำนวน'), api.fmt(target.totalQty)]] }).then(function (yes) {
        if (yes) return run('finance.orders.link', { channelId: r.channelId, orderNo: r.orderNo, internalOrderId: target.internalOrderId }, t('ผูกออเดอร์แล้ว'), 'O|' + target.internalOrderId);
      });
    }
    function unlink(r) {
      api.confirm({ title: t('ยกเลิกการผูก?'), banner: t('ยอดเงินยังอยู่ครบ และผูกใหม่ได้ภายหลัง'), confirmText: t('ยกเลิกการผูก'), rows: [['Shopee', r.orderNo], ['WMS', r.wmsOrderNo]] }).then(function (yes) {
        if (yes) run('finance.orders.unlink', { channelId: r.channelId, orderNo: r.orderNo }, t('ยกเลิกการผูกแล้ว'), 'S|' + r.channelId + '|' + r.orderNo);
      });
    }
    function pick(r) {
      api.sheet(function (close) {
        var input = el('input', { class: 'input', placeholder: t('ค้นหาเลขออเดอร์หรือเลขพัสดุ'), 'aria-label': t('ค้นหาเลขออเดอร์หรือเลขพัสดุ'), autofocus: true }), list = el('div'), turn = 0;
        function search() {
          var mine = ++turn; clear(list); append(list, api.loadingBox());
          api.read('finance.orders.candidates', { channelId: r.channelId, q: input.value.trim() }).then(function (d) {
            if (mine !== turn) return;
            clear(list);
            append(list, d.items.length ? d.items.map(function (o) {
              return el('button', { class: 'fin-row', onclick: function () { close(o); } }, el('div', { class: 'grow' }, el('div', { class: 'mono' }, o.orderNo), el('div', { class: 'small muted' }, o.date + ' · ' + api.fmt(o.totalQty) + t(' ชิ้น'))));
            }) : el('div', { class: 'empty' }, t('ไม่พบออเดอร์ที่ผูกได้')));
          }).catch(function (e) { if (mine === turn) { clear(list); append(list, api.errorBox(e)); } });
        }
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); search(); } });
        search();
        return [el('h2', null, t('เลือกออเดอร์ใน WMS')), el('div', { class: 'small muted' }, 'Shopee ' + r.orderNo), el('div', { class: 'row' }, el('div', { class: 'grow' }, input), el('button', { class: 'btn btn-primary', onclick: search }, t('ค้นหา'))), list,
          el('button', { class: 'btn btn-outline btn-block', onclick: function () { close(null); } }, t('ปิด'))];
      }).then(function (o) { if (o) link(r, o); });
    }
    load();
  }
  window.WmsFinanceOrders = { mount: mount };
}());
