import {actions, advance, stage, validateHistory, readiness, csv} from './workflow.mjs'
function compactNumber(value) {
  return value === null || value === undefined ? "—" : Intl.NumberFormat("en-US").format(value);
}
function downloadJson(name, value) {
  download(name,JSON.stringify(value,null,2),'application/json')
}
function download(name,content,type){
  const blob = new Blob([content], {type});
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

import {status, reconcile, select} from './core.mjs'
const el = id => document.getElementById(id)
const fmt = compactNumber
const human = s => s.replaceAll('_',' ')
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
el('about').onclick = () => document.querySelector('dialog').showModal()

async function start(){
  const data = await (await fetch('fac.json')).json()
  const {manifest, mappings, audits} = data
  const counts = reconcile(data)
  const labels = ['All reports','FAC flagged','No inspection','Matched']
  const size = 9
  let group = 'FAC flagged', page = 0, current, filtered
  const storage = 'fac-review-'+Object.values(manifest).map(x=>x.sha256).join('-')
  const reviewed = new Set(JSON.parse(localStorage.getItem(storage)||'[]'))
  const queue = audits.filter(row=>status(row)!=='Matched')
  const prefix = storage+'-case-'
  const histories = new Map()
  function loadCases(){
    for(const row of queue){
      const saved = localStorage.getItem(prefix+row[1])
      histories.set(row[1],saved ? validateHistory(row,JSON.parse(saved)) : [])
    }
  }
  loadCases()
  const phase = row=>stage(row,histories.get(row[1]))
  for(const name of ['All exceptions',...Object.keys(actions)]) el('stage').add(new Option(name,name))
  el('stage').onchange=()=>{
    group='All'
    el('query').value=el('area').value=''
    refresh()
  }
  function updateReport(){
    loadCases()
    const summary=readiness(queue,histories)
    el('decision').textContent=summary.ready ? 'All exceptions have approval in this demo. Start the final review.' :
      'Sign-off is on hold. '+fmt(summary.remaining)+' of '+fmt(summary.total)+' exceptions still need approval.'
    el('breakdown').innerHTML=Object.entries(summary.counts).map(([name,n])=>'<div>'+name+'<strong>'+fmt(n)+'</strong></div>').join('')
    return summary
  }
  el('report').onclick=()=>{
    updateReport()
    el('signoff').showModal()
  }
  el('print').onclick=()=>{updateReport();window.print()}
  el('receipt').onclick=()=>downloadJson('FAC-2022-sign-off.json',{
    scope:'Local demo · all 2022 exceptions · self-entered decisions',
    generatedAt:new Date().toISOString(),manifest,counts,readiness:updateReport(),
    exceptions:queue.map(row=>({dbkey:row[0],report_id:row[1],issue:status(row),stage:phase(row),history:histories.get(row[1])}))
  })
  el('csv').onclick=()=>download('FAC-2022-selection.csv',csv(filtered,histories,reviewed),'text/csv;charset=utf-8')

  function casePanel(row){
    const id=row[1], events=histories.get(id)
    if(!events) return
    const state=phase(row), owner=events[0]?.actor
    const panel=document.createElement('section')
    panel.id='case'
    const label={
      Open:['Owner alias','What must the owner check?'],
      Investigating:['Owner alias','What evidence did you find? What do you recommend?'],
      'Pending approval':['Reviewer alias','Why do you approve or return this case?'],
      Approved:['Your alias','Why must you reopen this case?']
    }[state]
    panel.innerHTML='<strong>'+state+'</strong><small>Use an alias. Enter public information only.</small>'+
      '<form><label>'+label[0]+'<input name="actor" required maxlength="60"></label>'+
      '<label>'+label[1]+'<textarea name="note" rows="3" maxlength="500" required></textarea></label>'+
      '<div class="case-actions"></div><div role="alert"></div></form>'
    const form=panel.querySelector('form')
    if(owner){
      const info=document.createElement('div')
      info.textContent='Owner · '+owner
      panel.querySelector('strong').after(info)
      const log=document.createElement('details')
      log.open=true
      log.innerHTML='<summary>Case history ('+events.length+')</summary><ol></ol>'
      for(const e of events){
        const item=document.createElement('li')
        item.textContent=e.actor+' · '+e.action+' · '+new Date(e.time).toLocaleString()+'\n'+e.note
        log.querySelector('ol').append(item)
      }
      form.before(log)
    }
    if(state==='Investigating'){
      form.elements.actor.value=owner
      form.elements.actor.readOnly=true
    }
    for(const action of Object.keys(actions[state])){
      const button=document.createElement('button')
      button.textContent=action
      if(action!=='Return for changes') button.className='primary'
      panel.querySelector('.case-actions').append(button)
    }
    form.onsubmit=e=>{
      e.preventDefault()
      try{
        const key=prefix+id
        const saved=localStorage.getItem(key)||'[]'
        if(saved!==JSON.stringify(events)) throw Error('This case changed in another tab. Copy your note. Reload the page before you try again.')
        const next=advance(row,events,e.submitter.textContent,form.elements.actor.value,form.elements.note.value)
        localStorage.setItem(key,JSON.stringify(next))
        histories.set(id,next)
      }catch(error){
        panel.querySelector('[role=alert]').textContent=error.message
        return
      }
      if(el('stage').value && el('stage').value!=='All exceptions'){
        el('stage').value=''
        el('query').value=id
        refresh()
      }else render()
    }
    el('mark').after(panel)
  }
  const inspected = manifest.inspection.rows_by_year['2022']
  el('summary').textContent = 'The crosswalk lists '+fmt(counts.All)+' successful transfers. FAC flagged '+fmt(counts['FAC flagged'])+' reports. Another '+fmt(counts['No inspection'])+' have no inspection record.'
  el('files').textContent=fmt(inspected)+' reports have an inspection record ('+(inspected/audits.length*100).toFixed(2)+'%).'
  for (const [name,info] of Object.entries(manifest)){
    el('files').insertAdjacentHTML('beforeend','<p><a href="'+info.source+'">'+name+' CSV ↗</a> · '+fmt(info.rows_by_year['2022'])+' records for 2022<br><small>SHA-256 '+info.sha256+'</small></p>')
  }
  const areas = new Set(audits.flatMap(row=>Object.keys(row[4]?.[1]||{}).map(i=>mappings[i][0])))
  for(const area of areas) el('area').add(new Option(human(area),area))
  for(const [i,name] of Object.keys(counts).entries()){
    const b = document.createElement('button')
    b.innerHTML = labels[i]+'<b>'+fmt(counts[name])+'</b>'
    b.onclick = ()=>{
      group=name
      el("stage").value=""
      el('area').value=el('query').value=''
      refresh()
    }
    el('metrics').append(b)
  }

  function evidence(row){
    if (!row) return ''
    return Object.entries(row[1]).map(([index,n])=>{
      const [table,cols,target,rules] = mappings[index].map(escape)
      return '<div class="mapping"><small>'+human(table)+' · '+fmt(n)+' '+(n===1?'entry':'entries')+'</small><div>'+cols+' → <strong>'+target+'</strong></div><small>'+rules+'</small></div>'
    }).join('')
  }
  function detail(){
    const box = el('detail')
    if(!current){box.textContent='Select a report to see its evidence.';return}
    const [,id,source,inspection,invalid] = current
    const advice = invalid && !Object.keys(invalid[1]).length ? 'Ask the owner which fields need review.' : invalid ? 'Compare the flagged fields with the original filing. Ask the owner to confirm each difference.' :
      inspection ? 'Check how each field in the original filing maps to the new system.' : 'Request the inspection log. If no log exists, ask the owner for an explanation.'
    box.innerHTML = '<div class="kicker">Report details</div><h2>'+escape(id)+'</h2><small>Crosswalk #'+source+' · Inspection '+(inspection?'#'+inspection[0]:'missing')+' · Invalid record '+(invalid?'#'+invalid[0]:'none')+'</small><p>'+advice+'</p><button id="mark"></button>'+
      (invalid?'<h3>Flagged fields</h3>'+(evidence(invalid)||'FAC flagged this report. The file gives no field details.'):'')+
      (inspection?'<details '+(invalid?'':'open')+'><summary>How the fields map</summary>'+evidence(inspection)+'</details>':'')
    casePanel(current)
    el('mark').textContent = reviewed.has(id)?'✓ Reviewed · Undo':'Mark reviewed'
    el('mark').insertAdjacentHTML('afterend',' <small>This mark does not approve a case.</small>')
    el('mark').onclick=()=>{
      if(reviewed.has(id)) reviewed.delete(id)
      else reviewed.add(id)
      localStorage.setItem(storage,JSON.stringify([...reviewed]))
      render()
    }
  }
  function render(){
    const summary=readiness(queue,histories)
    el('progress').textContent=fmt(summary.counts.Approved)+' of '+fmt(queue.length)+' exceptions approved'
    el('csv').disabled=!filtered.length
    const visible=filtered.slice(page*size,(page+1)*size)
    el('count').textContent=fmt(filtered.length)+(filtered.length===1?' result':' results')
    el('pages').textContent=filtered.length ? fmt(page+1)+' / '+fmt(Math.ceil(filtered.length/size)) : '0 results'
    el('prev').disabled=!page
    el('next').disabled=(page+1)*size>=filtered.length
    el('list').textContent=visible.length?'':'No reports match these filters. Select All reports to clear the filters.'
    for(const row of visible){
      const b=document.createElement('button')
      b.className='row'
      b.setAttribute('aria-pressed',row===current)
      b.innerHTML='<span>'+escape(row[1])+(reviewed.has(row[1])?' ✓':'')+'</span><span>'+escape(row[0])+'</span><em class="'+(row[4]?'flag':row[3]?'ok':'gap')+'">'+status(row)+'</em>'
      if(histories.has(row[1])){
        const badge=document.createElement('small')
        const owner=histories.get(row[1])[0]?.actor
        badge.textContent=phase(row)+(owner?' · '+owner:'')
        b.firstChild.append(badge)
      }
      b.onclick=()=>{
        current=row
        render()
        if(innerWidth<900) el('detail').scrollIntoView()
      }
      el('list').append(b)
    }
    detail()
    el('export').disabled=!filtered.length
  }
  function refresh(p=0){
    page=p
    filtered=select(data,group,el('query').value,el('area').value)
    const scope=el('stage').value
    if(scope) filtered=filtered.filter(row=>scope==='All exceptions'?histories.has(row[1]):phase(row)===scope)
    current=filtered[page*size]
    Array.from(el('metrics').children).forEach((b,i)=>b.setAttribute('aria-pressed',Object.keys(counts)[i]===group))
    render()
  }
  el('query').oninput=()=>{group='All';refresh()}
  el('area').onchange=()=>{group=el('area').value?'FAC flagged':'All';refresh()}
  el('prev').onclick=()=>refresh(page-1)
  el('next').onclick=()=>refresh(page+1)
  el('export').onclick=()=>downloadJson('FAC-2022-review.json',{
    year:2022,stageFilter:el("stage").value,manifest,counts,mappings,group,area:el('area').value,query:el('query').value,
    submissions:filtered.map(row=>({dbkey:row[0],report_id:row[1],crosswalk_id:row[2],status:status(row),reviewed:reviewed.has(row[1]),stage:phase(row),history:histories.get(row[1])||[],inspection:row[3],invalid:row[4]}))
  })
  refresh()
  document.querySelector('.queue').hidden=false
  document.querySelector('.panes').hidden=false
}
start().catch(error=>{el('summary').textContent='The console could not check the data. Reload the page. '+error.message})

const demo = el('demo')
const player = demo.querySelector('video')
el('watch').onclick = () => {
  demo.showModal()
  demo.scrollTop = 0
  if (player.ended) player.currentTime = 0
  player.play().catch(() => player.focus())
}
demo.addEventListener('close', () => player.pause())
