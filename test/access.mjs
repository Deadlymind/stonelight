export function checkPage(){
  const failures=[]
  if(innerHeight===390&&innerWidth===844&&document.getElementById('stone').getBoundingClientRect().bottom>innerHeight){
    failures.push('landscape stone cut off')
  }
  for (const el of document.querySelectorAll('button,a,summary,input,select,textarea')){
    const {height,width}=el.getBoundingClientRect()
    if(width && height && Math.min(height,width)<43.95)failures.push('small '+(el.id||el.textContent))
  }
  const all=Array.from(document.querySelectorAll('body *:not(svg *)'))
  const sizes=all.map(el=>parseFloat(getComputedStyle(el).fontSize))
  all.forEach((el,i)=>el.style.fontSize=sizes[i]*2+'px')
  if(document.documentElement.scrollWidth>document.documentElement.clientWidth)failures.push('overflow '+document.documentElement.scrollWidth)
  all.forEach(el=>el.style.removeProperty('font-size'))
  return failures
}
