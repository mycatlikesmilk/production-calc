(function(){
 const $=selector=>document.querySelector(selector),dialog=$('#onboarding-dialog'),card=$('#onboarding-card'),storageKey='potok-onboarding-v1',t=(message,values=[])=>uiText(message,values);
 const steps=[
  {
    "id": "welcome",
    "title": "Добро пожаловать в Поток",
    "body": "Соберём цепочку на основном канвасе с настоящими узлами, кнопками и настройками. Ваш проект временно сменится примером и восстановится после завершения или выхода."
  },
  {
    "id": "place-source",
    "title": "Поставьте источник",
    "body": "В инструментах выберите «Источник». Пока узел в курсоре, нажмите на свободное место слева на канвасе."
  },
  {
    "id": "configure-source",
    "title": "Настройте подачу сырья",
    "body": "В источнике выберите предмет Ore, задайте количество 4 и интервал 1 секунду. После ввода нажмите вне поля: источник будет выдавать 4 Ore в секунду."
  },
  {
    "id": "create-machine",
    "title": "Создайте машину",
    "body": "Дважды нажмите на свободное место правее источника. В двух списках выберите тип Furnace и рецепт Ingot, затем нажмите «Новый узел». На канвасе появится настроенный узел."
  },
  {
    "id": "recipe",
    "title": "Выберите рецепт",
    "body": "В узле уже выбран Ingot: слева вход Ore, справа выход Ingot. Список под названием позволяет переключать сохранённые рецепты. Название, ингредиенты и цикл защищены от случайного изменения."
  },
  {
    "id": "machines",
    "title": "Задайте количество машин",
    "body": "В поле количества машин укажите 2 и выйдите из поля. Для этого примера включите «Подсчёт с начала» кнопкой со стрелкой под рецептом. Каждая печь расходует 2 Ore и производит 1 Ingot за секунду. Вместе им нужны 4 Ore в секунду."
  },
  {
    "id": "connect-source",
    "title": "Соедините источник с машиной",
    "body": "Протяните связь от выхода источника справа к входу Ore у печи слева. Входы расположены слева, выходы справа."
  },
  {
    "id": "place-sink",
    "title": "Поставьте поглотитель",
    "body": "В инструментах выберите «Поглотитель» и поставьте его на свободное место правее печи. Пока узел в курсоре, подсвечен весь канвас."
  },
  {
    "id": "connect-sink",
    "title": "Подключите потребителя",
    "body": "Протяните связь от выхода Ingot у печи к входу поглотителя. Поглотитель принимает всю продукцию, которая в него поступает."
  },
  {
    "id": "shortage",
    "title": "Посмотрите, как влияет нехватка",
    "body": "В источнике замените количество 4 на 2 и выйдите из поля. Сравните источник, печь и поглотитель: загрузка печи снизится до 50%, а выпуск и потребление — до 1 Ingot в секунду."
  },
  {
    "id": "restore",
    "title": "Восстановите производство",
    "body": "Верните источнику количество 4 и выйдите из поля. Проверьте печь и поглотитель: выпуск и потребление снова составляют 2 Ingot в секунду."
  },
  {
    "id": "selection",
    "title": "Посмотрите баланс выбранного узла",
    "body": "Выделите печь кликом по её заголовку. Баланс слева внизу показывает только выбранные узлы. Для нескольких узлов можно протянуть рамку по пустому месту."
  },
  {
    "id": "balance",
    "title": "Посмотрите баланс всей схемы",
    "body": "Нажмите на пустое место, чтобы снять выделение. Затем нажмите баланс слева внизу: он переключается между кратким и подробным видом и теперь показывает всю схему."
  },
  {
    "id": "library",
    "title": "Откройте библиотеку",
    "body": "Нажмите «Библиотека» в верхнем меню. Здесь хранятся типы узлов, рецепты и предметы. В примере уже подготовлены Furnace, Ingot и Ore. Осмотрите библиотеку и закройте окно, чтобы продолжить обучение."
  },
  {
    "id": "finish",
    "title": "Первая цепочка готова",
    "body": "Вы освоили узлы, рецепты, количество машин, связи, нехватку сырья, выделение и библиотеку. Сейчас вернём ваш проект. Повторить практику можно через «Меню → Обучение»."
  }
];
 let active=false,index=0,snapshot=null,scene=null,balanceTouched=false,libraryTouched=false,lastBalance=null;
 function remember(status){try{localStorage.setItem(storageKey,status);}catch{}}
 function captureUI(){return {menu:$('#main-menu').hidden,tools:$('#tools-panel').hidden,library:$('#library-panel').hidden,tab:libraryTab,search:$('#library-search').value,filter:recipeTypeFilter,menuScroll:$('#main-menu').scrollTop,toolsScroll:$('#tools-panel').scrollTop,libraryScroll:$('#library-panel').scrollTop,listScroll:$('#library-list').scrollTop,focus:document.activeElement};}
 function panels(menu,tools,library){$('#main-menu').hidden=!menu;$('#tools-panel').hidden=false;if(library)openLibraryWindow();else closeLibraryWindow();$('#app-menu-toggle').setAttribute('aria-expanded',String(menu));$('#tools-toggle').setAttribute('aria-expanded',String(tools));}
 function restoreUI(saved){libraryTab=saved.tab;recipeTypeFilter=saved.filter;$('#library-search').value=saved.search;renderLibrary();panels(!saved.menu,!saved.tools,!saved.library);$('#main-menu').scrollTop=saved.menuScroll;$('#tools-panel').scrollTop=saved.toolsScroll;$('#library-panel').scrollTop=saved.libraryScroll;$('#library-list').scrollTop=saved.listScroll;if(saved.focus?.isConnected)saved.focus.focus({preventScroll:true});}
 function progress(){if(!$('#library-panel').hidden)libraryTouched=true;return FactoryTutorialCanvas.progress(state,steps[index].id,balanceTouched,{selected:[...selected],libraryOpen:libraryTouched});}
 function targets(){
  const p=progress(),node=n=>n?'#nodes [data-node="'+CSS.escape(n.id)+'"]':null,chain=()=>[node(p.source),node(p.candidate),node(p.sink)].filter(Boolean),id=steps[index].id;
  if(id==='welcome')return [];
  if(id==='finish')return ['#viewport'];
  if(id==='place-source'||id==='place-sink'){
   if(brush)return ['#viewport'];const placed=id==='place-source'?p.source:p.sink;
   return [node(placed)||($('#tools-panel').hidden?'#tools-toggle':id==='place-source'?'#add-source':'#add-sink')];
  }
  if(id==='configure-source')return [node(p.source)||'#viewport'];
  if(['create-machine','recipe','machines'].includes(id))return [node(p.candidate)||'#viewport'];
  if(id==='connect-source'||id==='connect-sink')return ['#viewport'];
  if(id==='shortage'||id==='restore')return p.complete?chain():[node(p.source)||'#viewport'];
  if(id==='selection')return [node(p.candidate),'#balance'].filter(Boolean);
  if(id==='balance')return ['#balance'];
  if(id==='library')return [$('#library-panel').hidden?'#library-toggle':'#library-panel'];
  return [];
 }
 function sync(){
  if(!active||!scene)return;
  if(steps[index].id==='balance'&&lastBalance!==null&&lastBalance!==state.balanceMode)balanceTouched=true;
  lastBalance=state.balanceMode;const done=progress().complete;
  $('#onboarding-task').textContent=index>0&&index<steps.length-1?t(done?'Готово — можно продолжать':'Выполните действие на канвасе'):'';
  card.dataset.ready=String(done);$('#onboarding-task').dataset.ready=String(done);$('#onboarding-next').disabled=!done;position();
 }
 function showStep(){
  const step=steps[index];$('#onboarding-title').textContent=t(step.title);$('#onboarding-description').textContent=t(step.body);
  $('#onboarding-example').hidden=true;$('#onboarding-progress').textContent=index===0?t('Короткая практика'):index===steps.length-1?t('Практика завершена'):t('Шаг {0} из {1}',[index,steps.length-2]);
  $('#onboarding-progress-fill').style.width=(index/(steps.length-1)*100)+'%';$('#onboarding-back').hidden=index===0;
  $('#onboarding-next').textContent=t(index===0?'Начать':index===steps.length-1?'Вернуться к проекту':'Далее');$('#onboarding-skip').textContent=t(index===0?'Позже':'Завершить обучение');
  for(const language of ['ru','en'])$('#onboarding-lang-'+language).setAttribute('aria-pressed',String(FactoryI18n.language===language));
  dialog.dataset.practice=String(index>0);sync();$('#onboarding-title').focus({preventScroll:true});
 }
 function focusRects(){
  const rects=[];
  for(const selector of targets()){
   const element=$(selector);if(!element)continue;const r=element.getBoundingClientRect();if(!r.width||!r.height)continue;
   let next={left:Math.max(8,r.left-6),top:Math.max(8,r.top-6),right:Math.min(window.innerWidth-8,r.right+6),bottom:Math.min(window.innerHeight-8,r.bottom+6)};
   if(next.right<=next.left||next.bottom<=next.top)continue;
   for(let i=0;i<rects.length;){const other=rects[i];if(next.left<=other.right&&next.right>=other.left&&next.top<=other.bottom&&next.bottom>=other.top){next={left:Math.min(next.left,other.left),top:Math.min(next.top,other.top),right:Math.max(next.right,other.right),bottom:Math.max(next.bottom,other.bottom)};rects.splice(i,1);i=0;}else i++;}
   rects.push(next);
  }
  return rects.map(r=>({...r,width:r.right-r.left,height:r.bottom-r.top}));
 }
 function position(){
  if(!active)return;const w=window.innerWidth,h=window.innerHeight,rects=focusRects(),r=rects[0],spot=$('#onboarding-spotlight');spot.hidden=rects.length!==1;
  let path='M0 0H'+w+'V'+h+'H0Z';
  for(const rect of rects){const {left:x,top:y,width:rw,height:rh}=rect,radius=Math.min(10,rw/2,rh/2);path+='M'+(x+radius)+' '+y+'H'+(x+rw-radius)+'Q'+(x+rw)+' '+y+' '+(x+rw)+' '+(y+radius)+'V'+(y+rh-radius)+'Q'+(x+rw)+' '+(y+rh)+' '+(x+rw-radius)+' '+(y+rh)+'H'+(x+radius)+'Q'+x+' '+(y+rh)+' '+x+' '+(y+rh-radius)+'V'+(y+radius)+'Q'+x+' '+y+' '+(x+radius)+' '+y+'Z';spot.style.left=x+'px';spot.style.top=y+'px';spot.style.width=rw+'px';spot.style.height=rh+'px';}
  $('#onboarding-mask').setAttribute('d',path);
  card.style.width=Math.min(370,w-32)+'px';const cw=card.offsetWidth||Math.min(370,w-32),ch=card.offsetHeight||300,gap=18,clamp=(n,max)=>Math.max(16,Math.min(n,Math.max(16,max-16)));
  let point={x:(w-cw)/2,y:(h-ch)/2};
  if(r){const candidates=[{x:r.left+r.width+gap,y:r.top},{x:r.left-cw-gap,y:r.top},{x:r.left+(r.width-cw)/2,y:r.top+r.height+gap},{x:r.left+(r.width-cw)/2,y:r.top-ch-gap}].map(p=>({x:clamp(p.x,w-cw),y:clamp(p.y,h-ch)}));const overlap=p=>Math.max(0,Math.min(p.x+cw,r.left+r.width)-Math.max(p.x,r.left))*Math.max(0,Math.min(p.y+ch,r.top+r.height)-Math.max(p.y,r.top));point=candidates.reduce((best,p)=>overlap(p)<overlap(best)?p:best);}
  if(index>0&&w<850)point={x:(w-cw)/2,y:h-ch-16};
  card.style.left=clamp(point.x,w-cw)+'px';card.style.top=clamp(point.y,h-ch)+'px';
 }
 function start(){
  if(active)return true;if(drag||brush||connection||hasEditorDialog()){toast(t('Сначала завершите текущую операцию или закройте окно'));return false;}
  document.activeElement?.blur();stopViewMovement(false);window.FactoryChoices?.close();snapshot=captureUI();active=true;index=0;balanceTouched=false;libraryTouched=false;
  try{scene=FactoryTutorialCanvas.begin();balancePreferences().minimized=false;renderBalance();lastBalance=state.balanceMode;panels(false,false,false);dialog.hidden=false;dialog.show();remember('offered');showStep();return true;}
  catch(error){active=false;if(scene)FactoryTutorialCanvas.end(scene);scene=null;dialog.hidden=true;if(snapshot)restoreUI(snapshot);snapshot=null;notifyError(error.message);return false;}
 }
 function finish(status='dismissed'){
  if(!active)return;const saved=snapshot,previous=scene;active=false;snapshot=null;scene=null;window.FactoryChoices?.close();dialog.close();dialog.hidden=true;
  if(previous)FactoryTutorialCanvas.end(previous);if(saved)restoreUI(saved);remember(status);
 }
 function next(){if(!active||!progress().complete)return;if(index===steps.length-1){finish('completed');return;}index++;if(steps[index].id==='balance'){balanceTouched=false;lastBalance=state.balanceMode;}panels(false,['place-source','place-sink'].includes(steps[index].id),false);showStep();}
 function back(){if(active&&index>0){index--;panels(false,['place-source','place-sink'].includes(steps[index].id),false);showStep();}}
 function chooseLanguage(language){if(!active)return;window.FactoryChoices?.close();FactoryI18n.setLanguage(language);render();renderLibrary();showStep();}
 $('#tutorial-toggle').onclick=start;$('#onboarding-next').onclick=next;$('#onboarding-back').onclick=back;$('#onboarding-skip').onclick=()=>finish();$('#onboarding-close').onclick=()=>finish();
 $('#onboarding-lang-ru').onclick=()=>chooseLanguage('ru');$('#onboarding-lang-en').onclick=()=>chooseLanguage('en');
 card.addEventListener('pointerdown',e=>e.stopPropagation());card.addEventListener('keydown',e=>e.stopPropagation());dialog.addEventListener('close',()=>{if(active)finish();});
 window.addEventListener('keydown',e=>{if(!active||hasEditorDialog())return;const editable=e.target?.closest?.('input,textarea,select,.choice-popup');if(e.key==='Escape'&&!brush&&!connection&&!drag&&!editable){e.preventDefault();e.stopImmediatePropagation();finish();}},true);
 window.addEventListener('resize',position);window.addEventListener('pointerup',()=>{if(active)setTimeout(sync,0);});window.addEventListener('click',()=>{if(active)setTimeout(sync,0);});
 window.FactoryOnboarding={start,finish,next,back,position,sync,chooseLanguage,get active(){return active;},get index(){return index;},get stepCount(){return steps.length;},get targets(){return targets();},get step(){return steps[index].id;}};
 let offer=false;try{offer=!localStorage.getItem(storageKey);}catch{offer=true;}if(offer)setTimeout(()=>{if(!active&&!hasEditorDialog()&&!drag&&!brush&&!connection)start();},450);
})();
