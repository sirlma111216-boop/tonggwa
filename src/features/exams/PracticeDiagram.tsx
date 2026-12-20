import type {ReactNode} from 'react'

const ink='#233b55', teal='#08766e', red='#b03c49', blue='#3059aa', pale='#def4f2', gold='#ffe09b'
const repeat=(n:number,draw:(i:number)=>ReactNode)=>Array.from({length:n},(_,i)=><g key={i}>{draw(i)}</g>)
const t=(x:number,y:number,label:ReactNode,color=ink,size=15)=><text x={x} y={y} fill={color} fontSize={size} fontWeight="600" textAnchor="middle" dominantBaseline="central">{label}</text>
const l=(x:number,y:number,a:number,b:number,color=ink,dash?:string)=><line x1={x} y1={y} x2={a} y2={b} stroke={color} strokeWidth="2" strokeDasharray={dash}/>
const c=(x:number,y:number,r:number,color:string,label?:string)=><><circle cx={x} cy={y} r={r} fill={color} stroke={ink}/>{label&&t(x,y,label)}</>
const box=(x:number,y:number,w:number,label:string,color=pale,h=32)=><><rect x={x-w/2} y={y-h/2} width={w} height={h} rx="6" fill={color} stroke={ink}/>{t(x,y,label)}</>
const path=(d:string,color=ink,fill='none')=><path d={d} stroke={color} strokeWidth="2" fill={fill}/>
const arrow=(x:number,y:number,a:number,color=teal)=><>{l(x,y,a,y,color)}{path(`M${a-7*Math.sign(a-x)} ${y-5} L${a} ${y} l${-7*Math.sign(a-x)} 5`,color)}</>
const diagrams:Record<string,[string,ReactNode]>={
light:['광원에서 반사판까지 간 빛이 돌아오는 데 4 μs',<>
{box(65,107,82,'광원')}{box(351,107,70,'반사판',gold,94)}{arrow(106,92,316)}{arrow(316,122,106,blue)}{t(207,54,'왕복 4 μs')}{t(207,160,'거리 d')}</>],
units:['질량 120 g, 가로 5 cm, 세로 4 cm, 높이 3 cm인 직육면체',<>
{path('M96 87h140v84H96Z',ink,pale)}{path('M96 87l67 -46h140l-67 46Z',ink,'#b5dfec')}{path('M236 87l67 -46v84l-67 46Z',ink,'#90c5db')}
{t(166,128,'120 g')}{t(166,187,'5 cm')}{t(339,85,'3 cm')}{t(303,158,'4 cm')}</>],
scale:['물의 오목한 표면 최저점이 32와 33 mL의 중간',<>
{path('M125 19V188H275V19')}{path('M126 89Q200 119 274 89V187H126Z',blue,'#cce9ff')}
{repeat(7,i=><>{l(125,44+i*24,152,44+i*24)}{t(96,44+i*24,35-i)}</>)}
{l(153,104,310,104,teal,'4 3')}{t(334,104,'눈높이',teal)}{t(201,44,'mL')}</>],
signal:['시간 0, 1, 2, 3, 4초에 전압 1, 5, 3, 2, 1 V',<>
{repeat(6,i=><>{l(54,168-i*26,348,168-i*26,'#d3dfe6')}{t(35,168-i*26,i)}</>)}
{path('M54 23V168H350')}{path('M54 142L124 38L194 90L264 116L334 142',teal)}
{repeat(5,i=><>{c(54+70*i,[142,38,90,116,142][i],4,gold)}{t(54+70*i,185,i)}</>)}{t(38,15,'V')}{t(370,168,'초')}</>],
lines:['X의 선은 1,4번, Y는 2,5번, Z는 3,6번 위치. 별의 어두운 선은 1,3,4,6번 위치',<>
{[[1,4],[2,5],[3,6],[1,3,4,6]].map((row,i)=><g key={i} transform={`translate(0 ${i*42})`}>
{t(38,26,['X','Y','Z','별빛'][i])}<rect x="75" y="11" width="310" height="30" fill={i===3?'#c0e8f4':ink}/>
{row.map(n=><rect key={n} x={61+n*47} y="11" width="5" height="30" fill={i===3?ink:gold}/>)}</g>)}
{t(206,189,'짧은 파장  →  긴 파장')}</>],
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
dope:['X 중심은 B로 전자 한 자리 비어 있음. Y 중심은 P로 전자 하나가 남음',<>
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

export function PracticeDiagram({id}:{id:string}) {
  const [alt,body]=diagrams[id]
  return <svg viewBox="0 0 400 204" role="img" aria-label={alt} style={{display:'block',width:'100%',maxWidth:490,margin:'12px auto',background:'#f6f9fc',borderRadius:14}}>
    {body}
  </svg>
}
