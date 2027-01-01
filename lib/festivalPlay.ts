// @ts-nocheck: compact drawing maths, checked by looking at every frame.
// The touch animations. play(key, cells, t) gives the pixels of a piece at moment t (0 to 1) after a touch. t=0 and t=1 are the resting piece.
const PI=Math.PI,R=Math.round,sin=Math.sin;
const swing=(t,n)=>sin(2*PI*n*t)*(1-t), up=t=>sin(PI*t);
const rn=i=>{const v=sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v)};
const mv=(c,dx,dy)=>c.map(([x,y,k])=>[x+R(dx),y+R(dy),k]);
const lean=(c,a)=>c.map(([x,y,k])=>[x+R(a*(1-y/30)),y,k]), hang=(c,a,top)=>c.map(([x,y,k])=>[x+R(a*Math.max(0,y-top)/(30-top)),y,k]);
const zoom=(c,cx,cy,f,g=f)=>{const m={},o=[];c.forEach(([x,y,k])=>m[x+','+y]=k);for(let y=-16;y<34;y++)for(let x=-16;x<30;x++){const k=m[R(cx+(x-cx)/f)+','+R(cy+(y-cy)/g)];if(k)o.push([x,y,k])}return o};
const PLUS=[[0,0],[1,0],[-1,0],[0,1],[0,-1]],HEART=[[-1,-1],[1,-1],[-1,0],[0,0],[1,0],[0,1]],BAT=[[-2,-1],[2,-1],[-2,0],[-1,0],[1,0],[2,0],[-1,1],[0,1],[1,1],[0,2]],DOT=[[0,0]],SQ=[[0,0],[1,0],[0,1],[1,1]];
// n bits thrown from (x,y). g>0 falls back down, g<0 keeps rising
const burst=(t,n,cols,{x=6,y=6,w=14,h=12,g=14,shape=DOT,from=.05}={})=>{const u=(t-from)/(.95-from);if(u<=0||u>=1)return[];const o=[];for(let i=0;i<n;i++){if(u>.6+.4*rn(i+50)||u<.1*rn(i+30))continue;const a=(i+.5)/n*2-1,X=x+a*w*(1-(1-u)**2),Y=y+5*(rn(i+70)-.5)-h*(.35+.85*rn(i))*u*(g<0?1.3:1.9)+(g>0?g*(1.2+rn(i+9))*u*u:0);const s=i%2?DOT:shape;s.forEach(([p,q])=>o.push([R(X)+p,R(Y)+q,cols[i%cols.length]]))}return o};
const top=(c,y)=>c.filter(p=>p[1]<=y), low=(c,y)=>c.filter(p=>p[1]>y), swap=(c,m)=>c.map(([x,y,k])=>[x,y,m[k]||k]);
const line=(x0,y0,x1,y1,k)=>{const n=Math.max(Math.abs(y1-y0),Math.abs(x1-x0),1);return Array.from({length:n+1},(_,i)=>[R(x0+(x1-x0)*i/n),R(y0+(y1-y0)*i/n),k])};
const petals=(c,d,right=8)=>c.map(([x,y,k])=>'gGb'.includes(k)||y>11?[x,y,k]:y<4?[x,y-d,k]:y>7?[x,y+d,k]:x<4?[x-d,y,k]:x>right?[x+d,y,k]:[x,y,k]);
export const FLOWER=(()=>{const o=[],b=(x,y,w,h,k)=>{for(let i=0;i<w;i++)for(let j=0;j<h;j++)o.push([x+i,y+j,k])};b(5,12,2,18,'G');b(3,22,2,2,'g');b(1,20,2,2,'g');b(7,18,2,2,'g');b(9,16,2,2,'g');b(4,4,4,4,'b');b(4,0,4,4,'Y');b(4,8,4,4,'Y');b(0,4,4,4,'Y');b(8,4,4,4,'Y');b(2,2,2,2,'Y');b(8,2,2,2,'Y');b(2,8,2,2,'Y');b(8,8,2,2,'Y');return o})();
const PLAY={
flower:(c,t)=>[...burst(t,9,['Y','O']),...lean(petals(c,R(2*up(t)),7),2*swing(t,2))],
dashain:(c,t)=>{const s=up(t),dx=R(6*sin(2*PI*t)),dy=-R(12*s);return[...line(6+dx,13+dy,6,24,'i'),...c.filter(([x,y])=>y>23),...mv(top(c,12),dx,dy),...[.35,.7].flatMap(f=>{const x=R(6+dx*(1-f)),y=R(13+dy+(11-dy)*f);return[[x-1,y,'R'],[x+1,y,'R']]}),...burst(t,8,['R','L'],{y:22,h:8})]},
tihar:(c,t)=>{const s=up(t),o=[...low(c,8)];const f=top(c,8);o.push(...zoom(f,6,8,1+.35*s,1+.75*s));[-3,15,-11,23,-19,31,-27,39].forEach((x,i)=>{if(t>.08+i*.05&&t<.93){o.push([x-1,34,'B'],[x,34,'T'],[x+1,34,'B'],[x,35,'B'],[x,33,'S'],[x,32,(R(t*24)+i)%2?'Y':'O']);if((R(t*24)+i)%3)o.push([x,31,'O'])}});return[...burst(t,8,['O','Y'],{y:4,g:-1}),...o]},
christmas:(c,t)=>[...lean(R(t*14)%2&&t<.95?swap(c,{R:'Y',Y:'R'}):c,2.4*swing(t,4)),...burst(t,14,['W'],{y:8,w:15,h:5,g:20,shape:PLUS})],
newyear:(c,t)=>{if(t<.04||t>.97)return c;if(t<.3){const y=R(28-22*t/.3);return[[6,y,'S'],[6,y+1,'Y'],[6,y+2,'O'],[6,y+4,'O'],[6,y+7,'D']]}const u=(t-.3)/.67,f=.3+2*Math.sqrt(u);const k=u>.75?1:f;return u>.75?c.filter((_,i)=>rn(i)<(u-.6)*3):[...top(c,14).filter(([x,y])=>Math.hypot(x-6,y-7)>0).flatMap(([x,y,q],i)=>rn(i)>u*.8?[[R(6+(x-6)*k),R(7+(y-7)*k),q]]:[]),...burst(t,12,['P','C','Y'],{y:7,w:15,h:8,from:.3})]},
holi:(c,t)=>[...burst(t,22,['P','C','Y','V'],{y:9,w:19,h:14,shape:SQ}),...lean(petals(c,R(3*up(t))),1.5*swing(t,2))],
nepalinewyear:(c,t)=>[...burst(t,16,['O','Y'],{y:26,w:16,h:13,shape:SQ}),...low(c,25),...lean(top(c,25),6*swing(t,2))],
buddha:(c,t)=>{const s=up(t);return[...(s>.35?Array.from({length:12},(_,i)=>[R(6+13*s*Math.cos(i*PI/6)),R(6+11*s*sin(i*PI/6)),i%2?'S':'Y']):[]),...low(c,12),...zoom(top(c,12),6,12,1+.45*s,1+.12*s),...burst(t,7,['p','P'],{y:6,h:11,g:-1})]},
halloween:(c,t)=>{const on=t>.06&&t<.94,h=-Math.abs(4*sin(3*PI*t)*(1-t*.5));return[...c.filter(([x,y])=>y>12),...(on?[0,1,2].flatMap(i=>{const u=t*1.1-.08*i;return u>0&&u<1?BAT.map(([p,q])=>[R([-1,13,6][i]+[-13,12,3][i]*u)+p,R(7-[14,16,22][i]*u)+(p&&R(t*20)%2&&Math.abs(p)==2?-1:0)+q,'K']):[]}):[]),...mv(top(c,12).map(([x,y,k])=>[x,y,on&&k=='K'&&y>5?'Y':k]),0,h)]},
valentines:(c,t)=>{const b=Math.max(0,sin(4*PI*t))*(t<.55?1:0);return[...burst(t,8,['R','P','p'],{y:6,w:15,h:13,g:-1,shape:HEART}),...low(c,11),...zoom(top(c,11),6,6,1+.32*b)]},
eid:(c,t)=>{const on=t>.05&&t<.93;return[...top(c,9),...hang(on?swap(low(c,9),{S:'Y'}):low(c,9),7*swing(t,2),10),...(on?[[-9,2],[17,-4],[-5,14],[20,12],[-12,22],[17,23]].flatMap(([x,y],i)=>(R(t*12)+i)%3?((R(t*12)+i)%3==1?PLUS:DOT).map(([p,q])=>[x+p,y+q,i%2?'S':'Y']):[]):[])]},
lunar:(c,t)=>[...burst(t,14,['D','Y','P'],{y:2,w:16,h:3,g:18,shape:PLUS}),...hang(c,7*swing(t,2),2)],
easter:(c,t)=>{const s=Math.min(1,up(t)*1.5),d=R(8*s);const chick=['..YYY..','.YYYYY.','.YKYKY.','.YYOYY.','YYYYYYY','YYYYYYY','.YYYYY.'];return[...(d>1?chick.flatMap((r,y)=>[...r].map((k,x)=>[x+3,y+9-d+1,k])).filter(p=>p[2]!='.'&&p[1]<9):[]),...low(c,7),...mv(top(c,7),d>5?1:0,-d),...burst(t,8,['p','C','S'],{y:4,h:8})]},
thanksgiving:(c,t)=>{const leaf=top(c,12),st=low(c,12);if(t<.62){const u=t/.62;return[...st,...mv(leaf,9*sin(2.4*PI*u)*(u<.05?0:1)+7*u,u*u*17-4*sin(PI*u)),...burst(t,7,['O','D','R'],{w:15,h:5,g:20,shape:PLUS})]}const u=(t-.62)/.38;return[...st,...zoom(leaf,6,12,Math.min(1,.15+.9*u))]},
women:(c,t)=>{const k=R(t*16);return[...burst(t,16,['Y','Y','V'],{y:7,w:16,h:12,g:9,shape:SQ}),...lean(c.map(([x,y,q])=>[x,y,q=='Y'&&t>.04&&t<.94&&(x+y+k)%6==0?'S':q]),2.5*swing(t,2))]},
earth:(c,t)=>{const g=top(c,12),m=[];g.forEach(([x,y,k])=>(m[y]??=[]).push([x,k]));const u=t<1?R(26*(t*t*(3-2*t))):0;return[...low(c,12),...m.flatMap((r,y)=>r.map(([x],i)=>[x,y,r[(i+u)%r.length][1]])).map((p,i,a)=>u%26?p:g[i]),...burst(t,8,['L','G'],{y:8,w:15,h:9,shape:SQ})]},
teej:(c,t)=>{const w=t*26-3,on=t>.04&&t<.96;return hang(c,7*swing(t,2),0).map(([x,y,k],i)=>on&&Math.abs(c[i][1]-w)<2&&'RGY'.includes(k)?[x,y,'S']:[x,y,k]).concat(burst(t,9,['R','G','D'],{y:24,h:8,g:8}))},
chhath:(c,t)=>{const s=up(t),o=[...low(c,12)];for(let i=0;i<R(9*s);i++){const w=R(t*10)%2;if((i+w)%3){o.push([-2-i,28+(i+w)%2,'C'],[14+i,28+(i+w)%2,'C'])}}const d=-R(8*s);const sun=top(c,12);return[...o,...sun.filter(p=>Math.hypot(p[0]-6,p[1]-7)<5.2).map(p=>[p[0],p[1]+d,p[2]]),...sun.filter(p=>Math.hypot(p[0]-6,p[1]-7)>=5.2).map(([x,y,k])=>[R(6+(x-6)*(1+.5*s)),R(7+(y-7)*(1+.5*s))+d,k])]},
lhosar:(c,t)=>{const s=up(t);return[...c.filter(p=>p[0]<5||p[1]<3||p[1]>23),...c.filter(p=>p[0]>4&&p[1]>2&&p[1]<24).flatMap(([x,y,k])=>{const X=5+(x-5)*(1+.5*s),d=R(1.8*s*sin((x-5)*.9-t*30));return s>.1?[[R(X),y+d,k],[Math.floor(X),y+d,k]]:[[x,y,k]]}),...burst(t,16,['W','w'],{x:3,y:20,w:15,h:15,shape:SQ})]},
maghe:(c,t)=>{const h=t<.6?-11*sin(PI*t/.6):-3*sin(PI*(t-.6)/.4);return[...low(c,6),...mv(top(c,6),0,h),...burst(t,14,['S','T'],{y:8,w:13,h:9})]},
birthday:(c,t)=>{const lit=t<.14?1:t>.78?Math.min(1,(t-.78)/.16):0,o=low(c,6),f=top(c,6);
if(lit)o.push(...(lit<1?zoom(f,6,7,lit):t>.03?mv(f,t<.09?1:2,0).filter(p=>p[1]>1):f));
else for(let i=0;i<5;i++){const u=(t-.14)*1.7-i*.12;if(u>0&&u<1)o.push([R(6+2*sin(u*7+i)),R(6-15*u),u>.6?'w':'W'],...(u>.3?[[R(7+2*sin(u*7+i)),R(6-15*u),'w']]:[]))}
return[...o,...burst(t,26,['P','Y','C','V','L','O'],{y:9,w:21,h:15,g:22,shape:SQ,from:.14})]},
kukurtihar:(c,t)=>{const wag=t>.03&&t<.97?3*sin(2*PI*7*t):0,j=t>.24&&t<.56?-R(9*sin(PI*(t-.24)/.32)):0,nod=t>.56&&t<.8?R(Math.abs(sin(PI*5*(t-.56)/.24))):0,tail=([x,y])=>x>9&&y>12&&y<19,D=['..DDD..','.DBBBD.','DB...BD','DB...BD','DB...BD','.DBBBD.','..bbb..'],ring=(X,Y)=>D.flatMap((r,y)=>[...r].map((k,x)=>[X+x-3,Y+y-3,k])).filter(p=>p[2]!='.');
const o=[...burst(t,18,['O','Y','O','R'],{y:12,w:18,h:12,g:20,shape:PLUS,from:.4}),...c.filter(tail).map(([x,y,k])=>[x+R(wag*(19-y)/6),y+j,k]),...c.filter(p=>!tail(p)).map(([x,y,k])=>[x,y+j+(y<13?nod:0),k])];
if(t>.06&&t<.4){const u=(t-.06)/.34;o.push(...ring(R(30-25*u),R(-4-30*u*(1-u)+6*u)))}else if(t>=.4&&t<.62)o.push(...ring(5,14+j+nod));
for(const[i,x]of[[0,-4],[1,15],[2,5]]){const u=(t-.56-i*.07)/.32;if(u>0&&u<1)HEART.forEach(([p,q])=>o.push([x+p+R(2*sin(u*6+i)),R(2-15*u)+q,'P']))}return o},
indra:(c,t)=>{const o=up(t)>.3&&R(t*9)%2?2:0,h=c.filter(p=>p[1]<20);const d=5*swing(t,3);return[...burst(t,12,['O','R','Y'],{y:16,w:16,h:12,shape:PLUS}),...lean(c.filter(p=>p[1]>=20),d),...mv(h.filter(p=>p[1]<15),d,-o),...(o?h.filter(p=>p[1]==14).flatMap(([x,y])=>x>1&&x<11?[[x+R(d),13,'K'],[x+R(d),14,'K']]:[]):[]),...mv(h.filter(p=>p[1]>=15),d,0)]},
};
export type Pixel = [x: number, y: number, colour: string];
export const play = (key: string, cells: Pixel[], t: number): Pixel[] => (t <= 0 || t >= 1 ? cells : PLAY[key](cells, t));
