export const sections=['Latest match','Weekly record','Recent form','Previous games','Weekly MVP']
function read(key:string):string[] {
  try {
    const data=JSON.parse(localStorage.getItem(`singularity:${key}`)??'[]')
    if(Array.isArray(data)) return [...new Set(data.filter((s):s is string=>typeof s==='string'))]
  } catch { /* Browser storage may be disabled. */ }
  return []
}
export const prefs=$state({
  player:read('player')[0]??'',
  pins:read('pins'),
  order:[...new Set([...read('order'),...sections])].filter(s=>sections.includes(s)),
  hidden:read('hidden').filter(s=>sections.includes(s))
})
export function save(){
  try {
    for(const [key,value] of Object.entries(prefs))
      localStorage.setItem(`singularity:${key}`,JSON.stringify(typeof value==='string'?[value]:value))
  } catch { /* Keep session preferences in memory. */ }
}
