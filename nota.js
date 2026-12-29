// Lê a foto da nota no próprio aparelho (Tesseract.js). A foto não é enviada pra lugar nenhum.
window.Nota=(()=>{
const LIB='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let lib;
const load=()=>lib||=new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.onload=ok;s.onerror=()=>{lib=null;s.remove();no(new Error('lib'))};document.head.append(s)});

// Deixa a foto em preto e branco comparando cada ponto com a média ao redor: tira sombra e papel amarelado.
async function prep(file){
 const url=URL.createObjectURL(file),im=new Image();
 try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(new Error('foto'));im.src=url});
  const w0=im.naturalWidth,h0=im.naturalHeight,k=Math.min(Math.max(1,1500/w0),1800/w0,4200/h0,Math.sqrt(7e6/(w0*h0))),w=Math.round(w0*k),h=Math.round(h0*k);
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(im,0,0,w,h);
  const d=x.getImageData(0,0,w,h),p=d.data,g=new Uint8Array(w*h),I=new Float64Array((w+1)*(h+1));
  for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=.3*p[j]+.59*p[j+1]+.11*p[j+2];
  for(let y=0;y<h;y++){let r=0;for(let a=0;a<w;a++){r+=g[y*w+a];I[(y+1)*(w+1)+a+1]=I[y*(w+1)+a+1]+r}}
  const R=Math.max(12,Math.round(w/45));
  for(let y=0;y<h;y++){const y0=Math.max(0,y-R),y1=Math.min(h,y+R+1);for(let a=0;a<w;a++){const a0=Math.max(0,a-R),a1=Math.min(w,a+R+1),
   m=(I[y1*(w+1)+a1]-I[y0*(w+1)+a1]-I[y1*(w+1)+a0]+I[y0*(w+1)+a0])/((y1-y0)*(a1-a0)),v=Math.max(0,Math.min(255,(g[y*w+a]/(m||1)-.55)*640)),j=(y*w+a)*4;p[j]=p[j+1]=p[j+2]=v}}
  x.putImageData(d,0,0);return c}
 finally{URL.revokeObjectURL(url)}}

const PRICE=/(-\s?)?\$?\s?(\d{1,4})\s?[.,]\s?(\d{2})\s?([-~—–])?\s?([A-Z]{1,2})?(?:[^A-Za-z0-9]+[A-Za-z0-9]{1,2}){0,2}[^A-Za-z0-9]*$/;
const STOP=/^\W*(SUB\s?-?TOTAL|SUBT)/i,PAY=/\b(VISA|MASTER\s?CARD|AMEX|DEBIT|CREDIT|CASH|CHANGE|TEND(ER)?|AMOUNT|BALANCE|APPROVED|PURCHASE|ACCOUNT|SAVINGS|REFUND|EBT|CARD|SHOP CARD|TROCO|PAGO)\b/i;
const fix=l=>l.replace(/[|{}\[\]"“”‘’_*]/g,' ').replace(/(?<=[\d.,])[oO](?=[\d.,\s]|$)/g,'0').replace(/(?<=\d)[lI](?=[\d.,])/g,'1').replace(/\s+/g,' ').trim();

function parse(text){
 const items=[],code=[];let sub=0,tax=0,total=0,end=false,held='',m;
 for(const raw of String(text).split(/\n+/)){
  const l=fix(raw);if(!l)continue;
  const up=l.toUpperCase(),hit=l.match(PRICE),cents=hit?+hit[2]*100+ +hit[3]:0,neg=!!(hit&&(hit[1]||hit[4]));
  if(STOP.test(up)){end=true;if(cents)sub=cents;continue}
  if(/\bTOTAL\b|\bT0TAL\b/.test(up)){
   if(/NUMBER|ITEMS|SOLD|SAV/.test(up))continue;
   if(/TAX/.test(up)){if(cents)tax=cents;continue}
   end=true;if(cents&&!total)total=cents;continue}
  if(/\bTAX\b|IMPOSTO/.test(up)&&!/^\W*[A-Z]?\s?\d{4,}/.test(up)){if(cents&&!/^\W*[A-Z]\s/.test(up)&&!tax)tax=cents;if(cents||end)end=end||!!sub;continue}
  if(end)continue;
  if(!hit){held=/[A-Za-z]{3}/.test(l)&&/\d{4,}/.test(l)?l:'';continue}
  if(PAY.test(up)&&!/\d{5,}/.test(l))continue;
  let n=l.slice(0,hit.index).trim();
  if(/^\d+\s?@\s?$|^\d+\s?@/.test(n)||/@\s?$/.test(n))continue;
  if(!/[A-Za-z]{2}/.test(n)&&!/\d{4,}/.test(n)&&held)n=held+' '+n;held='';
  const ref=n.match(/\/\s?(\d{4,})/);
  if((neg||ref)&&ref){const k=code.lastIndexOf(ref[1]);items.push(['Desconto'+(k>=0?': '+items[k][0]:''),-cents]);code.push('');continue}
  m=n.match(/^(?:\W*[A-Za-z0-9]{1,3}\W+){0,3}\W*(\d{4,14})\s*(.*)$/);
  const c=m?m[1]:'';n=(m?m[2]:n).replace(/\b\d{9,}\b/g,'').replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9.%)]+$/g,'').trim();
  if(!cents||(!n&&!c))continue;
  items.push([(neg&&!n?'Desconto':n||'Item '+c).slice(0,28),neg?-cents:cents]);code.push(c)}
 return{items,sub,tax,total,code}}

// Nota comprida em mais de uma foto: tira o pedaço repetido entre uma foto e a próxima.
function join(a,b){
 if(!a)return b;let n=0;for(let k=Math.min(a.items.length,b.items.length);k>0&&!n;k--){let ok=true;for(let i=0;i<k&&ok;i++){const x=a.items.length-k+i;ok=a.items[x][1]===b.items[i][1]&&(a.code[x]===b.code[i]||a.items[x][0]===b.items[i][0])}if(ok)n=k}
 return{items:a.items.concat(b.items.slice(n)),code:a.code.concat(b.code.slice(n)),sub:b.sub||a.sub,tax:b.tax||a.tax,total:b.total||a.total}}

async function read(files,say){
 say('Abrindo o leitor…');await load();let k=0,out=null;
 const w=await Tesseract.createWorker('eng',1,{...(window.TESS||{}),logger:m=>{if(m.status==='recognizing text')say('Lendo foto '+(k+1)+' de '+files.length+': '+Math.round(m.progress*100)+'%');else if(/load/.test(m.status))say('Preparando o leitor (só demora na primeira vez)…')}});
 try{await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
  for(;k<files.length;k++){const c=await prep(files[k]);const r=await w.recognize(c);window.NOTA_TXT=r.data.text;out=join(out,parse(r.data.text));c.width=c.height=0}}
 finally{w.terminate()}
 return out}
return{read,parse}})();
