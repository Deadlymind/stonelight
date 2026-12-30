// Runs in the page. Vertical scrolling is allowed in a long guide.
export async function layout(){
  await document.fonts.ready
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  const page=document.documentElement
  const results=[]
  if(page.scrollWidth>page.clientWidth+1)results.push('Page width '+page.scrollWidth)
  const visible=el=>el.offsetWidth>0&&el.offsetHeight>0&&!el.closest('.sr')&&
    (!el.closest('details:not([open])')||el.closest('summary'))
  for(const el of document.querySelectorAll('button,summary,.intro,h1,h2,p,label,dialog[open],.dialog-body,.modes,.row,.control,nav,footer')){
    if(!visible(el))continue
    const r=el.getBoundingClientRect()
    if(r.left< -3||r.right>innerWidth+3||el.clientWidth&&el.scrollWidth>el.clientWidth+3)
      results.push([el.id||el.className||el.tagName,el.clientWidth,el.scrollWidth,el.innerText.slice(0,45)])
  }
  for(const parent of document.querySelectorAll('header,.actions,.exports,.modes,.dialog-title,.row')){
    const boxes=Array.from(parent.children).filter(visible).map(el=>el.getBoundingClientRect())
    for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
      const a=boxes[i],b=boxes[j]
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
        results.push('Overlap in '+parent.className)
    }
  }
  if(!['ja','zh'].includes(page.lang)){
    const segment=new Intl.Segmenter(page.lang,{granularity:'word'})
    for(const el of document.querySelectorAll('[data-copy],.dialog-body li,.dialog-body strong,#source,#phase,#message')){
      if(!visible(el))continue
      for(const node of el.childNodes){
        if(node.nodeType!==3)continue
        for(const word of segment.segment(node.textContent)){
          if(!word.isWordLike||word.segment.length<3)continue
          const range=document.createRange()
          range.setStart(node,word.index)
          range.setEnd(node,word.index+word.segment.length)
          const boxes=Array.from(range.getClientRects()).filter(r=>r.width>0)
          if(boxes.some(r=>Math.abs(r.top-boxes[0].top)>parseFloat(getComputedStyle(el).fontSize)*.78))
            results.push('Split word '+word.segment)
        }
      }
    }
  }
  return results
}
