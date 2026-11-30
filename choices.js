(function(){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 let owner=null,popup=null,choices=[],active=-1,serial=0;
 const isSelect=el=>el?.tagName==='SELECT';
 function close(){if(owner){owner.setAttribute('aria-expanded','false');owner.removeAttribute('aria-activedescendant');owner.removeAttribute('aria-controls');}popup?.remove();popup=null;owner=null;choices=[];active=-1;}
 function hydrate(){for(const input of document.querySelectorAll('input[list]')){input.dataset.suggestionList=input.getAttribute('list');input.removeAttribute('list');input.setAttribute('autocomplete','off');}}
 function tokenPrefix(field){return field.dataset.multipleTokens!==undefined?(field.value.match(/^[\s\S]*[,;\n]\s*/)?.[0]||''):'';}
 function options(el){
  if(isSelect(el))return [...el.options].filter(o=>!o.disabled&&!o.hidden&&(!o.parentElement.disabled)).map(o=>({value:o.value,label:o.label||o.textContent,icon:o.dataset?.icon}));
  const prefix=tokenPrefix(el),entered=new Set(prefix.split(/[,;\n]/).map(v=>v.trim().toLocaleLowerCase())),list=document.getElementById(el.dataset.suggestionList),query=el.value.slice(prefix.length).trim().toLocaleLowerCase();
  return [...(list?.options||[])].filter(o=>!o.disabled&&!entered.has(o.value.toLocaleLowerCase())&&(!query||o.value.toLocaleLowerCase().includes(query))).map(o=>({value:o.value,label:o.label||o.value,icon:o.dataset?.icon}));
 }
 function position(){
  if(!popup||!owner)return;
  const world=owner.closest('[data-inspector]')?null:owner.closest('#world'),scale=world?Number(world.style.transform.match(/scale\(([\d.e+-]+)\)/)?.[1])||1:1;
  const rect=owner.getBoundingClientRect(),gap=5*scale;
  const width=Math.min(Math.max(rect.width/scale,190),(window.innerWidth-16)/scale);
  popup.style.transformOrigin='top left';popup.style.transform='scale('+scale+')';popup.style.width=width+'px';
  popup.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-width*scale-8))+'px';
  const height=Math.min(popup.scrollHeight,260)*scale,below=window.innerHeight-rect.bottom-8;
  const down=below>=height+gap||below>=rect.top,available=(down?below:rect.top-8)-gap;
  popup.style.top=(down?rect.bottom+gap:Math.max(8,rect.top-height-gap))+'px';
  popup.style.maxHeight=Math.max(24,Math.min(260,available/scale))+'px';
 }

 function highlight(index){active=index;for(const [i,button] of [...popup.children].entries()){button.classList.toggle('choice-active',i===active);button.setAttribute('aria-selected',String(i===active));}if(active>=0){const button=popup.children[active];owner.setAttribute('aria-activedescendant',button.id);button.scrollIntoView({block:'nearest'});}else owner.removeAttribute('aria-activedescendant');}
 function choose(index){
  const field=owner,option=choices[index];if(!field||!option)return;
  const multiple=!isSelect(field)&&field.dataset.multipleTokens!==undefined,value=tokenPrefix(field)+option.value+(multiple?'; ':''),changed=field.value!==value;
  field.value=value;close();field.focus({preventScroll:true});if(multiple)field.setSelectionRange?.(value.length,value.length);
  if(changed){field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));}
  if(multiple&&field.isConnected!==false)open(field);else close();
 }
 function open(field){
  if(!field||field.disabled||field.readOnly)return;close();choices=options(field);if(!choices.length)return;
  owner=field;popup=document.createElement('div');popup.className='choice-popup';popup.id='choice-popup-'+(++serial);popup.setAttribute('role','listbox');popup.setAttribute('aria-label',field.getAttribute('aria-label')||uiText("Выбор значения"));
  for(const [i,option] of choices.entries()){
   const button=document.createElement('button');button.type='button';button.id=popup.id+'-'+i;button.setAttribute('role','option');let iconHTML='';try{iconHTML=globalThis.FactoryIcons?.html(option.icon)||'';}catch{}
   if(iconHTML){const icon=document.createElement('span'),label=document.createElement('span');icon.className='choice-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML=iconHTML;label.className='choice-label';label.textContent=option.label;button.append(icon);button.append(label);}else button.textContent=option.label;
   button.title=option.label;button.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();choose(i);});popup.append(button);
  }
  (field.closest('dialog[open]')||document.body).append(popup);field.setAttribute('aria-expanded','true');field.setAttribute('aria-controls',popup.id);field.setAttribute('aria-haspopup','listbox');if(!isSelect(field)){field.setAttribute('role','combobox');field.setAttribute('aria-autocomplete','list');}position();highlight(isSelect(field)?choices.findIndex(o=>o.value===field.value):-1);
 }
 document.addEventListener('pointerdown',e=>{const field=e.target.closest('select');if(field&&!field.disabled){e.preventDefault();e.stopPropagation();if(owner===field)close();else{field.focus({preventScroll:true});open(field);}return;}if(popup&&!popup.contains(e.target)&&e.target!==owner)close();if(e.target.matches('input[data-suggestion-list],textarea[data-suggestion-list]')&&document.activeElement===e.target&&owner!==e.target)open(e.target);},true);
 document.addEventListener('click',e=>{if(e.target.closest('select'))e.preventDefault();},true);
 document.addEventListener('focusin',e=>{if(e.target.matches('input[data-suggestion-list],textarea[data-suggestion-list]'))open(e.target);});
 document.addEventListener('input',e=>{if(e.target.matches('input[data-suggestion-list],textarea[data-suggestion-list]'))open(e.target);});
 document.addEventListener('focusout',e=>{if(e.target===owner)setTimeout(()=>{if(owner&&document.activeElement!==owner)close();},0);});
 document.addEventListener('keydown',e=>{
  const field=e.target;if(!isSelect(field)&&!field.matches?.('input[data-suggestion-list],textarea[data-suggestion-list]'))return;
  if(e.key==='Escape'&&owner===field){close();e.preventDefault();e.stopPropagation();return;}
  if(e.key==='Tab'){close();return;}
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)||(isSelect(field)&&['Enter',' '].includes(e.key))){e.preventDefault();e.stopPropagation();if(owner!==field){open(field);return;}if(['Enter',' '].includes(e.key)){if(active>=0)choose(active);return;}highlight(e.key==='Home'?0:e.key==='End'?choices.length-1:(active+(e.key==='ArrowUp'?-1:1)+choices.length)%choices.length);}
  else if(e.key==='Enter'&&owner===field&&active>=0){e.preventDefault();e.stopPropagation();choose(active);}
  else if(isSelect(field)&&e.key.length===1&&!e.ctrlKey&&!e.metaKey){e.preventDefault();if(owner!==field)open(field);if(popup){const index=choices.findIndex(o=>o.label.toLocaleLowerCase().startsWith(e.key.toLocaleLowerCase()));if(index>=0)highlight(index);}}
 },true);
 window.addEventListener('resize',close);window.addEventListener('blur',close);document.addEventListener('scroll',e=>{if(popup&&!popup.contains(e.target))close();},true);
 new MutationObserver(()=>{hydrate();if(owner&&!owner.isConnected)close();}).observe(document.body,{childList:true,subtree:true});
 hydrate();window.FactoryChoices={open,close,refresh:position};
})();
