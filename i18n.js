(function(root){
 const dictionary=typeof module!=='undefined'?require('./i18n-en.json'):root.FactoryI18nEN||{};
 const pattern=/[А-Яа-яЁё](?:[А-Яа-яЁё\d\s.,:;!?…—–\-+%×/()«»]*[А-Яа-яЁё])?/g;
 const storageKey='potok-language';let language='en';
 try{const saved=root.document&&root.localStorage?.getItem(storageKey);if(saved==='ru'||saved==='en')language=saved;}catch{}
 const bindings=[],attributeSources=new WeakMap(),buttonSources=new WeakMap();
 function sourceText(message){return language==='en'?String(message).replace(pattern,text=>dictionary[text]??text).replaceAll('«','“').replaceAll('»','”'):String(message);}
 function t(message,values=[]){return sourceText(message).replace(/\{(\d+)\}/g,(_,index)=>String(values[index]));}
 function bindStatic(scope=root.document){
  if(!scope?.createTreeWalker||!scope.body)return;
  for(const button of scope.body.querySelectorAll('button'))buttonSources.set(button,button.textContent.trim());
  const walker=scope.createTreeWalker(scope.body,4);let node;
  while((node=walker.nextNode())){if(!/[А-Яа-яЁё]/.test(node.nodeValue)||node.parentElement?.closest('script,style,textarea,[data-no-i18n]'))continue;bindings.push({node,source:node.nodeValue,last:node.nodeValue});}
  for(const element of scope.body.querySelectorAll('[title],[aria-label],[placeholder]')){
   const sources={};for(const name of ['title','aria-label','placeholder']){const value=element.getAttribute(name);if(value&&/[А-Яа-яЁё]/.test(value)){sources[name]=value;bindings.push({node:element,attribute:name,source:value,last:value});}}
   attributeSources.set(element,sources);
  }
  applyStatic();
 }
 function applyStatic(){
  if(root.document?.documentElement)root.document.documentElement.lang=language;
  for(const binding of bindings){if(binding.node.isConnected===false)continue;const value=binding.attribute?binding.node.getAttribute(binding.attribute):binding.node.nodeValue;if(value!==binding.last)continue;const next=t(binding.source);if(binding.attribute)binding.node.setAttribute(binding.attribute,next);else binding.node.nodeValue=next;binding.last=next;}
 }
 function setLanguage(next){if(!['ru','en'].includes(next))throw Error('Unsupported language');language=next;try{if(root.document)root.localStorage?.setItem(storageKey,language);}catch{}applyStatic();}
 const api={t,setLanguage,bindStatic,applyStatic,staticText:element=>buttonSources.get(element),staticSource:(element,name)=>attributeSources.get(element)?.[name],get language(){return language;},get locale(){return language==='en'?'en-US':'ru-RU';},dictionary};
 if(typeof module!=='undefined')module.exports=api;else{root.FactoryI18n=api;bindStatic();}
})(globalThis);
