export function unmarked(){
  const errors=[]
  const inspect=s=>{if(s?.trim()&&!/^⟦[\s\S]*⟧$/.test(s.trim()))errors.push(s)}
  inspect(document.title)
  for(const el of document.querySelectorAll('body *')){
    if(el.matches('script,style,[data-language] option,[data-dialog-language] option,#kept option,#trash option'))continue
    for(const node of el.childNodes)if(node.nodeType===3)inspect(node.nodeValue)
    for(const attr of ['placeholder','aria-label','title','alt'])inspect(el.getAttribute(attr))
  }
  return errors
}
