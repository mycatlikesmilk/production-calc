(function(root){
const uiText=(message,values=[])=>globalThis.FactoryI18n?globalThis.FactoryI18n.t(message,values):message.replace(/\{(\d+)\}/g,(_,i)=>String(values[i]));

 function normalizeURL(value){
  if(typeof value!=='string')throw Error(uiText('Укажите ссылку HTTP или HTTPS на изображение'));
  const text=value.trim();if(text.length>4096||/[\u0000-\u0020\u007f]/.test(text))throw Error(uiText('Укажите ссылку HTTP или HTTPS на изображение'));
  try{const url=new URL(text);if(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password)throw Error();return url.href;}catch{throw Error(uiText('Укажите ссылку HTTP или HTTPS на изображение'));}
 }
 const isRemote=value=>typeof value==='string'&&/^https?:\/\//i.test(value);
 function normalize(value){
  if(value===undefined||value===null||value==='')return undefined;
  if(typeof value!=='string')throw Error(uiText("Некорректная иконка"));
  if(value.startsWith('data:')){if(value.length>50000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error(uiText("Иконка должна быть небольшой картинкой PNG, JPEG или WebP"));return value;}
  const text=value.trim();if(!text)return undefined;if(/^[a-z][a-z\d+.-]*:/i.test(text))return normalizeURL(text);if(text.length>32||/[\u0000-\u001f]/.test(text))throw Error(uiText("Используйте короткий символ или эмодзи для иконки"));return text;
 }
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function html(value){const icon=normalize(value);if(!icon)return '';return (icon.startsWith('data:')||isRemote(icon))?`<img class="custom-icon" src="${escape(icon)}" alt="" aria-hidden="true" referrerpolicy="no-referrer" decoding="async">`:`<span class="custom-icon icon-symbol" aria-hidden="true">${escape(icon)}</span>`;}
 const api={normalize,normalizeURL,isRemote,html};if(typeof module!=='undefined')module.exports=api;else root.FactoryIcons=api;
})(globalThis);
