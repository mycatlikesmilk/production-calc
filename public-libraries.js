(function(root){
 const L=typeof module!=='undefined'?require('./library.js'):root.FactoryLibrary;
 const uiText=message=>root.FactoryI18n?root.FactoryI18n.t(message):message;
 function validFile(file){return typeof file==='string'&&file.length<=255&&/^[^/\?#\u0000-\u001f]+\.json$/i.test(file)&&file.toLowerCase()!=='index.json';}
 async function read(url,fetcher){const response=await fetcher(url,{cache:'no-store'});if(!response.ok)throw Error(uiText('Не удалось загрузить каталог или файл библиотеки'));const text=await response.text();if(text.length>5e6)throw Error(uiText('Максимум 5 МБ'));return JSON.parse(text);}
 async function list(fetcher=root.fetch){
  const raw=await read('./trusted-libraries/index.json',fetcher);if(raw?.format!=='potok-trusted-catalog'||raw.version!==1||!Array.isArray(raw.libraries)||raw.libraries.length>500)throw Error(uiText('Некорректный каталог библиотек'));
  const used=new Set();return raw.libraries.map(entry=>{if(!entry||!validFile(entry.file)||used.has(entry.file)||typeof entry.name!=='string'||!entry.name.trim()||entry.name.length>80||['items','nodeTypes','recipes'].some(k=>!Number.isInteger(entry[k])||entry[k]<0))throw Error(uiText('Некорректный каталог библиотек'));used.add(entry.file);return {...entry,description:typeof entry.description==='string'?entry.description.slice(0,500):''};});
 }
 async function load(file,fetcher=root.fetch){if(!validFile(file))throw Error(uiText('Некорректный файл библиотеки'));const raw=await read('./trusted-libraries/'+encodeURIComponent(file),fetcher);if(raw?.format!=='potok-library'||raw.version!==1)throw Error(uiText('Это не файл библиотек Потока'));return {...raw,...L.normalize(raw)};}
 const api={list,load,validFile};if(typeof module!=='undefined')module.exports=api;else root.FactoryPublicLibraries=api;
})(globalThis);
