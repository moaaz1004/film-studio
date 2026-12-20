(function(){
  'use strict';
  const W=1920,H=1080,C=document.getElementById('film'),ctx=C.getContext('2d'),K=window.BasmaKit,F=window.FILM;
  const palette={paper:'#e6d8b9',light:'#f8f1df',ink:'#272823',accent:'#a13e34',muted:'#655e50',dark:'#292e2c'};
  const refs={A1:'العفو الدولية / مارس ١٩٩٨',A2:'العفو الدولية / مايو ١٩٩٨',A3:'العفو الدولية / يوليو ١٩٩٨',A4:'العفو الدولية / نوفمبر ١٩٩٨',P1:'تغطيات صحفية / يلزم التحقق',P2:'البيان / سبتمبر ١٩٩٩',M:'توضيح تحريري'};
  const labels={title:'ملف القضية',profile:'خلفية القضية',document:'قراءة المصدر',location:'رسم توضيحي للمكان',timeline:'التسلسل القضائي',comparison:'تمييز الروايات',question:'أسئلة الملف',stat:'نتيجة قضائية',credits:'المصادر'};
  const numeral=n=>String(n).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[+d]);
  function text(s,x,y,size=54,opts={}){
    K.arText(ctx,String(s),x,y,{font:opts.font||'Tajawal',size,weight:opts.weight||700,align:opts.align||'right',fit:opts.fit||1400,color:opts.color||palette.ink,alpha:opts.alpha??1});
  }
  function lines(s,width,size,weight=400,font='Tajawal'){
    ctx.save();ctx.font=weight+' '+size+'px '+font;
    let rows=[],line='';for(const w of s.split(/\s+/)){let next=line?line+' '+w:w;if(line&&ctx.measureText(next).width>width){rows.push(line);line=w}else line=next}if(line)rows.push(line);ctx.restore();return rows;
  }
  function para(s,x,y,width,size=44,color=palette.ink,align='right'){
    const rows=lines(s,width,size,400);rows.forEach((r,i)=>text(r,x,y+i*size*1.40,size,{fit:width,align,color,weight:400}));return rows.length*size*1.40;
  }
  function rect(x,y,w,h,fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
  function rule(x,y,w,color=palette.accent,h=4){rect(x,y,w,h,color)}
  function dot(x,y,r=9){ctx.fillStyle=palette.accent;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
  function card(x,y,w,h){return K.card(ctx,x,y,w,h,{fill:palette.light,stroke:'#b3a58b',radius:8})}
  function source(s){return [...new Set(s.source.map(x=>refs[x]||x))].join(' / ')}
  function renderAt(sec){
    sec=Math.max(0,Math.min(F.format.duration-.0001,Number(sec)||0));
    const eps=1e-5;
    const ch=[...F.chapters].reverse().find(c=>sec+eps>=c.start)||F.chapters[0];
    const local=sec-ch.start,s=[...ch.scenes].reverse().find(x=>local+eps>=x.start)||ch.scenes[0],elapsed=Math.max(0,local-s.start),d=s.end-s.start;
    const beatTimes=s.beatStarts||s.beats.map((_,j)=>j*d/s.beats.length);
    let i=0;for(let j=1;j<beatTimes.length;j++)if(elapsed+eps>=beatTimes[j])i=j;
    const beat=s.beats[i],bt=Math.max(0,elapsed-beatTimes[i]);
    const reveal=K.ease(K.clamp(bt/.55)),pulse=K.ease(K.clamp((bt-2.3)/.6)),accentWidth=Math.min(400,100+300*pulse);
    const dark=['title','question','credits'].includes(s.layout);
    K.paper(ctx,W,H,dark?palette.dark:palette.paper,3,{grain:.6,fibres:.35});
    // Header and footer are fixed outside all content blocks.
    const ink=dark?palette.light:palette.ink,secondary=dark?'#d5c8b4':palette.muted;
    rule(120,91,1680,dark?'#c2b298': '#887b65',2);
    text('عنبر الموت',1800,75,32,{color:ink,fit:500});
    text('الفصل '+numeral(ch.id)+' — '+ch.title,120,75,32,{align:'left',color:ink,fit:920});
    text(labels[s.layout],1800,151,30,{color:dark?'#e3ad9b':palette.accent,fit:650});
    // Cards move by a small amount wholly inside the safe area.
    ctx.save();ctx.globalAlpha=.35+.65*reveal;ctx.translate(0,(1-reveal)*18);
    if(s.layout==='title'||s.layout==='question'||s.layout==='credits'){
      rule(1460,272,340,'#b96150',7);
      text(s.headline,1800,430,112,{color:ink,fit:1640});
      text(beat,1800,615,70,{color:ink,fit:1640});
      rule(1800-accentWidth,659,accentWidth,'#b96150',5);
      para(i===0?s.narration:s.beats.slice(0,i).join(' — '),1800,770,1530,44,secondary);
    }else if(s.layout==='comparison'){
      text(s.headline,1800,260,84,{fit:1640});
      const first=s.beats[i], second=s.beats[(i+1)%s.beats.length];
      card(1010,328,790,410);card(120,328,790,410);
      rect(1767,328,33,410,palette.accent);
      text(first,1715,518,64,{fit:655});
      text(second,825,518,56,{fit:655,color:palette.muted});
      rule(1740-accentWidth,555,accentWidth,palette.accent,5);
      text('التمييز ضروري',825,650,35,{fit:650,color:palette.muted,weight:400});
      para(s.narration,1800,825,1620,39,palette.muted);
    }else if(s.layout==='timeline'){
      text(s.headline,1800,262,85,{fit:1640});
      const xs=[1490,960,430];rule(430,535,1060,'#8f8270',3);
      s.beats.forEach((b,j)=>{dot(xs[j],535,j===i?19:9);card(xs[j]-242,590,484,145);text(b,xs[j],670,j===i?52:42,{align:'center',fit:430,color:j===i?palette.accent:palette.ink,font:/[٠-٩]/.test(b)?'Markazi':'Tajawal'});});
      text(beat,1800,422,65,{fit:1640,color:palette.accent,font:/[٠-٩]/.test(beat)?'Markazi':'Tajawal'});
      para(s.narration,1800,825,1620,39,palette.muted);
    }else if(s.layout==='stat'){
      text(s.headline,1800,264,85,{fit:1640});
      card(120,325,1680,440);text(beat,960,555,115,{align:'center',fit:1500,color:palette.accent,font:'Markazi'});
      rule(960-accentWidth/2,605,accentWidth,palette.accent,5);
      para(s.narration,1800,825,1620,39,palette.muted);
    }else{
      // Separate physical paper, title field and evidence strip. No red strings over text.
      text(s.headline,1800,260,85,{fit:1640});
      card(730,331,1070,475);K.tape(ctx,1235,340,135,32,-.04);
      text(beat,1695,518,72,{fit:890});
      rule(1695-accentWidth,552,accentWidth,palette.accent,5);
      para(s.narration,1695,620,870,38,palette.muted);
      card(120,331,545,425);
      rect(176,382,433,60,'#d7c8ac');
      text(labels[s.layout],580,420,28,{fit:390,color:palette.accent});
      s.beats.forEach((b,j)=>{const y=492+j*75;dot(585,y-12,j===i?10:5);text(b,555,y,33,{fit:365,weight:j===i?700:400,color:j===i?palette.ink:palette.muted});});
      text('رسم توضيحي',580,718,25,{color:palette.muted,weight:400,fit:390});
      if(s.layout==='location')text('موضع عام — دون مسار أو خريطة مزعومة',1800,843,39,{fit:1640,color:palette.muted});
      else text('المواد الأصلية غير المصوّرة في هذا الرسم',1800,843,35,{fit:1640,color:palette.muted,weight:400});
    }
    ctx.restore();
    rule(120,934,1680,dark?'#aa9c85':'#887b65',2);
    text(source(s),1800,980,29,{color:secondary,fit:1500,weight:400});
    rule(120,1009,1680,dark?'#635b4c':'#c0b08f',3);
    rule(1800-1680*(sec/F.format.duration),1009,1680*(sec/F.format.duration),dark?'#c17360':palette.accent,5);
    return {chapter:ch.id,scene:s.id,beat:i,seconds:sec};
  }
  window.renderAt=renderAt;window.duration=F.format.duration;
  const seek=document.getElementById('seek'),play=document.getElementById('play'),time=document.getElementById('time'),audio=document.getElementById('narration'),status=document.getElementById('audioStatus');
  const renderMode=new URLSearchParams(location.search).has('render');seek.max=window.duration;
  let lastDraw=-1;
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
  function show(seconds,force=false){const current=Math.max(0,Math.min(window.duration,Number(seconds)||0));const frame=Math.floor(current*30);if(force||frame!==lastDraw){renderAt(current);lastDraw=frame;}seek.value=current;time.textContent=clock(current)+' / '+clock(window.duration);}
  function tick(){if(!audio.paused&&!audio.ended)show(audio.currentTime);requestAnimationFrame(tick);}
  seek.oninput=()=>{const t=+seek.value;audio.currentTime=Math.min(t,audio.duration||window.duration);show(t,true);};
  play.onclick=async()=>{if(!audio.paused){audio.pause();return;}if(audio.ended||audio.currentTime>=window.duration-.03)audio.currentTime=0;try{status.textContent='';await audio.play();}catch(e){status.textContent='تعذّر تشغيل الصوت. تأكد من وجود ملف MP3 بجوار الصفحة.';}};
  audio.addEventListener('play',()=>{play.textContent='إيقاف';});
  audio.addEventListener('pause',()=>{play.textContent='تشغيل';show(audio.currentTime,true);});
  audio.addEventListener('seeked',()=>show(audio.currentTime,true));
  audio.addEventListener('ended',()=>{play.textContent='تشغيل';show(window.duration,true);});
  audio.addEventListener('error',()=>{status.textContent='ملف الصوت غير متاح';play.disabled=true;});
  audio.addEventListener('loadedmetadata',()=>{if(Math.abs(audio.duration-window.duration)>.25)status.textContent='تنبيه: مدة الملف الصوتي لا تطابق جدول التوقيت';});
  if(renderMode)document.body.classList.add('render');
  window.ready=(async()=>{await K.fontsReady(['Tajawal','Markazi'],'عنبر الموت ١٩٩٨');const t=Number(new URLSearchParams(location.search).get('t'))||0;show(t,true);if(!renderMode){if(t>0)audio.currentTime=t;requestAnimationFrame(tick);}return true;})();
})();
