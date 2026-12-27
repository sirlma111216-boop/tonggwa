import type {ReactNode} from 'react'

const ink='#233b55', teal='#08766e', red='#b03c49', blue='#3059aa', pale='#def4f2', gold='#ffe09b'
const repeat=(n:number,draw:(i:number)=>ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{draw(i)}</g>)
const t=(x:number,y:number,label:ReactNode,color=ink,size=15)=><text x={x} y={y} fill={color} fontSize={size} fontWeight="600" textAnchor="middle" dominantBaseline="central">{label}</text>
const l=(x:number,y:number,a:number,b:number,color=ink,dash?:string)=><line x1={x} y1={y} x2={a} y2={b} stroke={color} strokeWidth="2" strokeDasharray={dash}/>
const c=(x:number,y:number,r:number,color:string,label?:string)=><><circle cx={x} cy={y} r={r} fill={color} stroke={ink}/>{label&&t(x,y,label)}</>
const box=(x:number,y:number,w:number,label:string,color=pale,h=32)=><><rect x={x-w/2} y={y-h/2} width={w} height={h} rx="6" fill={color} stroke={ink}/>{t(x,y,label)}</>
const path=(d:string,color=ink,fill='none')=><path d={d} stroke={color} strokeWidth="2" fill={fill}/>
const arrow=(x:number,y:number,a:number,color=teal)=><>{l(x,y,a,y,color)}{path(`M${a-7*Math.sign(a-x)} ${y-5} L${a} ${y} l${-7*Math.sign(a-x)} 5`,color)}</>
function spectra(index?:number):[string,ReactNode] {
  const predict=index===2
  const rows=predict?[[1,4],[2,5],[3,6]]:[[1,4],[2,5],[3,6],[1,3,4,6]]
  const pos=(n:number)=>60+n*50
  const alt=rows.map((row,i)=>['X','Y','Z','별빛'][i]+' '+row.join(', ')).join('. ')
  return [alt+(predict?'. 백색광 → 저온 X → 저온 Y → 관측':'. 별빛은 흡수선'),<>
    {repeat(6,i=>t(pos(i+1),14,index===3?(i===0?'400':i===5?'650': '·'):i+1))}
    {t(39,14,index===3?'nm':'위치',teal,13)}
    {rows.map((row,i)=><g key={i} transform={`translate(0 ${26+i*36})`}>
      {t(39,14,['X','Y','Z','별빛'][i])}
      <rect x="85" width="300" height="28" fill={i===3?'#c0e8f4':ink}/>
      {row.map(n=><rect key={n} x={pos(n)-2.5} width="5" height="28" fill={i===3?ink:gold}/>)}
    </g>)}
    {index===1&&l(235,22,235,170,red,'4 3')}
    {predict&&<>{box(54,157,84,'백색광',gold)}{arrow(96,157,124)}{box(165,157,82,'저온 X')}{arrow(206,157,234)}{box(275,157,82,'저온 Y')}{arrow(316,157,343)}{t(366,157,'관측')}</>}
    {t(200,190,index===5?'기체를 더 통과하기 전':index===1?'점선 왼쪽만 관찰':'짧은 파장 → 긴 파장',teal,14)}
  </>]
}

// The diagram above each change is the measured starting state. Never draw the inferred outcome.
const changes:Record<string,Record<number,string[]>>={
  light:{1:['처음 위치','150 m 더 멀리'],2:['왕복 4 μs','위성은 편도 · 시간 1.5배'],3:['왕복 시간 차','최소 2 ns']},
  units:{1:['무게 1.2 N','가장 넓은 면을 아래로'],3:['가장 넓은 면','가장 좁은 면']},
  scale:{1:['처음 수면','돌을 넣은 뒤 34.5 mL'],2:['기준량 30.0 mL','표시량 30.4 mL'],3:['처음 표시값','물을 더 넣은 뒤 34.0 mL']},
  signal:{0:['0초부터','2초 간격'],1:['전체 신호','0초부터 2초 간격'],2:['A 시작 0초','B 시작 1초'],3:['3 V 미만은 0','3 V 이상은 1'],5:['경계값 2 V, 4 V','1초 간격']},
  cosmos:{0:['처음 입자','중성자 모두 사용'],1:['처음 입자','헬륨 원자핵 1개 형성'],2:['원자핵 형성','중성 원자 형성'],3:['약 3000 K','현재']},
  star:{3:['수소량 비 1 : 20','소비 속력 비 1 : 2000']},
  earth:{3:['바다에 기체 용해','광합성 생물 번성']},
  period:{1:['비슷한 크기의 A와 D','각각 물과 반응'],2:['반응 후 두 용액','BTB 첨가'],3:['B와 E','각각 전자 1개 얻음'],5:['같은 원자 수','충분한 물']},
  ions:{1:['중성 원자 X','안정한 이온'],2:['용융 상태','전압 공급'],3:['X 이온 수 일정','Y 이온을 O²⁻로 교체']},
  bonds:{2:['(가) 한 분자','(나) 한 분자'],3:['설탕 수용액','(라) 수용액']},
  crust:{1:['지각 2 kg','A와 B 비교'],2:['지각 1 kg','C 전량을 산화'],3:['지구 전체 철 35%','지각의 철과 비교']},
  rock:{1:['그림 속 4개만','양 끝 산소 포함'],2:['단사슬 두 줄','복사슬 형성'],3:['처음 단사슬','공유 산소 3개로 변경']},
  protein:{2:['두 사슬 연결','결합 두 곳 절단'],3:['왼쪽부터 읽기','B 바로 뒤만 절단']},
  dna:{1:['처음 두 가닥','두 가닥 분리'],2:['그림은 일부','전체 150쌍 · G 28%'],3:['왼쪽 가닥 40개','A 12개 · T 8개'],5:['처음 구조','두 쌍 더해 수소 결합 15개']},
  switch:{1:['변경 후 왼쪽 R 또는 Q','오른쪽 P 또는 S'],2:['왼쪽 Q 선택','오른쪽 S 선택']},
  dope:{1:['Y의 인 100개','이웃 규소와 결합'],2:['첨가 원자 수 2배','온도와 이동도 일정'],3:['X의 양공','오른쪽으로 한 칸'],5:['X에서 12 mA','Y에서 3 mA']},
  diode:{1:['처음 회로','각 조작은 독립'],2:['(가)의 직류 전원','주기 0.02 s 교류'],5:['처음 회로','같은 방향 LED로 교체']},
}

const diagrams:Record<string,[string,ReactNode]>={
light:['광원에서 반사판까지 간 빛이 돌아오는 데 4 μs',<>
{box(65,107,82,'광원')}{box(351,107,70,'반사판',gold,94)}{arrow(106,92,316)}{arrow(316,122,106,blue)}{t(207,54,'왕복 4 μs')}{t(207,160,'거리 d')}</>],
units:['질량 120 g, 가로 5 cm, 세로 4 cm, 높이 3 cm인 직육면체',<>
{path('M96 87h140v84H96Z',ink,pale)}{path('M96 87l67 -46h140l-67 46Z',ink,'#b5dfec')}{path('M236 87l67 -46v84l-67 46Z',ink,'#90c5db')}
{t(166,128,'120 g')}{t(166,187,'5 cm')}{t(339,85,'3 cm')}{t(303,158,'4 cm')}</>],
scale:['1 mL 간격 눈금에서 수면의 최저점은 32와 33 사이의 중간 지점',<>
{path('M125 19V188H275V19')}{path('M126 89Q200 119 274 89V187H126Z',blue,'#cce9ff')}
{repeat(7,i=><>{l(125,44+i*24,152,44+i*24)}{t(96,44+i*24,35-i)}</>)}
{l(153,104,310,104,teal,'4 3')}{t(334,104,'눈높이',teal)}{t(201,44,'mL')}</>],
signal:['시간 0, 1, 2, 3, 4초에 전압 1, 5, 3, 2, 1 V',<>
{repeat(6,i=><>{l(54,168-i*26,348,168-i*26,'#d3dfe6')}{t(35,168-i*26,i)}</>)}
{path('M54 23V168H350')}{path('M54 142L124 38L194 90L264 116L334 142',teal)}
{repeat(5,i=><>{c(54+70*i,[142,38,90,116,142][i],4,gold)}{t(54+70*i,185,i)}</>)}{t(38,15,'V')}{t(370,168,'초')}</>],
lines:spectra(),
cosmos:['양성자 14개와 중성자 2개',<>
{repeat(16,i=>c(60+i%8*40,64+Math.floor(i/8)*46,15,i<14?'#ffc8b6':'#bad9fb',i<14?'+':'0'))}
{t(200,162,'+  양성자         0  중성자')}</>],
star:['주계열 이후 태양급은 적색 거성을 거쳐 A, 무거운 별은 초거성을 거쳐 B 후 중성자별 또는 블랙홀',<>
{box(56,102,85,'주계열성',gold)}{path('M99 102H112V49H133M112 102V151H133')}
{t(179,18,'태양 정도')}{box(179,49,92,'적색 거성')}{arrow(225,49,264)}{box(289,49,50,'A',gold)}
{t(179,119,'태양의 20배')}{box(179,151,92,'초거성')}{arrow(225,151,239)}{box(257,151,36,'B',gold)}{arrow(275,151,294)}{t(343,139,'중성자별')}{t(343,164,'또는 블랙홀')}</>],
earth:['원시 지구 단면의 중심 A와 두꺼운 바깥층 B, 지표 위 수증기',<>
{c(154,102,87,'#8bcadc')}{c(154,102,77,'#ffcb89')}{c(154,102,39,'#f19a77','A')}{t(211,102,'B')}{l(213,40,268,40)}{t(312,40,'수증기')}{t(314,130,'밀도 분리 후')}</>],
period:['1, 17, 18족 순서로 2주기 A B C, 3주기 D E F',<>
{['1족','17족','18족'].map((s,i)=><g key={s}>{t(116+i*105,36,s)}{repeat(2,j=>box(116+i*105,84+j*57,72,'ABCDEF'[j*3+i],i===2?gold:pale,43))}</g>)}
{t(43,84,'2주기')}{t(43,141,'3주기')}{t(168,107,'…')}</>],
ions:['중성 원자의 전자 배치 X는 2, 8, 2이고 Y는 2, 7',<>
{[[2,8,2],[2,7]].map((shells,i)=><g key={i} transform={`translate(${105+190*i} 87)`}>
{c(0,0,14,gold,i?'Y':'X')}{shells.map((n,k)=><g key={k}><circle r={28+k*20} fill="none" stroke="#8297aa"/>
{repeat(n,j=>c((28+k*20)*Math.cos(j*2*Math.PI/n),(28+k*20)*Math.sin(j*2*Math.PI/n),4,teal))}</g>)}{t(0,94,shells.join(' · '))}</g>)}</>],
bonds:['가 H–O–H, 나 O=O, 다 N≡N, 라 Na⁺와 [O–H]⁻',<>
{['H—O—H','O＝O','N≡N','Na⁺  [O—H]⁻'].map((s,i)=><g key={s}>{t(104+i%2*192,23+Math.floor(i/2)*96,'가나다라'[i],teal)}{box(104+i%2*192,61+Math.floor(i/2)*96,170,s,i===3?gold:pale,48)}</g>)}</>],
crust:['지각 질량비 A 46.6%, B 27.7%, C 8.1%, 철 5%, 기타 12.6%',<>
{t(204,15,'지각의 질량비 (%)')}{[46.6,27.7,8.1,5,12.6].map((n,i)=><g key={n}>
{t(45,49+32*i,['A','B','C','철','기타'][i])}<rect x="78" y={39+i*32} width={n*5.4} height="20" rx="3" fill={i<2?teal:blue}/>{t(106+n*5.4,49+32*i,n)}</g>)}</>],
rock:['사면체가 좌우 꼭짓점 산소를 공유해 연결된다. 각 중심 규소에는 산소 네 개가 결합한다.',<>
{repeat(4,i=><g transform={`translate(${68+i*88} 95)`}>
{path('M-44 0L0 -56L44 0L0 39Z',blue,'#dce9fa')}{l(-44,0,44,0)}{l(0,-56,0,39)}
{c(0,-56,10,gold)}{c(0,39,10,gold)}{c(-44,0,10,gold)}{c(44,0,10,gold)}{c(0,0,14,pale,'Si')}</g>)}
{c(105,174,10,gold)}{t(218,174,'산소  ·  단사슬의 일부')}</>],
protein:['사슬 가는 A B C A B, 나는 A C B A B',<>
{['ABCAB','ACBAB'].map((s,i)=><g key={s}>{t(38,57+i*66,i?'나':'가')}{l(93,57+i*66,333,57+i*66)}
{repeat(5,j=>c(93+j*60,57+i*66,20,s[j]==='A'?gold:s[j]==='B'?pale:'#f6cddb',s[j]))}</g>)}
{t(202,177,'A, B, C는 서로 다른 아미노산')}</>],
dna:['왼쪽 A G C T, 오른쪽 빈칸 빈칸 G A. 두 가닥 사이 점선은 수소 결합',<>
{repeat(2,i=><g transform={i?'translate(400 202) rotate(180)':undefined}>
{path('M66 10L96 32L66 56L96 78L66 102L96 124L66 148L96 170L66 192')}
{repeat(4,j=><g transform={`translate(96 ${32+j*46})`}>{c(-30,-22,8,gold)}{path('M-14 -8L0 -16L14 -8L10 12H-10Z',ink,'#f4bcb4')}{l(14,0,33,0)}</g>)}</g>)}
{repeat(4,i=><g transform={`translate(0 ${32+i*46})`}>
{repeat(i===0||i===3?2:3,j=>l(176,(j-(i===0||i===3?0.5:1))*7,224,(j-(i===0||i===3?0.5:1))*7,ink,'3 3'))}
{repeat(2,j=>{const b=(j?'??GA':'AGCT')[i];return box(152+j*96,0,46,b,({A:gold,G:pale,C:'#ffc7c2',T:'#dbceff'} as Record<string,string>)[b]??'white')})}</g>)}</>],
switch:['왼쪽 양극, 오른쪽 음극. 직렬로 P 또는 Q와 R 또는 S를 선택. PR과 PS는 꺼짐, QR과 QS는 켜짐',<>
{path('M190 93H30V35H370V93H206')}{box(109,35,100,'P 또는 Q')}{box(286,35,100,'R 또는 S')}
{c(314,93,17,gold,'×')}{l(190,74,190,112)}{l(206,83,206,103)}{t(171,83,'+')}{t(226,83,'−')}
{repeat(4,i=><>{box(56+i*96,142,83,['P + R','P + S','Q + R','Q + S'][i])}{t(56+i*96,177,i<2?'꺼짐':'켜짐',i<2?ink:teal)}</>)}</>],
dope:['X에는 붕소, Y에는 인이 있고 각각 네 규소와 이웃함',<>
{repeat(2,i=><g transform={`translate(${100+i*200} 90)`}>
{c(0,0,17,gold,i?'P':'B')}{repeat(4,j=><g transform={`rotate(${90*j})`}>
{c(60,0,17,pale)}<g transform={`translate(60 0) rotate(${-90*j})`}>{t(0,0,'Si')}</g>
{c(35,0,4,ink)}{c(25,0,4,!i&&!j?'white':ink)}</g>)}
{i===1&&c(27,-25,4,red)}{t(0,95,i?'Y · 인':'X · 붕소')}</g>)}</>],
diode:['두 회로에서 p는 왼쪽 n은 오른쪽. 가는 왼쪽이 양극, 나는 오른쪽이 양극',<>
{repeat(2,i=><g transform={`translate(${102+i*196} 0)`}>
{t(0,20,i?'나':'가')}{path('M-8 154H-74V67H74V154H8')}{box(-24,67,48,'p','#ffd2d4')}{box(24,67,48,'n','#bddbff')}
{c(74,112,15,'white','×')}{repeat(2,j=>{const h=i===j?20:10;return <>{l(j?8:-8,154-h,j?8:-8,154+h)}{t(j?25:-25,134,i===j?'+':'−')}</>})}</g>)}</>],
}

export function PracticeDiagram({id,index}:{id:string;index?:number}) {
  const [alt,body]=id==='lines'?spectra(index):diagrams[id]
  const change=index===undefined?undefined:changes[id]?.[index]
  const conditions=change?.join(' · ')
  const hideCarriers=id==='dope'&&index!==undefined
  const level=id==='scale'?(index===1?56:index===3?68:null):null
  return <svg viewBox={change?'0 0 400 246':'0 0 400 204'} role="img" aria-label={[alt,conditions].filter(Boolean).join('. ')} style={{display:'block',width:'100%',maxWidth:490,margin:'12px auto',background:'#f6f9fc',borderRadius:14}}>
    {hideCarriers?repeat(2,i=><g transform={'translate('+(100+i*200)+' 90)'}>
      {repeat(4,j=><g transform={'rotate('+90*j+')'}>{l(0,0,60,0)}{c(60,0,17,pale)}<g transform={'translate(60 0) rotate('+(-90*j)+')'}>{t(0,0,'Si')}</g></g>)}
      {c(0,0,17,gold,i?'P':'B')}{t(0,95,i?'Y · 인':'X · 붕소')}
    </g>):body}
    {level&&<g transform={'translate(0 '+level+')'}>{path('M126 -15Q200 15 274 -15',red)}{l(200,0,310,0,red,'4 3')}{t(334,0,'나중',red)}</g>}
    {change&&<>{box(97,222,186,change[0])}{box(303,222,186,change[1],gold)}</>}
  </svg>
}
