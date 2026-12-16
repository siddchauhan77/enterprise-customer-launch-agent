import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../fac.json' with {type:'json'}
import {actions, advance, csv, readiness, stage, validateHistory} from '../workflow.mjs'
import {status} from '../core.mjs'

const queue = data.audits.filter(row=>status(row)!=='Matched')
const row = queue[0]
const assigned = advance(row,[], 'Assign','Owner','Investigate')
const pending = advance(row,assigned,'Request approval','Owner','Evidence reference')
const approved = advance(row,pending,'Approve','Reviewer','Decision reason')

test('scope includes both exception groups and excludes matched rows',()=>{
  assert.equal(readiness(queue,new Map()).remaining,996)
  const matched = data.audits.find(row=>status(row)==='Matched')
  assert.throws(()=>advance(matched,[],'Assign','Owner','Note'))
  assert.equal(readiness([],new Map()).ready,false)
})
test('enforces evidence, stage and separation of names',()=>{
  assert.throws(()=>advance(row,assigned,'Request approval','Owner','  '))
  assert.throws(()=>advance(row,assigned,'Approve','Reviewer','OK'))
  assert.throws(()=>advance(row,pending,'Approve',' owner ','OK'))
  assert.throws(()=>advance(row,assigned,'Request approval','Other','Evidence'))
  assert.equal(stage(row,advance(row,pending,'Return for changes','Reviewer','More evidence')),'Investigating')
})
test('reopening blocks readiness while preserving the previous decision',()=>{
  const cases=new Map([[row[1],approved]])
  assert.equal(readiness([row],cases).ready,true)
  assert.equal(readiness(queue,cases).remaining,995)
  const reopened=advance(row,approved,'Reopen','Reviewer','New information')
  cases.set(row[1],reopened)
  assert.equal(readiness([row],cases).ready,false)
  assert.deepEqual(validateHistory(row,reopened),reopened)
  assert.equal(reopened[2].actor,'Reviewer')
  assert.throws(()=>validateHistory(row,approved.slice(1)))
})
test('CSV quotes analyst text and escapes spreadsheet formulas',()=>{
  const events=advance(row,[],'Assign','=SUM(2,3)','Ask "who", then check')
  const text=csv([row],new Map([[row[1],events]]),new Set())
  assert.ok(text.includes("'=SUM(2,3)"))
  assert.ok(text.includes('Ask ""who"", then check'))
})
