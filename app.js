function compactNumber(value) {
  return value === null || value === undefined ? "—" : Intl.NumberFormat("en-US").format(value);
}
function downloadJson(name, value) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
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
  const labels = ['Crosswalk submissions','Invalid records','Without inspection','Matched, no flag']
  const size = 9
  let group = 'FAC flagged', page = 0, current, filtered
  const storage = 'fac-review-'+Object.values(manifest).map(x=>x.sha256).join('-')
  const reviewed = new Set(JSON.parse(localStorage.getItem(storage)||'[]'))
  const inspected = manifest.inspection.rows_by_year['2022']
  el('summary').textContent = fmt(inspected)+' submissions have inspection evidence ('+(inspected/audits.length*100).toFixed(2)+'%). All crosswalk entries show SUCCESS, including the FAC flags.'
  for (const [name,info] of Object.entries(manifest)){
    el('files').insertAdjacentHTML('beforeend','<p><a href="'+info.source+'">'+name+' CSV ↗</a> · '+fmt(info.rows_by_year['2022'])+' rows in scope<br><small>SHA-256 '+info.sha256+'</small></p>')
  }
  const areas = new Set(audits.flatMap(row=>Object.keys(row[4]?.[1]||{}).map(i=>mappings[i][0])))
  for(const area of areas) el('area').add(new Option(human(area),area))
  for(const [i,name] of Object.keys(counts).entries()){
    const b = document.createElement('button')
    b.innerHTML = labels[i]+'<b>'+fmt(counts[name])+'</b>'
    b.onclick = ()=>{
      group=name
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
    if(!current){box.textContent='No submission selected.';return}
    const [,id,source,inspection,invalid] = current
    const advice = invalid ? 'Compare flagged fields with the source schedule and request confirmation before sign-off.' :
      inspection ? 'Confirm the field mappings against the target schema.' : 'Request the inspection log before closing this evidence gap.'
    box.innerHTML = '<div class="kicker">Submission evidence</div><h2>'+escape(id)+'</h2><small>Crosswalk #'+source+' · Inspection '+(inspection?'#'+inspection[0]:'absent')+' · Invalid '+(invalid?'#'+invalid[0]:'absent')+'</small><p>'+advice+'</p><button id="mark"></button>'+
      (invalid?'<h3>Flagged fields</h3>'+evidence(invalid):'')+
      (inspection?'<details '+(invalid?'':'open')+'><summary>Inspection mappings</summary>'+evidence(inspection)+'</details>':'')
    el('mark').textContent = reviewed.has(id)?'✓ Reviewed · Undo':'Mark reviewed'
    el('mark').onclick=()=>{
      if(reviewed.has(id)) reviewed.delete(id)
      else reviewed.add(id)
      localStorage.setItem(storage,JSON.stringify([...reviewed]))
      render()
    }
  }
  function render(){
    const visible=filtered.slice(page*size,(page+1)*size)
    el('count').textContent=fmt(filtered.length)+' results'
    el('pages').textContent=filtered.length ? fmt(page+1)+' / '+fmt(Math.ceil(filtered.length/size)) : '0 results'
    el('prev').disabled=!page
    el('next').disabled=(page+1)*size>=filtered.length
    el('list').textContent=visible.length?'':'No matches. Try another search or select all submissions.'
    for(const row of visible){
      const b=document.createElement('button')
      b.className='row'
      b.setAttribute('aria-pressed',row===current)
      b.innerHTML='<span>'+escape(row[1])+(reviewed.has(row[1])?' ✓':'')+'</span><span>'+escape(row[0])+'</span><em class="'+(row[4]?'flag':row[3]?'ok':'gap')+'">'+status(row)+'</em>'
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
    current=filtered[page*size]
    Array.from(el('metrics').children).forEach((b,i)=>b.setAttribute('aria-pressed',Object.keys(counts)[i]===group))
    render()
  }
  el('query').oninput=()=>{group='All';refresh()}
  el('area').onchange=()=>{group=el('area').value?'FAC flagged':'All';refresh()}
  el('prev').onclick=()=>refresh(page-1)
  el('next').onclick=()=>refresh(page+1)
  el('export').onclick=()=>downloadJson('FAC-2022-review.json',{
    year:2022,manifest,counts,mappings,group,area:el('area').value,query:el('query').value,
    submissions:filtered.map(row=>({dbkey:row[0],report_id:row[1],crosswalk_id:row[2],status:status(row),reviewed:reviewed.has(row[1]),inspection:row[3],invalid:row[4]}))
  })
  refresh()
  document.querySelector('.panes').hidden=false
}
start().catch(error=>{el('summary').textContent='Unable to validate the snapshot. '+error.message})
