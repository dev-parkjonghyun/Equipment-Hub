// 장비 리스트 개편: 상세 보기·점검표·치수 근거 분류. 치수는 3D 가 쓰는 값 그대로여야 한다.
const {makeHarness}=require('./harness.js');
const H=makeHarness(`switchMode,renderList,setListView,specInfo,eqIssues,sizeText,detailHTML,pickDetail,openDetail,closeDetail,
 applyServerSpecs,setAudit,openInList,specOf,ownSpec,dispName,eqPhoto,
 EQ:()=>EQUIPMENT,ls:()=>listState,st:()=>state,did:()=>detailId`,{runTimers:true});
const A=H.api, L=A.ls(), body=()=>H.store['list-body'].innerHTML, E=id=>A.EQ().find(e=>e.id===id);
let pass=0,fail=0;
const t=(n,c,i)=>{c?(pass++,console.log('  ✅',n)):(fail++,console.log('  ❌',n,i===undefined?'':i))};

console.log('=== 1. 기본 보기 = 상세 ===');
A.switchMode('list');
t('상세가 기본', L.view==='detail' && body().includes('id="dt-main"'));
t('왼쪽에 전 장비', (body().match(/class="dt-it/g)||[]).length===113);
t('분류 머리줄', body().includes('카메라 · 6대'));

console.log('=== 2. 치수 근거 분류 (서버 행 기준) ===');
const row=(id,w,d,h,src,rule,basis,mn,mx)=>({id,w,d,h,h_min:mn??null,h_max:mx??null,default_h:null,src,rule,basis});
A.applyServerSpecs([
  row('CAM-003',.131,.08,.096,'제조사 공식','자산 전용','Sony 공식 131.3×96.4×79.8mm'),
  row('LEN-002',.088,.2,.088,'제조사 공식','자산 전용',null),
  row('AUD-001',.102,.02,.0074,'제조사 공식','자산 전용','EH 3D 모델에서 잰 크기 (2026-10, models/*_threejs.js)'),
  row('LEN-001',.09,.13,.09,'추정','카테고리 기본',null),
  row('TRP-001',1,1,1.2,'제조사 공식','자산 전용','Manfrotto 공식 27~157cm',.27,1.57),
]);
const src=id=>A.specInfo(E(id)).src;
t('공식', src('CAM-003')==='off');
t('3D 모델에서 잰 값은 3D 실측', src('AUD-001')==='m3d');
t('분류 기본값은 임시값', src('LEN-001')==='tmp');
t('계열 치수(A스탠드)도 인정', src('STD-A-001')==='off' && A.specInfo(E('STD-A-001')).max===300);
const noSpec=A.EQ().find(e=>!A.ownSpec(e.id));
t('치수가 없으면 숫자를 지어내지 않음', src(noSpec.id)==='none' && A.sizeText(A.specInfo(noSpec))==='—');
t('cm 표기', A.sizeText(A.specInfo(E('CAM-003')))==='13.1 × 8 × 9.6cm', A.sizeText(A.specInfo(E('CAM-003'))));

console.log('=== 3. 확인할 점 ===');
const iss=id=>A.eqIssues(E(id)).map(x=>x.t).join('|');
t('출처 표기 오류', iss('AUD-001').includes('출처 표기 수정'));
t('공식인데 근거 없음', iss('LEN-002').includes('공식 근거 비어 있음'));
t('서버와 3D 치수가 다르면 알림', iss('TRP-001').includes('DB 치수와 3D 치수가 다름'));
t('보이는 높이는 3D 가 쓰는 값', A.specInfo(E('TRP-001')).max===Math.round(A.specOf('TRP-001').hMax*1000)/10);
t('다르면 서버 근거를 갖다 붙이지 않음', A.specInfo(E('TRP-001')).basis==='');
const keep=E('LIT-005'); keep.note='클램프 고장'; keep.status='정상';
t('메모는 고장인데 상태는 정상', iss('LIT-005').includes('클램프 고장'));
keep.note='';

console.log('=== 4. 상세 ===');
A.st().sets={a:{name:'BIC 디폴트',eqIds:['CAM-003']}};
const d=A.detailHTML(E('CAM-003'));
t('치수 3칸·근거·세트', d.includes('13.1cm') && d.includes('Sony 공식') && d.includes('BIC 디폴트'));
t('별칭·보관위치·비고 고치기', ["'nick'","'loc'","'note'"].every(k=>d.includes(`setEq('CAM-003',${k}`)));
t('상태 바꾸기', d.includes("cycleStatus('CAM-003')"));
E('CAM-003').note='<b>x</b>"'; t('메모 글자 그대로(HTML 아님)', !A.detailHTML(E('CAM-003')).includes('<b>x</b>')); E('CAM-003').note='';
A.pickDetail('LIT-005'); t('고르면 바뀜', A.did()==='LIT-005' && H.store['dt-main'].innerHTML.includes('LIT-005'));
A.openInList('STD-C-001'); t('배치도에서 상세 열기', A.did()==='STD-C-001' && L.view==='detail');

console.log('=== 4-1. 제품 사진 ===');
t('사진 있는 장비', A.detailHTML(E('CAM-003')).includes('class="dt-photo"') && A.eqPhoto(E('CAM-003')).u.startsWith('https://'));
t('사진 없으면 크기 상자', !A.detailHTML(E('STD-C-001')).includes('class="dt-photo"') && A.detailHTML(E('STD-C-001')).includes('dt-box'));
E('STD-C-001').img='https://example.com/a.jpg'; t('직접 넣은 주소가 먼저', A.eqPhoto(E('STD-C-001')).u==='https://example.com/a.jpg');
E('STD-C-001').img='javascript:alert(1)'; t('https 가 아니면 안 씀', A.eqPhoto(E('STD-C-001'))===null); E('STD-C-001').img='';

console.log('=== 5. 점검표 ===');
A.setListView('audit');
const n=()=>(body().match(/<tr onclick/g)||[]).length;
t('전 장비', n()===113, n());
A.setAudit('src','m3d'); t('근거로 거르기', n()===1, n());
A.setAudit('src',''); A.setAudit('issue',true);
t('확인할 것만', n()>0 && n()<113 && !body().includes('<span>없음</span>'), n());
A.setAudit('issue',false);
A.openDetail('CAM-003'); t('행을 누르면 상세, 돌아갈 길 표시', L.view==='detail' && body().includes('‹ 점검표'));
A.closeDetail(); t('점검표로 복귀', L.view==='audit');
A.setListView('card'); t('카드에 크기와 근거', body().includes('13.1 × 8 × 9.6cm') && body().includes('class="src src-off"'));
A.setListView('detail');
L.q='없는장비123'; A.renderList(); t('결과 없음 안내', body().includes('조건에 맞는 장비가 없어요')); L.q='';

console.log('\n결과: '+pass+' 통과 / '+fail+' 실패');
process.exit(fail?1:0);
