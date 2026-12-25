const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8').replace(/\r\n/g,'\n'),a=src.indexOf('  function isShopeeFee('),b=src.indexOf('\n  }\n',src.indexOf('  function makeMonthTotals('))+5;
const make=new Function('_t',src.slice(a,b)+'return makeMonthTotals')(x=>x);
const row=(month,kind,category,amount,count=1)=>({month,kind,category,amount,count});
test('Shopee fees stay out of expenses and are not deducted twice',()=>{
 const t=make(2026,[{receivedDate:'2026-11-02',salePrice:100,receivedAmount:90,feeAmount:10}],[{date:'2026-11-03',category:'โฆษณา',amount:40},{date:'2026-11-04',category:'Shopee Fees',amount:5}],
  [row('2026-08','income','Actual Received',79190,60),row('2026-08','expense','Shopee Fees',11939,61),row('2026-08','expense','Advertising',37179),row('2026-08','expense','Other parts',11989),row('2026-08','expense','Product Cost',28063.30),row('2026-09','income','Actual Received',23894,29),row('2026-09','expense','Shopee fees',4906)]);
 const m=t.byMonth;assert.deepEqual([m['2026-08'].fees,m['2026-08'].expense],[11939,77231.3]);assert.equal((m['2026-08'].income-m['2026-08'].expense).toFixed(2),'1958.70');
 assert.deepEqual([m['2026-09'].fees,m['2026-09'].expense,m['2026-09'].expenseEntries],[4906,0,0]);assert.deepEqual([m['2026-11'].fees,m['2026-11'].expense],[15,40]);
 assert.deepEqual([m['2026-08'].productCost,m['2026-09'].productCost,t.total.productCost],[28063.3,0,28063.3]);
 const cats=Object.values(t.byCategory).reduce((s,c)=>s+c.amount,0);assert.equal(cats.toFixed(2),t.total.expense.toFixed(2),'categories add up to the total');assert(!Object.keys(t.byCategory).some(k=>/shopee fees/i.test(k)));});
