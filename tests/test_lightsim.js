// 조명 시뮬레이션 — 광량(cd)·조도(lux) 계산과 3D 스포트라이트 연동 검증.
const {APP}=require('./paths.js');
const {makeHarness}=require('./harness.js');
const H=makeHarness(`buildItemMesh,photoOf,modOptics,lightOptics,lightCd,lightCCT,cctColor,simPoints,
 simLuxAt,simNearestStop,attachSimLight,updateSimLight,setSimExpo,
 T:()=>THREE,EQ:()=>EQUIPMENT,ST:()=>state,
 setSim:v=>{lightSimOn=v},setR3:v=>{R3=v},getR3:()=>R3`,{runTimers:true});
const A=H.api, THREE=A.T();
let pass=0,fail=0;
const t=(n,c,i)=>{c?(pass++,console.log('  ✅',n)):(fail++,console.log('  ❌',n,i===undefined?'':i))};
const near=(a,b,e)=>Math.abs(a-b)<=(e===undefined?Math.abs(b)*0.01+1e-6:e);
const EQ=id=>A.EQ().find(e=>e.id===id);
const item=(id,extra)=>Object.assign({eqId:id,x:0,y:0,h3:1.8,rot:0},extra||{});
const spots=o=>{let n=0;o.traverse(x=>{if(x.isSpotLight)n++;});return n;};
function mkR3(){const sc=new THREE.Scene(),w=new THREE.Group();sc.add(w);
  return {scene:sc,world:w,picks:[],lights:[],simShadowN:0,renderer:{toneMappingExposure:1,shadowMap:{}}};}

console.log('=== 1. 기본 상태: 조명은 빛을 내지 않는다 ===');
A.setSim(false); A.setR3(mkR3());
t('시뮬 OFF → SpotLight 없음', spots(A.buildItemMesh(EQ('LIT-001'),item('LIT-001')))===0);

console.log('=== 2. 광도(cd) 계산 ===');
A.ST().simExpo={iso:400,sh:'1/50',amb:20};
const P500=A.photoOf(EQ('LIT-001'));
t('모디 없음 → 1m 조도 그대로', near(A.lightCd(EQ('LIT-001'),item('LIT-001')),P500.lux1m));
t('디머 50% → 절반', near(A.lightCd(EQ('LIT-001'),item('LIT-001',{lt:{dim:50}})),P500.lux1m/2));
const narrow=A.lightCd(EQ('LIT-001'),item('LIT-001',{lt:{beam:35}}));
t('빔을 좁히면 밝아짐', narrow>P500.lux1m, narrow);
t('빔각은 범위로 제한', A.lightOptics(EQ('LIT-001'),item('LIT-001',{lt:{beam:5}})).beam>=10);
const sb=item('LIT-001',{parts:[{slot:'mod',eqId:'MOD-002'}]});
t('소프트박스 인식', A.modOptics(sb)&&A.modOptics(sb).name==='소프트박스', A.modOptics(sb)&&A.modOptics(sb).name);
const sbCd=A.lightCd(EQ('LIT-001'),sb);
t('소프트박스 → 1.5~4 stop 손실', Math.log2(P500.lux1m/sbCd)>1.5&&Math.log2(P500.lux1m/sbCd)<4, Math.log2(P500.lux1m/sbCd).toFixed(2));
t('소프트박스 섀도 near 가 천 바깥', A.modOptics(sb).near>=0.3);
t('랜턴(MOD-003)', A.modOptics(item('LIT-001',{parts:[{slot:'mod',eqId:'MOD-003'}]})).name==='랜턴');
t('프레넬(MOD-005)', A.modOptics(item('LIT-005',{parts:[{slot:'mod',eqId:'MOD-005'}]})).name==='프레넬');
t('반사판은 직접광 모디로 안 봄', A.modOptics(item('LIT-001',{parts:[{slot:'mod',eqId:'MOD-010'}]}))===null);

console.log('=== 3. 플래시 ===');
const fl=A.lightCd(EQ('LIT-009'),item('LIT-009'));
A.setSimExpo('sh','1/100');
const fl2=A.lightCd(EQ('LIT-009'),item('LIT-009'));
t('셔터 2배 빠르게 → 등가 lux 2배 (노출량 일정)', near(fl2/fl,2));
t('출력 1/4 → 2 stop', near(A.lightCd(EQ('LIT-009'),item('LIT-009',{lt:{pw:2}}))*4,fl2));
A.setSimExpo('sh','1/50');

console.log('=== 4. 색온도 ===');
const c=A.cctColor(3200), Y=0.2126*c.r+0.7152*c.g+0.0722*c.b;
t('색온도를 바꿔도 밝기 1', near(Y,1,0.01));
t('3200K 는 붉은 쪽', c.r>c.b);
t('고정 색온도 장비는 범위 밖 값 무시', A.lightCCT(EQ('LIT-001'),item('LIT-001',{lt:{cct:3200}}))===5600);

console.log('=== 5. 시뮬 ON: 스포트라이트·조도 ===');
A.setSim(true); const R=mkR3(); A.setR3(R);
const it=item('LIT-001',{x:0,y:2,h3:1.6,rot:180});   // 피사체(원점) 쪽(-Z)을 향함
const m=A.buildItemMesh(EQ('LIT-001'),it);
m.position.set(it.x,0,it.y); m.userData.fid='L1'; m.traverse(o=>{if(o.isMesh)o.userData.fid='L1';});
R.world.add(m); R.picks.push(m);
t('시뮬 ON → SpotLight 1개', spots(m)===1);
t('R3.lights 에 등록', R.lights.length===1);
const rec=R.lights[0]; rec.fid='L1';
t('물리 단위 광도', near(rec.s.intensity,A.lightCd(EQ('LIT-001'),it)));
t('decay 2 (역제곱)', rec.s.decay===2 && rec.s.distance===0);
R.scene.updateMatrixWorld(true);
const lp=new THREE.Vector3(); rec.s.getWorldPosition(lp);
const tp=new THREE.Vector3(); rec.s.target.getWorldPosition(tp);
const dir=tp.clone().sub(lp).normalize();
t('빛이 -Z(피사체 쪽)로 나감', dir.z<-0.9, JSON.stringify(dir));
// 빔 중심선 위 2m 지점, 빛을 정면으로 받는 면
const p=lp.clone().addScaledVector(dir,2), n=dir.clone().negate();
const e=A.simLuxAt(p,n);
t('정면 2m 조도 = cd/4 + 환경광', near(e.tot, rec.s.intensity/4+20, 1), e.tot.toFixed(1));
t('뒤를 보는 면은 직접광 0', A.simLuxAt(p,dir.clone()).per[0]===0);
// 가림: 사이에 상자를 놓으면 0
const box=new THREE.Mesh(new THREE.BoxGeometry(1,1,0.1),new THREE.MeshStandardMaterial());
box.position.copy(lp.clone().addScaledVector(dir,1)); box.userData.fid='X'; box.updateMatrixWorld(true);
R.picks.push(box);
t('사이를 가리면 0 (그림자)', A.simLuxAt(p,n).per[0]===0);
R.picks.pop();
t('틸트 적용', (()=>{const m2=A.buildItemMesh(EQ('LIT-001'),item('LIT-001',{lt:{tilt:-30}}));
  m2.updateMatrixWorld(true);const s=[];m2.traverse(o=>{if(o.isSpotLight)s.push(o)});
  const a=new THREE.Vector3(),b=new THREE.Vector3();s[0].getWorldPosition(a);s[0].target.getWorldPosition(b);
  return b.y<a.y;})());
t('꺼진 조명은 빛 없음', spots(A.buildItemMesh(EQ('LIT-001'),item('LIT-001',{lt:{on:false}})))===0);

console.log('=== 6. 측광 지점 ===');
const pts=A.simPoints({x:0,y:0,h:1.7,pose:'stand',rot:0});
t('4지점', pts.length===4);
t('정면은 +Z', pts[0].n.z>0.99);
t('앉으면 얼굴이 내려감', A.simPoints({x:0,y:0,h:1.7,pose:'sit',rot:0})[0].p.y<pts[0].p.y-0.3);
t('권장 조리개 반올림', A.simNearestStop(5.2)===5.6 && A.simNearestStop(3.0)===2.8);

console.log('\n결과: '+pass+' 통과 / '+fail+' 실패');
process.exit(fail?1:0);
