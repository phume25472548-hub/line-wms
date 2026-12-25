const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict'),{stripTypeScriptTypes}=require('node:module');
const load=f=>import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(fs.readFileSync(path.join(__dirname,'../supabase/functions/line-wms-api',f),'utf8'))).toString('base64'));
const order=(id,no,x={})=>({internal_order_id:id,channel_id:'SP',external_order_id:no,order_status:'COMPLETED',created_at:'2026-10-09T18:30:00Z',total_qty:1,...x});
const entry=(kind,no,amount,x={})=>({channel_id:'SP',kind,external_order_id:no,internal_order_id:null,event_date:'2026-10-09',amount,fee_amount:0,...x});
const data=x=>({orders:[],order_items:[],channels:[{channel_id:'SP',channel_name:'Shopee'}],fin_orders:[],fin_costs:[{sku:'A',unit_cost:120}],document_import_entries:[],order_trials:[],...x});
const item=(id,x={})=>({internal_order_id:id,sku:'A',product_name:'A',quantity:1,returned_qty:0,...x});

test('trial cost',async()=>{const {trialCost}=await load('order-table.ts');
 assert.equal(trialCost(500,430,120,false),190);assert.equal(trialCost(500,430,120,true),70);assert.equal(trialCost(500,430,null,true),70);
 assert.equal(trialCost(500,null,120,false),null);assert.equal(trialCost(500,430,null,false),null);assert.equal(trialCost(0.3,0.1,0,false),0.2);});

test('statuses, money and suggestions',async()=>{const {buildOrderRows}=await load('order-table.ts');
 const rows=buildOrderRows(data({orders:[order('O1','S1'),order('O2','S2'),order('O3','TRACK3'),order('O4','S4',{order_status:'CANCELLED'}),order('O5','S5'),order('O6','S6'),order('O7','S7')],
  order_items:['O1','O2','O3','O5','O7'].map(i=>item(i)).concat(item('O6',{sku:'NOCOST'})),
  fin_orders:[{internal_order_id:'O7',sale_price:300,received_amount:280,cost_amount:100}],
  document_import_entries:[entry('orders','S1',500,{internal_order_id:'O1'}),entry('income','S1',430,{internal_order_id:'O1',fee_amount:35}),entry('adjustment','S1',-10,{internal_order_id:'O1'}),
   entry('income','S3',520,{tracking_number:'TRACK3'}),entry('income','S4',90,{internal_order_id:'O4'}),entry('orders','S5',200,{internal_order_id:'O5',details:{cancelled:true}}),
   entry('income','S6',50,{internal_order_id:'O6'}),entry('orders','S9',70,{details:{cancelled:true}}),entry('income','S10',60)]}));
 const by=Object.fromEntries(rows.map(r=>[r.orderNo,r]));
 assert.equal(rows.length,10);
 assert.deepEqual([by.S1.status,by.S1.received,by.S1.profit],['ok',420,300]);
 assert.deepEqual([by.S2.status,by.S2.received,by.S2.profit],['wait',null,null]);assert.equal(by.S2.date,'2026-10-10','Thai calendar day');
 assert.equal(by.S3.status,'unlinked');assert.deepEqual([by.S3.suggestion.internalOrderId,by.S3.suggestion.by],['O3','TRACKING']);
 assert.equal(by.S4.reason,'CANCELLED_WITH_MONEY');assert.equal(by.S5.reason,'SHOPEE_CANCELLED');assert.equal(by.S6.reason,'COST_MISSING');assert.equal(by.S6.profit,null);
 assert.equal(by.S9.status,'cancelled');assert.equal(by.S10.suggestion,null);assert.deepEqual([by.S7.source,by.S7.cost,by.S7.profit],['manual',100,180]);});

test('orders from before WMS are kept apart, with their money',async()=>{const {buildOrderRows,filterOrderRows}=await load('order-table.ts');
 const rows=buildOrderRows(data({orders:[order('O1','T1',{created_at:'2026-10-20T18:00:00Z'})],document_import_entries:[entry('income','OLD',100,{event_date:'2026-10-20'}),entry('income','SAME',50,{event_date:'2026-10-21'}),entry('income','HIT',70,{event_date:'2026-10-01',tracking_number:'T1'}),
  entry('orders','LATEPAY',30,{event_date:'2026-10-02'}),entry('income','LATEPAY',25,{event_date:'2026-10-30'}),entry('orders','GONE',9,{event_date:'2026-10-02',details:{cancelled:true}})]}));
 const by=Object.fromEntries(rows.map(r=>[r.orderNo,r.status]));assert.deepEqual(by,{T1:'wait',OLD:'before',SAME:'unlinked',HIT:'unlinked',LATEPAY:'before',GONE:'cancelled'});
 const f=filterOrderRows(rows,{status:'before'});assert.deepEqual([f.total,f.totals.received],[2,125]);assert.equal(filterOrderRows(rows,{}).totals.received,245);
 assert.equal(buildOrderRows(data({document_import_entries:[entry('income','X',1)]}))[0].status,'unlinked');});

test('trial orders, filters and cash summary',async()=>{const {buildOrderRows,filterOrderRows,trialExpenses}=await load('order-table.ts');
 const base=data({orders:[order('O1','S1'),order('O2','S2')],order_items:[item('O1'),item('O2')],document_import_entries:[entry('orders','S1',500,{internal_order_id:'O1'}),entry('income','S1',430,{internal_order_id:'O1',event_date:'2026-11-02'})],
  order_trials:[{internal_order_id:'O1',paid_amount:500,goods_returned:false,paid_in_expenses:false}]});
 const rows=buildOrderRows(base),f=filterOrderRows(rows,{status:'trial'});
 assert.equal(f.items[0].trial.cost,190);assert.equal(f.items[0].profit,null);assert.deepEqual(f.counts,{all:2,unlinked:0,fix:0,wait:1,ok:0,trial:1,cancelled:0,before:0});assert.deepEqual(f.totals,{received:430,profit:0,trialCost:190});
 const cash=trialExpenses(rows,'2026-01-01','2027-01-01');assert.equal(cash.length,1);assert.deepEqual([cash[0].amount,cash[0].month,430-cash[0].amount],[500,'2026-10',-70]);
 assert.equal(trialExpenses(rows,'2027-01-01','2028-01-01').length,0);
 base.order_trials[0].paid_in_expenses=true;assert.equal(trialExpenses(buildOrderRows(base),'2026-01-01','2027-01-01').length,0,'already in expenses is not counted twice');
 assert.equal(filterOrderRows(rows,{q:'s2'}).total,1);assert.equal(filterOrderRows(rows,{month:'2026-11'}).total,0);assert.equal(filterOrderRows(rows,{limit:1}).truncated,true);});

test('product cost of goods sent out, once and by dispatch month',async()=>{const {buildOrderRows,productCosts}=await load('order-table.ts');
 const at=(id,x={})=>order(id,'N'+id,{created_at:'2026-11-05T03:00:00Z',...x}),A=(id,q,x={})=>item(id,{quantity:q,...x});
 const all=data({orders:[at('O1'),at('O2',{created_at:'2026-11-30T18:00:00Z'}),at('O3',{order_status:'CANCELLED'}),at('O4'),at('O5'),at('O6'),at('O7'),at('O8'),at('O9'),at('OLD',{created_at:'2025-12-31T10:00:00Z'})],
  order_items:[A('O1',2),A('O2',1),A('O3',9),A('O4',3,{returned_qty:3}),A('O5',1,{sku:'X',product_name:'X'}),A('O6',1),A('O7',1),A('O8',1),A('O9',1),A('OLD',5)],
  fin_orders:[{internal_order_id:'O8',sale_price:200,received_amount:200,cost_amount:100},{internal_order_id:'O9',sale_price:200,received_amount:200,cost_amount:120}],
  document_import_entries:[entry('orders','NO1',500,{internal_order_id:'O1',event_date:'2026-10-31'}),entry('income','S99',5)],
  order_trials:[{internal_order_id:'O6',paid_amount:500,goods_returned:true},{internal_order_id:'O7',paid_amount:500,goods_returned:false}]});
 const r=productCosts(buildOrderRows(all),'2026-01-01','2027-01-01');
 assert.deepEqual(r.items.map(i=>[i.month,i.name,i.qty,i.amount,i.count]),[['2026-11','A',4,480,3],['2026-11','NO8',1,100,1],['2026-12','A',1,120,1]]);
 assert.deepEqual(r.missing,[{sku:'X',name:'X',qty:1}]);});

test('the expense form cannot record product cost twice',()=>{const s=fs.readFileSync(path.join(__dirname,'../supabase/functions/line-wms-api/index.ts'),'utf8'),guard=s.indexOf('PRODUCT_COST_AUTO');
 assert(guard>0&&guard<s.indexOf('.from("expenses").upsert('));const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),f=app.slice(app.indexOf('function expenseForm'));assert(f.indexOf("value: 'ขนส่ง'")<f.indexOf("value: 'สินค้าและต้นทุน'"),'product cost is not the default');});

test('only admins, bad amounts rejected',async()=>{const {financeOrders}=await load('order-table.ts');const calls=[],db={rpc:async(...a)=>{calls.push(a);return {data:{},error:null};}};
 await assert.rejects(()=>financeOrders(db,'finance.orders.trial',{on:true,paid:1},{role:'STAFF'},async()=>[]),{orderCode:'FORBIDDEN'});
 for(const paid of ['',null,-1,'x',1.234])await assert.rejects(()=>financeOrders(db,'finance.orders.trial',{on:true,paid},{role:'ADMIN'},async()=>[]),{orderCode:'INVALID_AMOUNT'});
 assert.equal(calls.length,0);await financeOrders(db,'finance.orders.trial',{on:true,paid:500.25,internalOrderId:'O1'},{role:'ADMIN',id:'u',name:'n'},async()=>[]);assert.equal(calls[0][1].p_paid,500.25);});

test('import details must add up to the payout',async()=>{const {importDetails}=await load('document-import.ts');
 const d={goods:600,sellerDiscount:-100,refund:0,voucher:0,shipping:-35,fees:-35,other:0,name:'x'};
 assert.deepEqual(Object.keys(importDetails('income',430,d)),['goods','sellerDiscount','refund','voucher','shipping','fees','other']);
 assert.throws(()=>importDetails('income',431,d),/INVALID_DETAILS/);assert.deepEqual(importDetails('orders',1,{shopeeStatus:'ยกเลิกแล้ว',cancelled:true}),{shopeeStatus:'ยกเลิกแล้ว',cancelled:true});assert.equal(importDetails('income',1,null),null);});

test('every new screen text is translated',()=>{const src=fs.readFileSync(path.join(__dirname,'../finance-orders.js'),'utf8'),server=fs.readFileSync(path.join(__dirname,'../supabase/functions/line-wms-api/order-table.ts'),'utf8'),dict=fs.readFileSync(path.join(__dirname,'../i18n.js'),'utf8');
 const strings=new Set([...src.matchAll(/'([^'\n]*[\u0E00-\u0E7F][^'\n]*)'/g)].map(m=>m[1].trim()));for(const m of server.matchAll(/[A-Z_]+: '([^']*[\u0E00-\u0E7F][^']*)'/g))strings.add(m[1]);
 assert.deepEqual([...strings].filter(s=>!dict.includes("['"+s+"'")),[]);});
