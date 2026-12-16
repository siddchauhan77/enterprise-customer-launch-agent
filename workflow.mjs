import {status} from './core.mjs'

export const actions = {
  Open: {Assign: 'Investigating'},
  Investigating: {'Request approval': 'Pending approval'},
  'Pending approval': {Approve: 'Approved', 'Return for changes': 'Investigating'},
  Approved: {Reopen: 'Investigating'}
}

export function stage(row, history = []) {
  return status(row) === 'Matched' ? 'Outside queue' : history.at(-1)?.stage ?? 'Open'
}

const normalize = name => name.normalize('NFKC').replace(/\s+/g,' ').toLowerCase()

export function advance(row, history, action, who, text, time = new Date().toISOString()) {
  const choices = actions[stage(row,history)]
  if (!choices || !Object.hasOwn(choices,action)) throw Error('Check the case status before you try again.')
  const actor = who.trim(), note = text.trim()
  if (!actor || !note || actor.length>60 || note.length>500) throw Error('Enter an alias and a note.')
  const owner = history[0]?.actor ?? actor
  const deciding = stage(row,history) === 'Pending approval'
  if (deciding && normalize(owner) === normalize(actor)) throw Error('The owner cannot approve or return this case. Enter a different reviewer alias.')
  if (action === 'Request approval' && actor !== owner) throw Error('The assigned owner must submit evidence.')
  return [...history,{action,actor,note,time,stage:choices[action]}]
}

export function validateHistory(row, events) {
  if (!Array.isArray(events)) throw Error('The console cannot read the case history.')
  let history = []
  for (const event of events) {
    if (isNaN(Date.parse(event.time))) throw Error('A case action has no valid date or time.')
    history = advance(row,history,event.action,event.actor,event.note,event.time)
  }
  return history
}

export function readiness(queue, histories) {
  const counts = Object.fromEntries(Object.keys(actions).map(key=>[key,0]))
  for (const row of queue) counts[stage(row,histories.get(row[1]))]++
  const remaining = queue.length - counts.Approved
  return {total:queue.length,counts,remaining,ready:queue.length>0 && remaining===0}
}

function cell(value) {
  const text = String(value ?? '')
  const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'"+text : text
  return '"'+safe.replaceAll('"','""')+'"'
}

export function csv(rows,histories,reviewed) {
  const lines = [['DBKEY','Report ID','FAC status','Reviewed','Stage','Owner','Latest evidence','Last action','Actor','Note','UTC time']]
  for (const row of rows) {
    const events = histories.get(row[1]) || []
    const last = events.at(-1)
    lines.push([row[0],row[1],status(row),reviewed.has(row[1]),stage(row,events),events[0]?.actor,
      events.findLast(e=>e.action==='Request approval')?.note,last?.action,last?.actor,last?.note,last?.time])
  }
  return '\uFEFF'+lines.map(line=>line.map(cell).join(',')).join('\r\n')
}
