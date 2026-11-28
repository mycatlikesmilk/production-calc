(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 function normalize(value){
  if(value===undefined||value===null||value==='')return undefined;
  if(typeof value!=='string')throw Error(uiText("Некорректная иконка"));
  if(value.startsWith('data:')){if(value.length>50000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error(uiText("Иконка должна быть небольшой картинкой PNG, JPEG или WebP"));return value;}
  const text=value.trim();if(!text)return undefined;if(text.length>32||/[\u0000-\u001f]/.test(text))throw Error(uiText("Используйте короткий символ или эмодзи для иконки"));return text;
 }
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function html(value){const icon=normalize(value);if(!icon)return '';return icon.startsWith('data:')?`<img class="custom-icon" src="${escape(icon)}" alt="" aria-hidden="true">`:`<span class="custom-icon icon-symbol" aria-hidden="true">${escape(icon)}</span>`;}
 const api={normalize,html};if(typeof module!=='undefined')module.exports=api;else root.FactoryIcons=api;
})(globalThis);
