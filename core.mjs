export function status([,,,inspection,invalid]) {
  return invalid ? 'FAC flagged' : inspection ? 'Matched' : 'No inspection'
}

export function reconcile({audits,manifest,mappings}) {
  const keys = new Set(), ids = new Set()
  const counts = {All: audits.length, 'FAC flagged':0, 'No inspection':0, Matched:0}
  for (const row of audits) {
    const [key,id] = row
    if (!key || !id || keys.has(key) || ids.has(id)) throw Error('Missing or duplicate identifier')
    keys.add(key)
    ids.add(id)
    counts[status(row)]++
    for (const evidence of row.slice(3)) {
      if (!evidence) continue
      for (const [index,n] of Object.entries(evidence[1])) {
        if (!mappings[index] || !Number.isInteger(n) || n<1) throw Error('Invalid mapping')
      }
    }
  }
  for (const [i,file] of ['crosswalk','inspection','invalid'].entries()) {
    if (audits.filter(row=>row[i+2]).length !== manifest[file].rows_by_year['2022'])
      throw Error('Source counts differ')
  }
  return counts
}

export function select({audits,mappings}, group, query, area) {
  const term = query.trim().toUpperCase()
  return audits.filter(row =>
    (group === 'All' || status(row) === group) &&
    (row[0].includes(term) || row[1].includes(term)) &&
    (!area || Object.keys(row[4]?.[1] || {}).some(i=>mappings[i][0]===area)))
}
