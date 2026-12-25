type Row = Record<string, any>;
const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const str = (v: unknown) => v == null ? '' : String(v);
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
const thaiDay = (v: unknown) => { const t = v ? new Date(str(v)).getTime() : NaN; return Number.isFinite(t) ? new Date(t + 7 * 3600000).toISOString().slice(0, 10) : ''; };
const groupKey = (channel: unknown, external: unknown) => str(channel) + '|' + str(external);

/** What the trial really cost. Null means a figure is still missing, never a guess. */
export function trialCost(paid: number, received: number | null, cost: number | null, returned: boolean): number | null {
  if (received == null || (!returned && cost == null)) return null;
  return r2(paid - received + (returned ? 0 : num(cost)));
}

/** One row per WMS order, plus one per imported Shopee order that has no WMS order. */
export function buildOrderRows(all: Record<string, Row[]>): Row[] {
  const channelName = Object.fromEntries(all.channels.map((c) => [c.channel_id, c.channel_name]));
  const costBy = new Map(all.fin_costs.map((c) => [c.sku, num(c.unit_cost)]));
  const finBy = new Map(all.fin_orders.map((f) => [f.internal_order_id, f]));
  const trialBy = new Map(all.order_trials.map((t) => [t.internal_order_id, t]));
  const itemsBy = new Map<string, Row[]>();
  for (const it of all.order_items) itemsBy.set(it.internal_order_id, [...(itemsBy.get(it.internal_order_id) || []), it]);

  const groups = new Map<string, Row>();
  for (const e of all.document_import_entries) {
    const key = groupKey(e.channel_id, e.external_order_id);
    const g = groups.get(key) || { channelId: e.channel_id, orderNo: e.external_order_id, internalOrderId: '', tracking: '', sale: null, income: null, adjustments: [] };
    g.internalOrderId ||= e.internal_order_id || ''; g.tracking ||= e.tracking_number || '';
    if (e.kind === 'orders') g.sale = e; else if (e.kind === 'income') g.income = e; else g.adjustments.push(e);
    groups.set(key, g);
  }
  const byInternal = new Map([...groups.values()].filter((g) => g.internalOrderId).map((g) => [g.internalOrderId, g]));
  const linkable = all.orders.filter((o) => o.order_status !== 'CANCELLED' && !byInternal.has(o.internal_order_id) && !finBy.has(o.internal_order_id));

  // Shopee orders placed before the first WMS order have nothing to link to.
  const firstWmsDay = all.orders.map((o) => thaiDay(o.created_at)).filter(Boolean).sort()[0] || '';

  function row(o: Row | null, g: Row | null): Row {
    const fin = o ? finBy.get(o.internal_order_id) : null, trial = o ? trialBy.get(o.internal_order_id) : null;
    const adjustment = r2((g?.adjustments || []).reduce((s: number, a: Row) => s + num(a.amount), 0));
    const income = g?.income || null;
    const received = income ? r2(num(income.amount) + adjustment) : fin ? r2(num(fin.received_amount)) : null;
    const lines = (o ? itemsBy.get(o.internal_order_id) || [] : []).map((it) => {
      const qty = num(it.quantity) - num(it.returned_qty), unitCost = costBy.has(it.sku) ? costBy.get(it.sku)! : null;
      return { sku: it.sku, name: it.product_name, qty, unitCost, lineCost: unitCost == null ? null : r2(unitCost * qty) };
    });
    const missingCost = lines.filter((l) => l.qty > 0 && l.unitCost == null).map((l) => l.sku);
    const cost = fin && !income ? r2(num(fin.cost_amount)) : !lines.length || missingCost.length ? null : r2(lines.reduce((s, l) => s + num(l.lineCost), 0));
    const shopeeCancelled = !!g?.sale?.details?.cancelled, wmsCancelled = o?.order_status === 'CANCELLED';
    const hasMoney = received != null && received !== 0;

    let status = 'ok', reason = '';
    if (!o) {
      if (shopeeCancelled && !hasMoney) status = 'cancelled'; else { status = 'unlinked'; reason = 'NOT_IN_WMS'; }
    } else if (wmsCancelled) {
      if (hasMoney) { status = 'fix'; reason = 'CANCELLED_WITH_MONEY'; }
      else if (g?.sale && !shopeeCancelled) { status = 'fix'; reason = 'WMS_CANCELLED_ONLY'; }
      else status = 'cancelled';
    } else if (shopeeCancelled && o.order_status !== 'RETURNED_FULL') { status = 'fix'; reason = 'SHOPEE_CANCELLED'; }
    else if (received == null) { status = o.order_status === 'RETURNED_FULL' ? 'cancelled' : 'wait'; }
    else if (cost == null) { status = 'fix'; reason = missingCost.length ? 'COST_MISSING' : 'NO_ITEMS'; }

    let suggestion = null;
    if (!o && status === 'unlinked') {
      const same = linkable.filter((x) => x.channel_id === g!.channelId);
      const exact = same.filter((x) => x.external_order_id === g!.orderNo);
      const found = exact.length ? exact : same.filter((x) => g!.tracking && (x.external_order_id === g!.tracking || x.tracking_number === g!.tracking));
      if (found.length === 1) suggestion = { internalOrderId: found[0].internal_order_id, orderNo: found[0].external_order_id,
        totalQty: num(found[0].total_qty), by: exact.length ? 'ORDER_NO' : 'TRACKING' };
    }
    const date = str(g?.sale?.event_date) || thaiDay(o?.created_at) || str(income?.event_date || g?.adjustments[0]?.event_date);
    if (status === 'unlinked' && !suggestion && date && date < firstWmsDay) { status = 'before'; reason = 'BEFORE_WMS'; }
    const paid = trial ? r2(num(trial.paid_amount)) : null;
    return {
      key: o ? 'O|' + o.internal_order_id : 'S|' + groupKey(g!.channelId, g!.orderNo),
      internalOrderId: o?.internal_order_id || '', channelId: o?.channel_id || g!.channelId,
      channelName: channelName[o?.channel_id || g!.channelId] || o?.channel_id || g!.channelId,
      orderNo: g?.orderNo || o!.external_order_id, wmsOrderNo: o?.external_order_id || '',
      manualLink: !!(o && g && g.orderNo !== o.external_order_id), tracking: g?.tracking || o?.tracking_number || '',
      date, shipDate: thaiDay(o?.created_at),
      sale: g?.sale ? r2(num(g.sale.amount)) : fin ? r2(num(fin.sale_price)) : null,
      received, receivedDate: str(income?.event_date || fin?.received_date),
      income: income ? { amount: r2(num(income.amount)), fees: r2(num(income.fee_amount)), details: income.details || null } : null,
      adjustments: (g?.adjustments || []).map((a: Row) => ({ date: str(a.event_date), amount: r2(num(a.amount)) })),
      source: g ? 'shopee' : fin ? 'manual' : '', cost, lines, missingCost, orderStatus: o?.order_status || '',
      status, reason, suggestion,
      trial: trial ? { paid, returned: !!trial.goods_returned, inExpenses: !!trial.paid_in_expenses, cost: trialCost(paid!, received, cost, !!trial.goods_returned) } : null,
      profit: trial || received == null || cost == null || !o ? null : r2(received - cost),
    };
  }
  const out = all.orders.map((o) => row(o, byInternal.get(o.internal_order_id) || null));
  for (const g of groups.values()) if (!g.internalOrderId) out.push(row(null, g));
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
}

export const STATUSES = ['unlinked', 'fix', 'wait', 'ok', 'trial', 'cancelled', 'before'];
const inStatus = (r: Row, s: string) => s === 'trial' ? !!r.trial : s === 'ok' ? r.status === 'ok' && !r.trial : r.status === s;

export function filterOrderRows(rows: Row[], p: Row) {
  const q = str(p.q).toUpperCase().replace(/\s+/g, ''), month = str(p.month), channel = str(p.channelId).toUpperCase();
  const base = rows.filter((r) => (!channel || r.channelId === channel) && (!month || r.date.startsWith(month)) &&
    (!q || [r.orderNo, r.wmsOrderNo, r.tracking, r.internalOrderId].some((v) => str(v).toUpperCase().includes(q))));
  const counts: Row = { all: base.length };
  for (const s of STATUSES) counts[s] = base.filter((r) => inStatus(r, s)).length;
  const matched = p.status && STATUSES.includes(p.status) ? base.filter((r) => inStatus(r, p.status)) : base;
  const limit = Math.min(Math.max(num(p.limit) || 200, 1), 1000);
  const sum = (f: (r: Row) => number | null) => r2(matched.reduce((s, r) => s + num(f(r)), 0));
  return { items: matched.slice(0, limit), total: matched.length, truncated: matched.length > limit, counts,
    totals: { received: sum((r) => r.received), profit: sum((r) => r.profit), trialCost: sum((r) => r.trial?.cost ?? 0) } };
}

/** Trial money for the cash summary: paid in full as expense, because the payout is already in income. */
export function trialExpenses(rows: Row[], from: string, to: string): Row[] {
  return rows.filter((r) => r.trial && !r.trial.inExpenses && r.trial.paid > 0 && r.date >= from && r.date < to)
    .map((r) => ({ month: r.date.slice(0, 7), kind: 'expense', category: 'ออเดอร์ทดลอง', amount: r.trial.paid, count: 1, source: r.orderNo, channelName: r.channelName }));
}

/** Cost of goods sent out, by the month they left the warehouse. Unknown costs are listed, never guessed. */
export function productCosts(rows: Row[], from: string, to: string): { items: Row[]; missing: Row[] } {
  const items = new Map<string, Row>(), missing = new Map<string, Row>();
  const add = (month: string, key: string, name: string, qty: number, amount: number) => {
    const k = month + '|' + key, x = items.get(k) || { month, kind: 'expense', category: 'Product Cost', amount: 0, count: 0, auto: true, name, qty: 0 };
    x.amount = r2(x.amount + amount); x.count++; x.qty += qty; items.set(k, x);
  };
  for (const r of rows) {
    if (!r.internalOrderId || r.orderStatus === 'CANCELLED' || r.trial?.returned || r.shipDate < from || r.shipDate >= to) continue;
    const month = r.shipDate.slice(0, 7), lines = r.lines.filter((l: Row) => l.qty > 0);
    const known = r2(lines.reduce((s: number, l: Row) => s + num(l.lineCost), 0));
    // A manually recorded order keeps the cost saved with it.
    if (r.source === 'manual' && r.cost !== known) { if (r.cost) add(month, r.key, r.orderNo, lines.reduce((s: number, l: Row) => s + l.qty, 0), r.cost); continue; }
    for (const l of lines) {
      if (l.unitCost == null) { const m = missing.get(l.sku) || { sku: l.sku, name: l.name, qty: 0 }; m.qty += l.qty; missing.set(l.sku, m); }
      else add(month, l.sku, l.name, l.qty, l.lineCost);
    }
  }
  return { items: [...items.values()].sort((a, b) => a.month.localeCompare(b.month) || a.name.localeCompare(b.name)), missing: [...missing.values()] };
}

/** Table → unique column, so paged reads never skip or repeat a row. */
export const ORDER_TABLES: Record<string, string> = { orders: 'internal_order_id', order_items: 'order_item_id', channels: 'channel_id', fin_orders: 'internal_order_id',
  fin_costs: 'sku', document_import_entries: 'id', order_trials: 'internal_order_id' };
export async function loadOrderTables(load: (table: string, orderBy: string) => Promise<Row[]>): Promise<Record<string, Row[]>> {
  return Object.fromEntries(await Promise.all(Object.entries(ORDER_TABLES).map(async ([t, key]) => [t, await load(t, key)])));
}
const MESSAGES: Record<string, string> = {
  IMPORT_NOT_FOUND: 'ไม่พบรายการนำเข้านี้ กรุณารีเฟรช', ALREADY_LINKED: 'ออเดอร์นี้ผูกแล้ว กรุณารีเฟรช', NOT_LINKED: 'ออเดอร์นี้ยังไม่ได้ผูก กรุณารีเฟรช',
  LINK_INVALID_ORDER: 'ออเดอร์ใน WMS ถูกยกเลิกหรือคนละช่องทาง ใช้ไม่ได้', FINANCE_EXISTS: 'ออเดอร์ WMS นี้กรอกยอดเงินเองไว้แล้ว ผูกไม่ได้เพราะเงินจะซ้ำ',
  LINK_CONFLICT: 'ออเดอร์ WMS นี้ผูกกับออเดอร์ Shopee อื่นแล้ว', LINK_NUMBER_MATCHES: 'เลขออเดอร์ตรงกันอยู่แล้ว ยกเลิกการผูกไม่ได้',
  TRIAL_EXISTS: 'กรุณาปิดออเดอร์ทดลองก่อนยกเลิกการผูก', ORDER_NOT_FOUND: 'ไม่พบออเดอร์ในระบบ', INVALID_AMOUNT: 'จำนวนเงินไม่ถูกต้อง',
};

export async function financeOrders(db: any, action: string, p: Row, user: Row, load: (table: string, orderBy: string) => Promise<Row[]>) {
  const fail = (code: string) => { throw Object.assign(new Error(MESSAGES[code] || 'ทำรายการไม่สำเร็จ กรุณาลองใหม่'), { orderCode: code }); };
  if (user.role !== 'ADMIN') throw Object.assign(new Error('ไม่มีสิทธิ์ใช้งานคำสั่งนี้'), { orderCode: 'FORBIDDEN' });
  const call = async (fn: string, args: Row) => {
    const { data, error } = await db.rpc(fn, args);
    if (error) fail(Object.keys(MESSAGES).find((k) => str(error.message).includes(k)) || 'DATABASE_ERROR');
    return data;
  };
  const who = { p_user: user.id, p_name: user.name }, channel = str(p.channelId), orderNo = str(p.orderNo), internal = str(p.internalOrderId);
  if (action === 'finance.orders.link') return await call('wms_link_import_order', { p_channel: channel, p_external: orderNo, p_internal: internal, ...who });
  if (action === 'finance.orders.unlink') return await call('wms_unlink_import_order', { p_channel: channel, p_external: orderNo, ...who });
  if (action === 'finance.orders.trial') {
    const paid = Number(p.paid);
    if (p.on && (p.paid == null || p.paid === '' || !Number.isFinite(paid) || paid < 0 || paid > 1e8 || Math.abs(paid * 100 - Math.round(paid * 100)) > 1e-5)) fail('INVALID_AMOUNT');
    return await call('wms_set_order_trial', { p_internal: internal, p_on: !!p.on, p_paid: p.on ? r2(paid) : null, p_returned: !!p.returned, p_in_expenses: !!p.inExpenses, ...who });
  }
  const all = await loadOrderTables(load);
  if (action === 'finance.orders.list') return filterOrderRows(buildOrderRows(all), p);
  if (action === 'finance.orders.candidates') {
    const q = str(p.q).toUpperCase().replace(/\s+/g, '');
    const taken = new Set([...all.fin_orders, ...all.document_import_entries].map((x) => x.internal_order_id).filter(Boolean));
    const free = all.orders.filter((o) => o.channel_id === channel && o.order_status !== 'CANCELLED' && !taken.has(o.internal_order_id) &&
      (!q || [o.external_order_id, o.tracking_number, o.internal_order_id].some((v) => str(v).toUpperCase().includes(q))));
    free.sort((a, b) => str(b.created_at).localeCompare(str(a.created_at)));
    return { items: free.slice(0, 30).map((o) => ({ internalOrderId: o.internal_order_id, orderNo: o.external_order_id, totalQty: num(o.total_qty), date: thaiDay(o.created_at) })), total: free.length };
  }
  return fail('UNKNOWN_ACTION');
}
