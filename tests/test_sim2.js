// 2.0 Test (정밀 조명) — 광속 보존·확산 모델 검증.
const {makeHarness}=require('./harness.js');
const H=makeHarness(`s2OmegaEff,s2Falloff,s2Flux,s2Emitters,s2DifKey,photoOf,S2_DIFFS,setSimExpo,
 EQ:()=>EQUIPMENT,ST:()=>state,html:()=>document`,{runTimers:true});
const A=H.api;
let pass=0,fail=0;
const t=(n,c,i)=>{c?(pass++,console.log('  ✅',n)):(fail++,console.log('  ❌',n,i===undefined?'':i))};
const near=(a,b,r)=>Math.abs(a-b)<=Math.abs(b)*(r||0.01)+1e-9;
const EQ=id=>A.EQ().find(e=>e.id===id);
const item=(id,extra)=>Object.assign({eqId:id,x:0,y:0,h3:1.8,rot:0},extra||{});
A.ST().simExpo={iso:400,sh:'1/50',amb:20};
const D2R=Math.PI/180;

console.log('=== 1. 유효 입체각 ===');
t('램버트 반구 = π', near(A.s2OmegaEff(Math.PI/2,1),Math.PI));
const cone=2*Math.PI*(1-Math.cos(10*D2R));
t('딱딱한 10° 원뿔 ≈ 기하 입체각', near(A.s2OmegaEff(10*D2R,0.001),cone,0.02), A.s2OmegaEff(10*D2R,0.001)/cone);
t('페너브라가 크면 입체각 작아짐', A.s2OmegaEff(30*D2R,0.9)<A.s2OmegaEff(30*D2R,0.1));
t('램버트 감쇠 = cos', near(A.s2Falloff(Math.PI/2,1,0.5),0.5));

console.log('=== 2. 직광: 1m 조도 그대로 ===');
const P=A.photoOf(EQ('LIT-001'));
const bare=A.s2Emitters(EQ('LIT-001'),item('LIT-001'));
t('발광체 1개', bare.length===1);
t('축 광도 = 1m 조도 (기준 빔각)', near(bare[0].I,P.lux1m), bare[0].I);
t('디머 25% → 1/4', near(A.s2Emitters(EQ('LIT-001'),item('LIT-001',{lt:{dim:25}}))[0].I,P.lux1m/4));
const panel=A.s2Emitters(EQ('LIT-003'),item('LIT-003'));
t('패널 조명은 면광원(rect, 램버트)', panel[0].shape==='rect' && near(panel[0].I,A.photoOf(EQ('LIT-003')).lux1m));

console.log('=== 3. 소프트박스 ===');
const sb=item('LIT-001',{parts:[{slot:'mod',eqId:'MOD-002'}]});
t('조립 기준 → 소프트박스 1중', A.s2DifKey(EQ('LIT-001'),sb)==='sb1');
const e1=A.s2Emitters(EQ('LIT-001'),sb)[0], Phi=A.s2Flux(EQ('LIT-001'),sb);
t('확산면 광도 = 광속×τ/π', near(e1.I,Phi*A.S2_DIFFS.sb1.tau/Math.PI));
t('확산면 크기 = 소프트박스 폭', near(e1.r*2,0.9,0.02), e1.r*2);
t('소프트박스로 1.5 stop 이상 어두워짐', Math.log2(P.lux1m/e1.I)>1.5, Math.log2(P.lux1m/e1.I).toFixed(2));
const e2=A.s2Emitters(EQ('LIT-001'),Object.assign({},sb,{lt:{dif:'sb2'}}))[0];
t('2중 확산은 더 어두움', e2.I<e1.I);
const eg=A.s2Emitters(EQ('LIT-001'),Object.assign({},sb,{lt:{dif:'sbg'}}))[0];
t('그리드는 정면이 더 밝고 좁음', eg.I>e1.I && eg.half<e1.half);
const big=A.s2Emitters(EQ('LIT-001'),Object.assign({},sb,{lt:{sbSize:1.5}}))[0];
t('크기를 키워도 광도는 같고 면적만 커짐(휘도↓)', near(big.I,e1.I) && big.r>e1.r);

console.log('=== 4. 랜턴 ===');
const ln=A.s2Emitters(EQ('LIT-001'),item('LIT-001',{parts:[{slot:'mod',eqId:'MOD-003'}]}))[0];
t('랜턴 = 구 광원, 사방 균일', ln.shape==='sphere' && near(ln.I,Phi*A.S2_DIFFS.lantern.tau/(4*Math.PI)));

console.log('=== 5. 디퓨저 천 (프레임) ===');
const fr=d=>A.s2Emitters(EQ('LIT-001'),item('LIT-001',{lt:{dif:'full',fdist:d}}));
const f6=fr(0.6);
t('직진 + 확산 2개 발광체', f6.length===2 && f6[1].shape==='rect');
const flux=em=>em[1].I*Math.PI;           // 확산면 광속
t('천이 가까우면 빛을 다 받음 → 확산 광속 = Φ·τ·s', near(flux(fr(0.25)),Phi*0.5*0.92,0.02), flux(fr(0.25))/(Phi*0.46));
t('천을 멀리 두면 일부만 받음', flux(fr(2))<flux(fr(0.25)));
t('천에 닿는 면적은 빔 크기 이내', fr(0.25)[1].w<=0.75 && fr(0.25)[1].w<0.35, fr(0.25)[1].w);
const q=A.s2Emitters(EQ('LIT-001'),item('LIT-001',{lt:{dif:'q',fdist:0.3}}));
t('1/4 천은 직진 성분이 더 큼(핫스팟 남음)', q[0].I>f6[0].I);
t('직진 성분 그림자는 천 뒤에서 시작', f6[0].near>0.6);
t('전체 광속 보존(받은 만큼 τ 이하)', flux(f6)+f6[0].I*1e-9<=Phi);

console.log('=== 6. 플래시 ===');
const fl1=A.s2Flux(EQ('LIT-009'),item('LIT-009'));
A.setSimExpo('sh','1/100');
t('셔터 2배 → 등가 광속 2배', near(A.s2Flux(EQ('LIT-009'),item('LIT-009'))/fl1,2));
A.setSimExpo('sh','1/50');

console.log('\n결과: '+pass+' 통과 / '+fail+' 실패');
process.exit(fail?1:0);
