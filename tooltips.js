// Native title bubbles cannot follow the application theme. A manual popover
// also keeps hints above modal editors without taking focus from their fields.
(function(){
 const tooltip=document.createElement('div');tooltip.id='app-tooltip';tooltip.setAttribute('role','tooltip');tooltip.setAttribute('popover','manual');tooltip.hidden=true;document.body.append(tooltip);
 let current=null,timer=null,lastPoint=null;
 const unitPattern=/^(?:k|M|G|T|P|E)?[WJ]$/;
 function measureFor(target){
  const measured=target.closest('[data-base-value]');if(measured)return {owner:measured,text:measureBaseText(Number(measured.dataset.baseValue),measured.dataset.baseUnit||'W')};
  const field=target.closest('input'),container=field?.closest('.fuel-source-value,.consumer-rate-fields,.consumer-unit-fields,.passive-resource-row'),unit=field?.dataset.fuelUnit||field?.dataset.unit||container?.querySelector('select')?.value;
  if(field&&unitPattern.test(unit||'')){try{const value=FactoryArithmetic.evaluate(field.value,window.FactoryFormulaFields?.resolve)*FactoryConsumption.units[unit];return {owner:field,text:measureBaseText(value,unit.endsWith('J')?'J':'W')};}catch{}}
  return null;
 }
 function describe(target){
  if(!target?.closest||target.closest('#app-tooltip'))return null;const measurement=measureFor(target),titled=target.closest('[title]')||(current?.owner.contains(target)?current.owner:null),svgOwner=target.closest('text,circle,path'),titleNode=!titled?svgOwner?.querySelector(':scope > title'):null,owner=measurement?.owner||titled||(titleNode?svgOwner:null);if(!owner)return null;
  const existing=current?.owner===owner?current.original:owner.getAttribute('title'),svgTitle=current?.owner===owner?current.svgOriginal:titleNode?.textContent;
  const original=existing||svgTitle||'',extra=measurement?.text,text=extra&&!original.includes(extra)?[original,extra].filter(Boolean).join('\n'):original||extra;
  return text?{owner,text,titleNode,original:existing,svgOriginal:svgTitle}:null;
 }
 function dismiss(){
  clearTimeout(timer);timer=null;const old=current;current=null;tooltip.hidden=true;if(tooltip.matches(':popover-open'))tooltip.hidePopover();
  if(old){if(old.owner.getAttribute('title')===''){if(old.original!==null&&old.original!==undefined)old.owner.setAttribute('title',old.original);else old.owner.removeAttribute('title');}if(old.titleNode&&old.svgOriginal!==undefined)old.titleNode.textContent=old.svgOriginal;const described=old.owner.getAttribute('aria-describedby')?.split(/\s+/).filter(id=>id!==tooltip.id).join(' ');if(described)old.owner.setAttribute('aria-describedby',described);else old.owner.removeAttribute('aria-describedby');}
 }
 function position(){
  if(!current)return;const rect=current.owner.getBoundingClientRect(),point=lastPoint||{x:rect.left+rect.width/2,y:rect.bottom},box=tooltip.getBoundingClientRect();let left=point.x+14,top=point.y+18;if(left+box.width>window.innerWidth-10)left=window.innerWidth-box.width-10;if(top+box.height>window.innerHeight-10)top=point.y-box.height-14;tooltip.style.left=Math.max(10,left)+'px';tooltip.style.top=Math.max(10,top)+'px';
 }
 function show(){if(!current?.owner.isConnected){dismiss();return;}tooltip.textContent=current.text;tooltip.hidden=false;if(tooltip.showPopover&&!tooltip.matches(':popover-open'))tooltip.showPopover();position();}
 function start(target){
  const next=describe(target);if(!next){dismiss();return;}if(current?.owner===next.owner)return;dismiss();current=next;current.owner.setAttribute('title','');if(current.titleNode)current.titleNode.textContent='';const ids=current.owner.getAttribute('aria-describedby')||'';current.owner.setAttribute('aria-describedby',(ids+' '+tooltip.id).trim());timer=setTimeout(show,350);
 }
 document.addEventListener('pointerover',e=>{lastPoint={x:e.clientX,y:e.clientY};start(e.target);},true);
 document.addEventListener('pointerout',e=>{if(current&&!current.owner.contains(e.relatedTarget))dismiss();},true);
 document.addEventListener('pointermove',e=>{lastPoint={x:e.clientX,y:e.clientY};if(current&&!tooltip.hidden)position();},true);
 document.addEventListener('focusin',e=>{lastPoint=null;start(e.target);},true);document.addEventListener('focusout',dismiss,true);
 const hideWhileHovered=()=>{clearTimeout(timer);timer=null;tooltip.hidden=true;if(tooltip.matches(':popover-open'))tooltip.hidePopover();};
 for(const event of ['pointerdown','wheel','scroll','input'])document.addEventListener(event,hideWhileHovered,{capture:true,passive:true});document.addEventListener('keydown',e=>{if(e.key==='Escape')hideWhileHovered();},true);window.addEventListener('blur',dismiss);
 new MutationObserver(()=>{if(!current)return;if(!current.owner.isConnected){dismiss();return;}const text=current.owner.getAttribute('title');if(text!==null&&text!==''){current.original=text;current.text=text;current.owner.setAttribute('title','');if(!tooltip.hidden){tooltip.textContent=text;position();}}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['title'],childList:true});
})();
