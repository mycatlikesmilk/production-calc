(function(root){
 const uiText=message=>root.FactoryI18n?root.FactoryI18n.t(message):message;
 const paths={
  "energy":"M9 1 3 9h4l-1 6 7-9H9V1Z",
  "fuel":"M8 1c1 4-2 4-2 7 0 1 1 2 2 2-1-3 2-3 2-5 3 3 4 5 3 7-2 4-8 4-10 0-1-3 1-5 3-7 0 2 1 3 2 3",
  "fuelSink":"M8 1c1 4-2 4-2 7 0 1 1 2 2 2-1-3 2-3 2-5 3 3 4 5 3 7-2 4-8 4-10 0-1-3 1-5 3-7 0 2 1 3 2 3M5 8h6m-2-2 2 2-2 2",
  "corner":"M2 13V8a6 6 0 0 1 6-6h5M9 2h4v4",
  "capacity":"M2 3h12v10H2V3Zm3 3v4m3-4v4m3-4v4",
  "cycle":"M3 5a5 5 0 0 1 9-1l1 2M13 2v4H9M13 11a5 5 0 0 1-9 1l-1-2M3 14v-4h4",
  "lock":"M4 7h8v7H4V7Zm2 0V4a2 2 0 0 1 4 0v3M8 10v1",
  "variable":"M10 2H8L5 14H3m0-8h8M10 9l4 4m0-4-4 4",
  "bend":"M2 12h5V4h7M12 2l2 2-2 2M5 10h4v4H5Z",
  "calculator":"M3 1.5h10v13H3ZM5 4h6M5 7h1m3 0h2M5 10h1m3 0h2M5 12.5h1m3 0h2",
  "transport":"M1 5h11m-3-3 3 3-3 3M15 11H4m3-3-3 3 3 3",
  "alert":"M8 2 15 14H1L8 2Zm0 4v4m0 2h.01",
  "text": "M3 3h10M8 3v10M5 13h6",
  "splitter": "M2 8h5m0 0 4-5h3M7 8h7m-7 0 4 5h3",
  "collector": "M2 3h3l4 5m-7 0h12M2 13h3l4-5",
  "counter": "M4 3h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM6 6v4m4-4v4M8 6v4",
  "language": "M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM2.5 8h11M8 2.5c-3 3-3 8 0 11 3-3 3-8 0-11Z",
  "menu": "M3 4h10M3 8h10M3 12h10",
  "tools": "M9 3a3 3 0 0 0-4 4l-3 4a1.4 1.4 0 0 0 2 2l4-3a3 3 0 0 0 4-4L10 8 8 6l2-2Z",
  "plus": "M8 3v10M3 8h10",
  "minus": "M3 8h10",
  "close": "m4 4 8 8m0-8-8 8",
  "trash": "M3 4h10M6 4V2h4v2M4 4l.5 9h7l.5-9M6.5 6.5v4m3-4v4",
  "copy": "M6 5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM3 10V3h7",
  "paste": "M5 3H3v11h10V3h-2M6 2h4v3H6V2Zm0 6h4m-4 3h4",
  "edit": "m3 10 7-7a1 1 0 0 1 1.4 0L13 4.6a1 1 0 0 1 0 1.4l-7 7-4 1 1-4Zm6-6 3 3",
  "settings": "M2 4h3m3 0h6M2 12h6m3 0h3M2 8h7m3 0h2M5 2.5v3m4 1v3m-1 1v3",
  "library": "M8 4C6 2 3 2 2 3v10c2-1 4-1 6 0 2-1 4-1 6 0V3c-1-1-4-1-6 1Zm0 0v9",
  "grid": "M3 2.5h10a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5ZM6 2.5v11m4-11v11M2.5 6h11m-11 4h11",
  "sun": "M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8 1v1m0 12v1M1 8h1m12 0h1M3 3l1 1m8 8 1 1m0-10-1 1M4 12l-1 1",
  "moon": "M13.5 9.2A5.8 5.8 0 0 1 6.8 2.5a5.8 5.8 0 1 0 6.7 6.7Z",
  "clock": "M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM8 4.5V8l2.5 1.5",
  "fit": "M2 6V3a1 1 0 0 1 1-1h3m4 0h3a1 1 0 0 1 1 1v3M2 10v3a1 1 0 0 0 1 1h3m4 0h3a1 1 0 0 0 1-1v-3",
  "download": "M8 2v8m-3-3 3 3 3-3M3 11v2h10v-2",
  "upload": "M8 10V2M5 5l3-3 3 3M3 11v2h10v-2",
  "file": "M4 2h5l3 3v9H4V2Zm5 0v4h3M6 9h4m-4 2h4",
  "save": "M3 2h8l2 2v9H3V2Zm2 0v4h5V2M5 13V9h6v4",
  "eye": "M1.5 8s2.3-4 6.5-4 6.5 4 6.5 4-2.3 4-6.5 4-6.5-4-6.5-4Zm8.5 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  "portal": "M6 2C2 2 2 14 6 14m4-12c4 0 4 12 0 12M5 8h6M9 6l2 2-2 2",
  "source": "M7 3H3v10h4M6 8h8m-3-3 3 3-3 3",
  "sink": "M9 3h4v10H9M2 8h8M7 5l3 3-3 3",
  "code": "m5 4-4 4 4 4m6-8 4 4-4 4M9 2 7 14",
  "box": "m2.5 4.5 5.5-3 5.5 3v7L8 14.5l-5.5-3v-7Zm0 0L8 7.5l5.5-3M8 7.5v7m-2.8-12 5.6 3",
  "open": "M2 5V3h5l2 2h4M2 5h12l-2 8H3L2 5Z",
  "unpack": "M2.5 7v5L8 15l5.5-3V7m-11 0L8 10l5.5-3M8 10v5M8 7V1M5 4l3-3 3 3",
  "imageEdit": "M8 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h4M2 11l4-4 3 3M5 5h.01M8 12l5-5 2 2-5 5-3 1 1-3Zm3-3 2 2",
  "image": "M3 2.5h10a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5ZM3 12l4-4 2 2 2-2 2 3M5.5 5.5h.01",
  "back": "M13 8H3m5-5L3 8l5 5",
  "up": "M8 13V3M3 8l5-5 5 5",
  "down": "M8 3v10M3 8l5 5 5-5",
  "forward": "M3 8h10M8 3l5 5-5 5",
  "play": "m5 3 8 5-8 5V3Z",
  "pause": "M5 3v10m6-10v10",
  "check": "m3 8 3.5 3.5L13 4",
  "find": "M8 1v3m0 8v3M1 8h3m8 0h3M11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  "help": "M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM6 6a2 2 0 1 1 3 1.7C8 8.2 8 8.5 8 9m0 2h.01",
  "reset": "M3 6a5.3 5.3 0 1 1 0 5m0-9v4h4",
  "coins": "M11 4c0 1.1-2 2-4.5 2S2 5.1 2 4s2-2 4.5-2S11 2.9 11 4Zm-9 0v4c0 1.1 2 2 4.5 2M2 6c0 1.1 2 2 4.5 2M11 6c2 0 3 1 3 2s-2 2-4.5 2S5 9 5 8m0 0v4c0 1.1 2 2 4.5 2s4.5-.9 4.5-2V8",
  "layers": "m8 2 6 3-6 3-6-3 6-3Zm-6 6 6 3 6-3m-12 3 6 3 6-3",
  "collapse": "m4 3 4 4 4-4M4 13l4-4 4 4",
  "expand": "M3 6V3h3m4 0h3v3M3 10v3h3m4 0h3v-3",
  "palette": "M8 2a6 6 0 0 0 0 12h1a1.5 1.5 0 0 0 1-2.6c-.6-.6-.1-1.4.7-1.4H12a2 2 0 0 0 2-2c0-3.3-2.7-6-6-6ZM5 5h.01M8 4h.01M11 5h.01M4 8h.01",
  "infinity": "M8 8C5 3 2 5 2 8s3 5 6 0c3-5 6-3 6 0s-3 5-6 0Z",
  "demand": "M2 5h11M10 2l3 3-3 3M14 11H3m3-3-3 3 3 3",
  "limit": "M3 4h10M3 8h7m-7 4h4M13 6v7m-2-2 2 2 2-2",
  "grip": "M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01"
};
 function html(name){return `<svg class="ui-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${paths[name]||paths.settings}"/></svg>`;}
 const ids={'node-picker-paste':['paste','Вставить из буфера обмена'],'add-fuel-source':['fuel','Источник топлива'],'add-fuel-sink':['fuelSink','Поглотитель топлива'],'consumer-add':['plus','Добавить потребление'],'passive-add':['plus','Добавить ресурс'],'transport-subtype-add':['plus','Добавить подтип'],'variable-close':['close','Закрыть'],'node-type-create':['plus','Создать новый узел'],'node-type-back':['back','Назад к типам'],'machine-subtype-add':['plus','Добавить подтип'],'type-create-open':['plus','Создать новый узел'],'item-create-icon-clear':['close','Убрать иконку'],'library-catalog':['library','Каталог библиотек'],'public-library-refresh':['reset','Обновить'],'container-group-remove':['unpack','Убрать из группы'],'row-reorder-toggle':['grip','Порядок предметов'],'language-toggle':['language','Язык'],
  'app-menu-toggle':['settings','Настройки'],'tools-toggle':['tools','Инструменты'],'unit-toggle':['clock','Единицы'],'theme-toggle':['moon','Тема'],'fit':['fit','Вся схема'],'tutorial-toggle':['help','Обучение'],'help-toggle':['help','Управление'],'library-toggle':['library','Библиотека'],'canvas-toggle':['grid','Сетка и фон'],'menu-toggle':['file','Свойства проекта'],
  'add-note':['text','Надпись'],'add-splitter':['splitter','Распределитель'],'add-collector':['collector','Коллектор'],'add-counter':['counter','Счётчик'],'add-passive':['coins','Пассивный доход'],'machine-type-consumers':['settings','Потребление'],'add-source':['source','Источник'],'add-sink':['sink','Поглотитель'],'add-script':['code','Обработка данных'],'add-preview':['eye','Предпросмотр'],'add-portal':['portal','Портал'],'container-group':['layers','Группа узлов'],'group-container':['box','В контейнер'],'canvas-back':['back','Назад'],
  'connection-new-node':['plus','Новый узел'],'new-project':['plus','Новый проект'],'import':['upload','Загрузить проект'],'export':['download','Сохранить проект'],'library-export':['download','Экспорт'],'library-import':['upload','Подключить'],
  'clear-selection':['close','Снять выделение',true],'balance-toggle':['collapse','Краткий вид',true],'cancel-new':['close','Отмена'],'save-before-new':['save','Сохранить текущий'],'confirm-new':['plus','Создать'],
  'canvas-reset':['reset','Сбросить по теме'],'recipe-save-update':['save','Обновить выбранный'],'recipe-icon-edit':['imageEdit','Выбрать иконку'],'recipe-editor-resources':['coins','Глобальные ресурсы'],'recipe-editor-cancel':['close','Отмена'],'icon-clear':['close','Убрать иконку'],'icon-save':['check','Сохранить'],'script-test':['play','Проверить'],'resource-add':['plus','Ресурс'],'library-variable-new':['plus','Создать переменную'],'library-transport-new':['plus','Создать транспорт'],'transport-profile-icon':['imageEdit','Выбрать иконку'],'library-new':['plus','Создать'],'library-recipe-new':['plus','Создать рецепт']
 };
 const attributes={editPassive:['settings','Настроить доход'],openPreview:['eye','Посмотреть'],fuelSourceSettings:['settings','Настройки источника топлива'],editVariable:['edit','Изменить переменную'],deleteVariable:['trash','Удалить переменную'],editTransport:['edit','Изменить транспорт'],deleteTransport:['trash','Удалить транспорт'],removeTransportSubtype:['trash','Удалить подтип'],transportSubtypeIcon:['imageEdit','Изменить иконку'],subtypeIcon:['imageEdit','Изменить иконку'],subtypeConsumers:['settings','Потребление'],subtypeRemove:['trash','Удалить подтип'],consumerRemove:['trash','Удалить потребление'],passiveRemove:['trash','Удалить ресурс'],fitMachines:['calculator','Подобрать машины'],machineSettings:['settings','Настройки'],libraryEdit:['edit','Редактировать'],libraryMove:['up','Переместить'],inspectNode:['eye','Редактировать в отдельном окне'],closeInspector:['close','Закрыть окно'],routingAdd:['plus','Добавить порт'],routingRemove:['close','Удалить порт'],deleteNode:['trash','Удалить узел'],collapseNode:['collapse','Свернуть узел'],changeType:['layers','Выбрать тип узла'],saveRecipe:['save','Сохранить рецепт'],addRow:['plus','Добавить предмет'],removeRow:['trash','Удалить предмет'],rowSettings:['settings','Теги, данные и действие'],nodeResources:['coins','Глобальные ресурсы'],openContainer:['open','Открыть контейнер'],renameContainer:['edit','Переименовать контейнер'],ungroupContainer:['unpack','Распаковать контейнер'],findPortals:['find','Найти связанные порталы'],editScript:['code','Изменить операции'],takeRecipe:['plus','Взять рецепт в курсор'],editRecipe:['edit','Изменить рецепт'],deleteRecipe:['trash','Удалить рецепт'],takeType:['plus','Взять узел'],typeRecipes:['library','Рецепты типа'],deleteType:['trash','Удалить тип узла'],itemMeta:['settings','Теги и данные предмета'],deleteItem:['trash','Удалить предмет'],editMetadata:['settings','Теги, данные и действие'],editRemove:['trash','Удалить строку'],editAdd:['plus','Добавить предмет'],removeResource:['trash','Удалить ресурс'],nodeIcon:['imageEdit','Изменить иконку узла'],itemIconEdit:['imageEdit','Изменить иконку предмета'],typeIconEdit:['imageEdit','Изменить иконку типа узла']};
 function labelIcon(label){if(/Источник топлива|Fuel source/.test(label))return 'fuel';if(/^(?:Редактировать|Изменить|Edit|Change) (?:предмет|item|узел|node)/i.test(label))return 'edit';if(/Закрепить узел|Lock node/i.test(label))return 'lock';if(/Подобрать машины|Fit machines/i.test(label))return 'calculator';if(/Перемещение предмета|Item transport/i.test(label))return 'transport';if(/Групп|Group/i.test(label))return 'layers';if(/Пассивный доход|Passive income/i.test(label))return 'coins';if(/Добавить точку|Add point/i.test(label))return 'bend';if(/Удалить точку|Delete point/i.test(label))return 'close';if(/Вместимость линии|Line capacity/.test(label))return 'capacity';if(/Радиус углов|Corner radius/.test(label))return 'corner';if(/^Save\b/i.test(label))return 'save';for(const [pattern,icon] of [[/note settings/i,'settings'],[/note/i,'text'],[/splitter/i,'splitter'],[/collector/i,'collector'],[/counter/i,'counter'],[/disable/i,'pause'],[/enable/i,'play'],[/find/i,'find'],[/unpack/i,'unpack'],[/open/i,'open'],[/delete/i,'trash'],[/collapse/i,'collapse'],[/expand/i,'expand'],[/copy/i,'copy'],[/color/i,'palette'],[/icon/i,'image'],[/rename|change id/i,'edit'],[/operations|data processing/i,'code'],[/\bsource\b/i,'source'],[/sink/i,'sink'],[/preview/i,'eye'],[/portal/i,'portal'],[/container/i,'box'],[/recipe/i,'library'],[/type/i,'layers'],[/save/i,'save'],[/show|fit/i,'fit'],[/clear/i,'close']])if(pattern.test(label))return icon;if(/Настройки надписи/.test(label))return 'settings';if(/надпись|Надпись/.test(label))return 'text';if(/Распределитель/.test(label))return 'splitter';if(/Коллектор/.test(label))return 'collector';if(/Счётчик/.test(label))return 'counter';if(/Отключить/.test(label))return 'pause';if(/Включить/.test(label))return 'play';if(/Найти/.test(label))return 'find';if(/Распаковать/.test(label))return 'unpack';if(/Открыть/.test(label))return 'open';if(/Удалить/.test(label))return 'trash';if(/Свернуть/.test(label))return 'collapse';if(/Развернуть/.test(label))return 'expand';if(/копию/.test(label))return 'copy';if(/цвет/.test(label))return 'palette';if(/иконку/.test(label))return 'image';if(/Переименовать|Изменить ID/.test(label))return 'edit';if(/операции|Обработка/.test(label))return 'code';if(/Источник/.test(label))return 'source';if(/Поглотитель/.test(label))return 'sink';if(/Предпросмотр/.test(label))return 'eye';if(/Портал/.test(label))return 'portal';if(/контейнер/.test(label))return 'box';if(/рецепт/.test(label))return 'library';if(/тип/.test(label))return 'layers';if(/Сохранить/.test(label))return 'save';if(/Показать/.test(label))return 'fit';if(/Снять/.test(label))return 'close';return 'plus';}
 function decorate(root){
  if(!root?.querySelectorAll)return;
  for(const brand of root.querySelectorAll('[data-brand-icon]'))brand.innerHTML=html('splitter');
  for(const b of root.querySelectorAll('button')){
   if(b.dataset.port!==undefined||b.id==='item-create-icon')continue;
   if(b.dataset.locatePortal!==undefined){const strong=b.querySelector('strong');if(strong&&!strong.querySelector('.ui-icon'))strong.insertAdjacentHTML('afterbegin',html('portal'));continue;}
   let desc=ids[b.id],compact=false;
   for(const [key,info] of Object.entries(attributes))if(b.dataset[key]!==undefined){desc=info;compact=!['editScript','editAdd','libraryEdit','machineSettings','openPreview'].includes(key);break;}
   if(b.dataset.libraryMove!==undefined){desc=[b.dataset.moveStep==='1'?'down':'up',b.getAttribute('aria-label')];compact=true;}
   if(b.dataset.fuelToggle!==undefined){const shown=b.getAttribute('aria-expanded')==='true';desc=['fuel',shown?'Скрыть топливо':'Показать топливо'];compact=true;}
   if(b.dataset.nodeEditMode!==undefined){const editable=b.getAttribute('aria-pressed')==='true';desc=[editable?'lock':'edit',editable?'Закрепить узел':'Редактировать узел'];compact=true;}
   if(b.dataset.quantityModeValue!==undefined){const time=b.dataset.quantityModeValue==='time';desc=[time?'clock':'cycle',time?'За время':'За цикл'];compact=false;}
   if(b.id==='node-picker-confirm'){desc=[b.closest('#node-type-dialog')?.querySelector('#node-picker-recipe-field')?.hidden?'check':'plus',b.textContent.trim()];}
   if(b.id==='node-picker-edit-type')desc=['settings','Редактировать выбранный тип…'];
   if(b.id==='node-picker-save-type')desc=['save','Сохранить новый тип…'];
   if(b.dataset.calculationMode!==undefined){desc=[b.getAttribute('aria-pressed')==='true'?'back':'forward',b.getAttribute('aria-label')];compact=true;}
   if(b.dataset.utilityToggle!==undefined){const mode=b.dataset.rateMode;desc=[mode==='fuel'?'fuel':mode==='demand'?'demand':mode==='all'?'infinity':mode==='limited'?'limit':'settings',b.getAttribute('aria-label')];compact=true;}
   if(b.dataset.routingAdd!==undefined){desc=['plus',b.dataset.routingAdd==='inputs'?'Вход':'Выход'];compact=false;}
   if(!desc&&b.id?.endsWith('-close'))desc=['close','Закрыть',true];if(!desc&&b.id==='close-help')desc=['close','Закрыть справку',true];
   if(!desc&&b.closest('#type-create,#item-create'))desc=['plus','Добавить',true];
   if(!desc&&b.id?.endsWith('-delete'))desc=['trash','Удалить'];
   if(!desc&&b.type==='submit'&&b.closest('form'))desc=[/Сохранить|Save/.test(b.textContent)?'save':'check',root.FactoryI18n?.staticText(b)||b.textContent.trim()||'Сохранить'];
   if(!desc&&b.dataset.libraryTab!==undefined)desc=[({libraries:'library',items:'layers',recipes:'library',nodeTypes:'box',variables:'variable',transports:'transport'})[b.dataset.libraryTab]||'box',root.FactoryI18n?.staticText(b)||b.textContent.trim()];
   if(!desc&&b.dataset.contextAction!==undefined)desc=[labelIcon(b.textContent),b.textContent.trim()];
   if(!desc&&b.dataset.locatePortal!==undefined)continue;
   if(!desc)continue;
   let [icon,label,iconOnly]=desc;compact=compact||!!iconOnly;
   if(b.id==='recipe-editor-resources'){const count=b.textContent.match(/\(\d+\)/);if(count)label+=' '+count[0];}
   if(b.dataset.collapseNode!==undefined){const folded=b.getAttribute('aria-expanded')==='false';icon=folded?'expand':'collapse';label=folded?'Развернуть узел':'Свернуть узел';}
   if(b.id==='theme-toggle')icon=b.ownerDocument.documentElement.dataset.theme==='dark'?'sun':'moon';
   label=uiText(label);const titleSource=root.FactoryI18n?.staticSource(b,'title'),ariaSource=root.FactoryI18n?.staticSource(b,'aria-label');if(titleSource)b.setAttribute('title',uiText(titleSource));else if(!b.getAttribute('title')||b.dataset.uiTitleAssigned){b.setAttribute('title',label);b.dataset.uiTitleAssigned='true';}if(ariaSource)b.setAttribute('aria-label',uiText(ariaSource));else if(!b.hasAttribute('aria-label')||b.dataset.uiAriaAssigned){b.setAttribute('aria-label',label);b.dataset.uiAriaAssigned='true';}
   if(b.querySelector('.custom-icon'))continue;
   const slot=b.querySelector('.toolbar-icon');if(slot){slot.innerHTML=html(icon);continue;}
   const key=icon+'|'+label+'|'+compact;if(b.dataset.uiSignature===key&&b.querySelector('.ui-icon'))continue;
   b.dataset.uiSignature=key;b.classList.add(compact?'icon-only-button':'icon-label-button');
   b.innerHTML=html(icon);if(!compact){const span=b.ownerDocument.createElement('span');span.className='button-label';span.textContent=b.dataset.editScript!==undefined?uiText('Операции'):label;b.append(span);}
  }
 }
 const api={html,decorate};if(typeof module!=='undefined')module.exports=api;else root.FactoryUIIcons=api;
})(globalThis);
