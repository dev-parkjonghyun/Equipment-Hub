// 2026-12 화면 개편: 상단 바·왼쪽 탭·출고 체크 탭·묶음 상세·씬 목록(월별).
const {APP}=require('./paths.js');
const {makeHarness}=require('./harness.js');
const H=makeHarness(`switchMode,openChecklist,closeChecklist,isCheckOpen,toggleCheck,checkAllItems,setCheckGroup,
 checklistKits,checklistProgress,kitProgress,kitTag,renderCanvas,pickKit,renderKitPanel,closeKitPanel,saveKitAsSet,
 sceneDate,sceneListHTML,setQ:v=>{sceneQ=v},gotoScene,deleteScene,sideTab,togglePalCat,renderPalette,setSaveState,saveState,
 kidRows,addBlockAt,attachBlock,acceptSlot,clearScene,openInList,openKeys,
 cur:currentScene,st:()=>state,ls:()=>listState,EQ:()=>EQUIPMENT,sel:()=>selectedIds,get pane(){return activePane}`,{runTimers:true});
const A=H.api, el=id=>H.store[id];
const html=require('fs').readFileSync(APP,'utf-8');
let pass=0,fail=0;
const t=(n,c,i)=>{c?(pass++,console.log('  ✅',n)):(fail++,console.log('  ❌',n,i===undefined?'':i))};
H.ctx.__confirm=true;
const add=(id,x,y)=>A.addBlockAt(id,x,y);
const link=(c,p)=>{const eq=A.EQ().find(e=>e.id===A.cur().blocks[c].eqId);A.attachBlock(c,p,A.acceptSlot(p,eq.cat));};

console.log('=== 1. 틀 ===');
const body=html.slice(html.indexOf('<body>'));
t('상단 바에 씬·공유·새로고침·더보기', ['id="scene-btn"','id="share-btn"','id="refresh-btn"','id="more-dd"'].every(k=>
  body.indexOf(k)>body.indexOf('id="topbar"') && body.indexOf(k)<body.indexOf('</header>')));
t('초기화는 도구 줄에서 빠지고 더보기에만', !body.slice(body.indexOf('id="layout-tools"'),body.indexOf('id="floor-tools"')).includes('clearScene()')
  && body.slice(body.indexOf('id="more-dd"'),body.indexOf('</header>')).includes('clearScene()'));
t('출고 체크 탭이 보기 도크 안에', body.slice(body.indexOf('id="mode-dock"')).slice(0,300).includes('id="mode-check"'));

A.clearScene(); A.switchMode('layout');
const cam=add('CAM-003',100,100); link(add('LEN-002',300,100),cam); link(add('STO-001',400,100),cam);
const lit=add('LIT-001',700,100);

console.log('=== 2. 출고 체크 탭 ===');
A.openChecklist();
t('열림', A.isCheckOpen() && el('app').dataset.check==='1');
t('저장되는 모드는 그대로 배치도', A.cur().mode==='layout');
const kits=A.checklistKits();
t('묶음 2개 (카메라 먼저)', kits.length===2 && kits[0].cat==='CAM' && kits[1].cat==='LIT', kits.map(k=>k.cat).join());
t('묶음 안에 부품 포함', kits[0].items.length===3);
t('탭에 개수', el('ck-count').textContent==='0/4', el('ck-count').textContent);
A.toggleCheck(cam);
t('묶음 진행', A.kitProgress(cam).done===1 && A.kitProgress(cam).total===3);
t('묶음 꼬리표', A.kitTag(cam).includes('1/3 챙김'));
t('머리줄에도', el('cl-body').innerHTML.includes('1/3 챙김'));
A.setCheckGroup('cat');
t('분류별로 보기', el('cl-body').innerHTML.includes('저장매체'));
A.setCheckGroup('kit');
A.checkAllItems();
t('전부 챙김으로', A.checklistProgress().done===4 && el('cl-left').textContent==='모두 챙겼어요');
t('다 챙긴 묶음 표시', A.kitTag(cam).includes('다 챙김'));
A.switchMode('floor');
t('다른 보기로 가면 닫힘', !A.isCheckOpen() && el('app').dataset.check==='');
A.switchMode('list'); A.openChecklist();
t('장비 리스트에서 눌러도 씬으로 열림', A.isCheckOpen() && A.cur().mode==='layout');
A.closeChecklist();

console.log('=== 3. 묶음 상세 ===');
A.pickKit(cam);
let k=el('kit-panel').innerHTML;
t('이름·번호·부품', k.includes('a7m4') && k.includes('CAM-003') && k.includes('렌즈 1') && k.includes('저장매체 1'));
t('챙김 상태', k.includes('이 묶음은 다 챙겼어요'));
H.ctx.prompt=()=>'카메라 묶음';
A.saveKitAsSet(cam);
const made=Object.values(A.st().sets).find(s=>s.name==='카메라 묶음');
t('부품까지 세트로 저장', made && made.eqIds.join()==='CAM-003,LEN-002,STO-001', made&&made.eqIds.join());
t('고르면 패널이 열림', el('app').dataset.kit==='on');
A.closeKitPanel(); t('× 누르면 선택이 풀리고 패널이 사라짐', el('app').dataset.kit==='empty' && el('kit-panel').innerHTML==='');
A.openInList('LIT-001');
t('장비 상세 열기 → 장비 리스트', A.cur().mode==='list');
A.ls().q='';

console.log('=== 4. 씬 목록 ===');
t('날짜 읽기', A.sceneDate('261221 하나어린이집').day==='12월 21일' && A.sceneDate('261221 하나어린이집').month==='2026년 12월');
t('여러 날', A.sceneDate('260821-22 이노앤').day==='8월 21일~22일', A.sceneDate('260821-22 이노앤').day);
t('날짜 아닌 이름', A.sceneDate('test')===null && A.sceneDate('269999 이상한 날')===null);
A.st().scenes.x1={name:'260808 대구 행사',blocks:{},groups:{},mode:'list'};
A.st().scenes.x2={name:'261107 런앤인스파이어',blocks:{},groups:{},mode:'layout'};
const L=A.sceneListHTML();
t('최근 달이 위로', L.indexOf('2026년 11월')<L.indexOf('2026년 8월') && L.indexOf('2026년 8월')<L.indexOf('날짜 없는 씬'));
A.setQ('대구'); t('이름 검색', A.sceneListHTML().includes('대구 행사') && !A.sceneListHTML().includes('런앤')); A.setQ('');
A.gotoScene('x1');
t('씬을 고르면 장비 리스트가 아니라 배치도로', A.cur().mode==='layout');
A.openChecklist(); A.gotoScene('x2');
t('출고 체크 중 씬을 바꿔도 체크 유지', A.isCheckOpen());
A.deleteScene();
t('씬 삭제 후 남은 씬으로', !A.st().scenes.x2 && !!A.cur() && !el('scene-body').innerHTML.includes('런앤인스파이어'));

console.log('=== 5. 장비 추가 탭 ===');
A.sideTab('equip');
t('전체 보기에선 분류가 접혀 있음', !/cat-group open/.test(el('palette-list').innerHTML));
A.togglePalCat('LIT'); A.renderPalette();
t('펼친 분류는 다시 그려도 유지', /cat-group open cat-LIT/.test(el('palette-list').innerHTML));
A.sideTab('equip');
t('같은 탭을 또 눌러도 안 접힘', !el('app').classList.contains('pal-hidden'));

console.log('=== 6. 저장 상태는 사실대로 ===');
A.saveState();
t('로그인 전엔 이 브라우저', el('save-state').textContent==='이 브라우저에 저장됨');
A.setSaveState('failed'); t('서버 실패', el('save-state').textContent==='이 브라우저에만 저장됨');

console.log('=== 7. 모르는 장비가 부모여도 멈추지 않는다 (회귀) ===');
A.cur().blocks={p:{eqId:'ZZZ-999',x:1,y:1},c:{eqId:'STD-A-001',parent:'p',slot:'support',x:0,y:0}};
let ok=true; try{A.renderCanvas();A.openChecklist();A.pickKit('p');}catch(e){ok=e.message}
t('배치도·체크·상세 모두 그려짐', ok===true, ok);

console.log('\n결과: '+pass+' 통과 / '+fail+' 실패');
process.exit(fail?1:0);
