import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../fac.json' with {type:'json'}
import {reconcile,select} from '../core.mjs'

test('reconciles all three 2022 source totals',()=>{
  assert.deepEqual(reconcile(data),{All:43448,Matched:42452,'FAC flagged':586,'No inspection':410})
})
test('all invalid pairs have inspections',()=>{
  assert.ok(select(data,'FAC flagged','','').every(row=>row[3] && row[4]))
})
test('federal award flags count distinct reports',()=>{
  assert.equal(select(data,'All','','federal_award').length,463)
})
test('absent inspection is separate from an invalid audit',()=>{
  assert.ok(select(data,'No inspection','','').every(row=>!row[3]&&!row[4]))
})
test('search can identify an actual submission',()=>{
  assert.equal(select(data,'All','2022-06-census-0000247273','')[0][0],'247273')
})
test('reject duplicate keys and truncated input',()=>{
  assert.throws(()=>reconcile({...data,audits:data.audits.slice(1)}),/counts/)
  assert.throws(()=>reconcile({...data,audits:[...data.audits,data.audits[0]]}),/duplicate/)
})
