const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict'),{stripTypeScriptTypes}=require('node:module');
test('re-import, manual links and link conflicts in the review',async()=>{
 const src=stripTypeScriptTypes(fs.readFileSync(path.join(__dirname,'../supabase/functions/line-wms-api/document-import.ts'),'utf8'));
 const {documentImport}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const e=(kind,no,amount,x={})=>({channel_id:'SHOPEE',kind,entry_key:no,external_order_id:no,internal_order_id:null,event_date:'2026-10-09',amount,details:null,...x});
 const o=(i,no,x={})=>({internal_order_id:i,channel_id:'SHOPEE',external_order_id:no,tracking_number:null,order_status:'COMPLETED',total_qty:1,...x});
 const t={channels:[{channel_id:'SHOPEE',channel_name:'Shopee',active:true},{channel_id:'SHOPEE_LAB',channel_name:'Shopee Lab',active:true}],orders:[o('O1','S1'),o('O2','OLDNO'),o('O3','S3')],fin_orders:[],legacy_monthly_financial_totals:[],document_import_batches:[],
  document_import_entries:[e('income','S1',430,{internal_order_id:'O1'}),e('orders','S2',300,{internal_order_id:'O2'}),e('income','S9',50,{internal_order_id:'O3'}),e('orders','S5',90,{details:{shopeeStatus:'จัดส่งแล้ว',cancelled:false}}),e('orders','S6',80,{details:{shopeeStatus:'ยกเลิกแล้ว',cancelled:true}})]};
 const db={from:name=>{let r=t[name];const q={select:()=>q,insert:v=>{r.push(v);return q},eq:(k,v)=>{r=r.filter(x=>x[k]===v);return q},in:(k,v)=>{r=r.filter(x=>v.includes(x[k]));return q},
  or:s=>{const m=[...s.matchAll(/(\w+)\.in\.\(([^)]*)\)/g)].map(x=>[x[1],x[2].split(',')]);r=r.filter(x=>m.some(([k,v])=>v.includes(x[k])));return q},then:f=>f({data:r,error:null})};return q;}};
 const row=(type,orderNo,value,details)=>({type,orderNo,entryKey:orderNo,value,fees:0,date:'2026-10-09',source:'f',sourceHash:'a'.repeat(64),details}),inc=v=>({goods:v,sellerDiscount:0,refund:0,voucher:0,shipping:0,fees:0,other:0});
 const review=async(channelId,rows)=>(await documentImport(db,'documents.preview',{channelId,rows},{id:'u',role:'ADMIN'})).items.map(r=>[r.status,r.otherChannel]);
 const run=async rows=>(await documentImport(db,'documents.preview',{channelId:'SHOPEE',rows},{id:'u',role:'ADMIN'})).items.map(r=>r.status);
 assert.deepEqual(await run([row('income','S1',430,inc(430)),row('income','S2',250,inc(250)),row('income','S3',70,inc(70)),row('orders','S5',90,{shopeeStatus:'ยกเลิกแล้ว',cancelled:true}),row('orders','S6',80,{shopeeStatus:'จัดส่งแล้ว',cancelled:false}),row('income','S7',1,inc(1))]),
  ['DETAIL_UPDATE','LINKED','LINK_CONFLICT','DETAIL_UPDATE','DUPLICATE','NOT_FOUND']);
 assert.deepEqual(await run([row('income','S1',431,inc(431))]),['DUPLICATE'],'a different amount never overwrites');
 assert.deepEqual(await run([row('income','S1',430,null)]),['DUPLICATE']);
 // The same file under another channel is refused; the payout of an order sold there is still new.
 assert.deepEqual(await review('SHOPEE_LAB',[row('income','S1',430,inc(430)),row('orders','S5',90,null),row('orders','S1',500,null)]),[['OTHER_CHANNEL','Shopee'],['OTHER_CHANNEL','Shopee'],['NOT_FOUND',null]]);
 // Money typed in under the tracking number is the same order.
 t.fin_orders.push({internal_order_id:'O8',channel_id:'SHOPEE',external_order_id:'TH8',received_amount:210});
 assert.deepEqual(await review('SHOPEE_LAB',[{...row('orders','S8',267,null),trackingNo:'TH8'}]),[['FINANCE_EXISTS',null]]);
});
