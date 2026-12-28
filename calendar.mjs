import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const work = process.env.SECOND_USER
assert(/^[a-z0-9-]{1,39}$/i.test(work || '') && work.toLowerCase() !== 'nbetray', 'Set SECOND_USER to a second GitHub username')
async function calendar(user) {
  const res = await fetch('https://github.com/users/'+user+'/contributions', {
    headers:{'Accept-Language':'en-US'}, signal:AbortSignal.timeout(25000)
  })
  assert(res.ok, 'Calendar HTTP '+res.status)
  const html = await res.text()
  const tips = new Map([...html.matchAll(/<tool-tip [^>]*for="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /g)]
    .map(([,id,n])=>[id,n==='No'?0:Number(n.replaceAll(',',''))]))
  const data = new Map()
  for(const [tag,date] of html.matchAll(/<td [^>]*data-date="([\d-]+)"[^>]*>/g)){
    const count = tips.get(tag.match(/ id="([^"]+)"/)?.[1])
    assert(Number.isInteger(count),'Missing daily count')
    data.set(date,count)
  }
  assert(data.size>=365 && data.size<=372,'Incomplete calendar')
  const total = [...data.values()].reduce((a,b)=>a+b,0)
  const expected = html.match(/([\d,]+)\s+contributions?\s+in the last year/i)
  if(expected) assert.equal(total,Number(expected[1].replaceAll(',','')))
  return data
}
const [a,b] = await Promise.all(['Nbetray',work].map(calendar))
const dates = [...a.keys()].sort()
assert.deepEqual(dates,[...b.keys()].sort())
const counts = dates.map(d=>a.get(d)+b.get(d))
const total = counts.reduce((x,y)=>x+y)
const offset = new Date(dates[0]).getUTCDay()
const cols = Math.ceil((dates.length+offset)/7)
const width = cols*15+64
const level = n=>n===0?0:n<=2?1:n<=5?2:n<=9?3:4
const label = (x,y,t,size=11)=>`<text x="${x}" y="${y}" font-size="${size}">${t}</text>`
const cell = (x,y,l,title)=>`<rect x="${x}" y="${y}" rx="2.5" width="12" height="12" class="l${l}"><title>${title}</title></rect>`
let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 199" width="${width}" role="img" aria-label="${total} contributions">
<style>text{font-family:Segoe UI,Arial,sans-serif;fill:#57606a}.l0{fill:#eff2f5}.l1{fill:#aceebb}.l2{fill:#4ac26b}.l3{fill:#2da44e}.l4{fill:#116329}
@media(prefers-color-scheme:dark){text{fill:#c9d1d9}.l0{fill:#161b22}.l1{fill:#033a16}.l2{fill:#196c2e}.l3{fill:#2ea043}.l4{fill:#56d364}}</style>
${label(6,21,total.toLocaleString('en-US')+' contributions in the last year',16)}
${label(width-157,20,dates[0]+' — '+dates.at(-1))}
${label(6,79,'Mon')}${label(6,109,'Wed')}${label(6,139,'Fri')}`
dates.forEach((d,i)=>{
  const col = Math.floor((i+offset)/7), x = 43+15*col
  if(d.endsWith('-01') && col<cols-1) svg+=label(x,45,new Date(d).toLocaleString('en-US',{month:'short',timeZone:'UTC'}))
  svg+=cell(x,54+15*((i+offset)%7),level(counts[i]),d+' · '+counts[i])
})
svg+=label(width-151,184,'Less')+['0','1–2','3–5','6–9','10+'].map((t,i)=>cell(width-118+i*15,174,i,t)).join('')+label(width-37,184,'More')+'</svg>'
writeFileSync('contributions.svg',svg)
console.log(total, 'contributions on',counts.filter(Boolean).length,'days through',dates.at(-1))
