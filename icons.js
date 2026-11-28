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
 function averageColor(pixels){
  let red=0,green=0,blue=0,weight=0;for(let i=0;i+3<pixels.length;i+=4){const alpha=pixels[i+3]/255;red+=pixels[i]*alpha;green+=pixels[i+1]*alpha;blue+=pixels[i+2]*alpha;weight+=alpha;}
  return weight?'#'+[red,green,blue].map(v=>Math.round(v/weight).toString(16).padStart(2,'0')).join(''):undefined;
 }
 async function suggestColor(value){
  const icon=normalize(value);if(!icon||!root.document?.createElement)return undefined;
  const canvas=root.document.createElement('canvas');canvas.width=canvas.height=64;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return undefined;
  if(icon.startsWith('data:')||isRemote(icon)){const img=new root.Image();if(isRemote(icon)){img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';}await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error(uiText('Не удалось определить цвет изображения. Можно загрузить его файлом.')));img.src=icon;});const scale=Math.min(64/img.naturalWidth,64/img.naturalHeight);context.drawImage(img,0,0,Math.max(1,Math.round(img.naturalWidth*scale)),Math.max(1,Math.round(img.naturalHeight*scale)));}
  else{context.font='48px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillText(icon,32,32);}
  return averageColor(context.getImageData(0,0,64,64).data);
 }
 async function fromFile(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2e6)throw Error(uiText('Выберите PNG, JPEG или WebP до 2 МБ'));
  const url=root.URL.createObjectURL(file);try{const img=new root.Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error(uiText('Не удалось прочитать картинку')));img.src=url;});const scale=Math.min(1,64/Math.max(img.naturalWidth,img.naturalHeight)),canvas=root.document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return normalize(canvas.toDataURL('image/png'));}finally{root.URL.revokeObjectURL(url);}
 }
 const api={fromFile,averageColor,suggestColor,normalize,normalizeURL,isRemote,html};if(typeof module!=='undefined')module.exports=api;else root.FactoryIcons=api;
})(globalThis);
