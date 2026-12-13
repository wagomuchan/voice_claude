"use strict";

const SEEDS={kawa:11,mori:23,tanbo:37,yami:5};

const cv=document.getElementById("sky");
const ctx=cv.getContext("2d");

let W=0, H=0, DPR=1, U=1;
let T=0, last=0;
let scene=null, oldScene=null, fadeT=1;
let sceneName="kawa";
let flies=[];
let splitIdx=0;
let horizonNow=0, hMaxNow=0;
let spriteSharp=null, spriteSoft=null;
let vignette=null;
const slowMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;


function makeRand(seed)
{
    let a=seed>>>0;
    return function(){
        a=(a+0x6D2B79F5)>>>0;
        let t=a;
        t=Math.imul(t^(t>>>15),t|1);
        t^=t+Math.imul(t^(t>>>7),t|61);
        return ((t^(t>>>14))>>>0)/4294967296;
    };
}

function makeCanvas(w,h)
{
    const c=document.createElement("canvas");
    c.width=Math.max(1,Math.ceil(w));
    c.height=Math.max(1,Math.ceil(h));
    return c;
}

function freeScene(sc)
{
    //iPhoneでメモリ足りなくなるかも
    if(sc==null){
        return;
    }
    sc.back.c.width=0;
    if(sc.front){
        sc.front.c.width=0;
    }
}

function makeLayer()
{
    const c=makeCanvas(W*DPR,H*DPR);
    const g=c.getContext("2d");
    g.scale(DPR,DPR);
    return {c:c,g:g};
}//finished


function drawSky(g,top,bottom,stops)
{
    const gr=g.createLinearGradient(0,top,0,bottom);
    for(let i=0;i<stops.length;i++){
        gr.addColorStop(stops[i][0],stops[i][1]);
    }
    g.fillStyle=gr;
    g.fillRect(0,top,W,bottom-top);
}

function drawStars(g,rand,count,maxY)
{
    const stars=[];
    for(let i=0;i<count;i++){
        const s={
            x:rand()*W,
            y:Math.pow(rand(),1.4)*maxY,
            r:(0.35+Math.pow(rand(),4)*1.2)*Math.max(0.8,U),
            a:0.15+rand()*0.6
        };
        s.a*=1-s.y/maxY*0.6;//下ほど薄く
        g.fillStyle="rgba(222,230,255,"+s.a.toFixed(3)+")";
        g.beginPath();
        g.arc(s.x,s.y,s.r,0,Math.PI*2);
        g.fill();
        stars.push(s);
    }
    return stars;
}

function pickTwinkles(stars,rand)
{
    const sorted=stars.slice().sort(function(a,b){ return b.r-a.r; });
    const tw=[];
    for(let i=0;i<Math.min(28,sorted.length);i++){
        tw.push({x:sorted[i].x,y:sorted[i].y,r:sorted[i].r,w:0.4+rand()*1.3,s:rand()*7});
    }
    return tw;
}

function drawRidge(g,rand,baseY,amp,color)
{
    const p1=rand()*7, p2=rand()*7, p3=rand()*7;
    const f1=Math.PI*2*(0.5+rand())/W;
    const f2=Math.PI*2*(2+rand()*2)/W;
    const f3=Math.PI*2*(7+rand()*6)/W;
    g.fillStyle=color;
    g.beginPath();
    g.moveTo(-4,H+4);
    for(let x=-4;x<=W+8;x+=4){
        const y=baseY-amp*(0.55*Math.sin(x*f1+p1)+0.3*Math.sin(x*f2+p2)+0.15*Math.sin(x*f3+p3));
        g.lineTo(x,y);
    }
    g.lineTo(W+8,H+4);
    g.closePath();
    g.fill();
}

function drawTreeLine(g,rand,baseY,size,color,x0,x1)
{
    if(x0==undefined){
        x0=-size;
        x1=W+size;
    }
    if(size<=0){
        return;
    }
    g.fillStyle=color;
    let x=x0;
    while(true){
        if(x>x1){
            break;
        }
        //端は低く
        const edge=Math.min(1,Math.min(x-x0,x1-x)/(size*1.5)+0.25);
        if(rand()<0.12){
            //杉
            const th=size*(1.1+rand()*0.9)*edge;
            const tw=size*(0.14+rand()*0.08);
            g.beginPath();
            g.moveTo(x-tw,baseY-size*0.15);
            g.lineTo(x-tw*0.25,baseY-size*0.15-th*0.75);
            g.lineTo(x,baseY-size*0.15-th);
            g.lineTo(x+tw*0.25,baseY-size*0.15-th*0.75);
            g.lineTo(x+tw,baseY-size*0.15);
            g.fill();
        }else{
            const r=size*(0.28+rand()*0.4)*edge;
            const cy=baseY-r*0.9;
            g.beginPath();
            g.rect(x-r,cy,r*2,baseY-cy+2);
            for(let k=0;k<6;k++){
                const a=Math.PI*(1+rand());
                const rr=r*(0.35+rand()*0.35);
                const cx=x+Math.cos(a)*r*0.65;
                const yy=cy+Math.sin(a)*r*0.6;
                g.moveTo(cx+rr,yy);
                g.arc(cx,yy,rr,0,Math.PI*2);
            }
            g.fill();
        }
        x+=size*(0.2+rand()*0.45);
    }
}

function drawGrass(g,rand,baseY,count,maxLen,color,lean)
{
    g.fillStyle=color;
    g.beginPath();
    g.moveTo(-4,H+4);
    const p=rand()*6;
    for(let x=-4;x<=W+8;x+=6){
        g.lineTo(x,baseY+Math.sin(x*0.011+p)*3*U+Math.sin(x*0.037+p*2)*1.5*U);
    }
    g.lineTo(W+8,H+4);
    g.closePath();
    g.fill();

    for(let i=0;i<count;i++){
        const x=rand()*W;
        const len=maxLen*(0.25+Math.pow(rand(),0.7)*0.75);
        const bend=(rand()-0.5)*len*0.8+lean*len;
        const wid=(0.8+rand()*1.8)*U;
        const by=baseY+rand()*6*U+4;
        g.beginPath();
        g.moveTo(x-wid,by);
        g.quadraticCurveTo(x-wid*0.3+bend*0.25,by-len*0.6,x+bend,by-len);
        g.quadraticCurveTo(x+wid*0.3+bend*0.25,by-len*0.6,x+wid,by);
        g.fill();
    }
}

function edgeX(rand)
{
    //はじっこ多め
    const r=rand();
    if(r<0.5){
        return Math.pow(r*2,1.7)*W*0.5;
    }else{
        return W-Math.pow((r-0.5)*2,1.7)*W*0.5;
    }
}

function drawReeds(g,rand,count,color)
{
    g.strokeStyle=color;
    g.fillStyle=color;
    g.lineCap="round";
    for(let i=0;i<count;i++){
        const x=edgeX(rand);
        const edge=Math.min(x,W-x)/(W*0.5);
        const len=H*(0.12+rand()*0.3)*(1.15-edge*0.6);
        const bend=(rand()-0.4)*len*0.25;
        const tipX=x+bend, tipY=H+6-len;

        g.lineWidth=(0.9+rand()*0.8)*U;
        g.beginPath();
        g.moveTo(x,H+6);
        g.quadraticCurveTo(x+bend*0.2,H-len*0.5,tipX,tipY);
        g.stroke();

        //葉っぱ
        const nl=1+Math.floor(rand()*2);
        for(let k=0;k<nl;k++){
            const ly=H-len*(0.15+rand()*0.35);
            const dir=rand()<0.5?-1:1;
            const ll=Math.min(len*(0.3+rand()*0.35),W*0.12);
            const lx=x+bend*0.1;
            g.beginPath();
            g.moveTo(lx,ly);
            g.quadraticCurveTo(lx+dir*ll*0.45,ly-ll*0.55,lx+dir*ll*0.9,ly-ll*0.15);
            g.quadraticCurveTo(lx+dir*ll*0.4,ly-ll*0.42,lx,ly-3*U);
            g.fill();
        }

        if(rand()<0.45){
            const ang=Math.atan2(tipY-(H-len*0.5),tipX-(x+bend*0.2));
            g.save();
            g.translate(tipX,tipY);
            g.rotate(ang);
            g.beginPath();
            g.ellipse(len*0.05,0,len*0.07,2.2*U,0,0,Math.PI*2);
            g.fill();
            g.restore();
        }
    }
}

function drawMoon(g,x,y,r)
{
    const gr=g.createRadialGradient(x,y,r,x,y,r*9);
    gr.addColorStop(0,"rgba(190,205,230,0.10)");
    gr.addColorStop(1,"rgba(190,205,230,0)");
    g.fillStyle=gr;
    g.fillRect(x-r*9,y-r*9,r*18,r*18);

    const size=r*2+4;
    const m=makeCanvas(size*DPR,size*DPR);
    const mg=m.getContext("2d");
    mg.scale(DPR,DPR);
    mg.fillStyle="#ebe6cf";
    mg.beginPath();
    mg.arc(size/2,size/2,r,0,Math.PI*2);
    mg.fill();
    mg.globalCompositeOperation="destination-out";
    mg.beginPath();
    mg.arc(size/2-r*0.42,size/2-r*0.18,r*0.96,0,Math.PI*2);
    mg.fill();
    g.drawImage(m,x-size/2,y-size/2,size,size);
}

function drawShimmer(g,rand,top,bottom,count)
{
    for(let i=0;i<count;i++){
        const k=Math.pow(rand(),1.2);
        const y=top+k*(bottom-top);
        const len=(8+rand()*60)*U*(0.3+k);
        const a=0.025+rand()*0.06;
        g.fillStyle="rgba(160,182,220,"+a.toFixed(3)+")";
        g.fillRect(rand()*W,y,len,Math.max(0.6,k*1.4*U));
    }
}

function drawMirror(g,img,axisY,alpha)
{
    g.save();
    g.globalAlpha=alpha;
    g.translate(0,axisY*2);
    g.scale(1,-1);
    g.drawImage(img,0,0,W,H);
    g.restore();
}


//ここから背景
function buildKawa(rand)
{
    const back=makeLayer(), front=makeLayer();
    const g=back.g;
    const top=H*0.6, bottom=H*0.8;

    drawSky(g,0,top,[[0,"#02050b"],[0.55,"#08111f"],[1,"#142035"]]);
    const stars=drawStars(g,rand,Math.round(W*H/5200),top*0.95);
    const mx=W*0.78, my=H*0.15, mr=Math.max(7,Math.min(W,H)*0.02);
    drawMoon(g,mx,my,mr);

    const land=makeLayer();
    drawRidge(land.g,rand,H*0.47,H*0.08,"#0d1727");
    drawRidge(land.g,rand,H*0.54,H*0.035,"#09111c");
    drawTreeLine(land.g,rand,top+1,H*0.06,"#04080d");
    land.g.clearRect(0,top+1,W,H);
    g.drawImage(land.c,0,0,W,H);

    //川
    g.save();
    g.beginPath();
    g.rect(0,top,W,bottom-top);
    g.clip();
    drawSky(g,top,bottom,[[0,"#121d30"],[1,"#04070d"]]);
    for(let i=0;i<stars.length;i++){
        const s=stars[i];
        const ry=top*2-s.y;
        if(ry<bottom){
            g.fillStyle="rgba(222,230,255,"+(s.a*0.3).toFixed(3)+")";
            g.fillRect(s.x-s.r,ry-s.r*1.6,s.r*2,s.r*3.2);
        }
    }
    drawMirror(g,land.c,top,0.6);
    const dk=g.createLinearGradient(0,top,0,bottom);
    dk.addColorStop(0,"rgba(3,6,11,0)");
    dk.addColorStop(1,"rgba(3,6,11,0.55)");
    g.fillStyle=dk;
    g.fillRect(0,top,W,bottom-top);
    //月の光
    for(let y=top+mr;y<bottom;y+=2.5*U){
        if(rand()<0.55){
            const k=(y-top)/(bottom-top);
            const w=(3+rand()*16)*U*(0.4+k);
            g.fillStyle="rgba(230,225,200,"+((0.16-k*0.12)*rand()).toFixed(3)+")";
            g.fillRect(mx-w/2+(rand()-0.5)*14*U,y,w,1.2*U);
        }
    }
    drawShimmer(g,rand,top,bottom,Math.round(W/6));
    g.restore();

    //手前の岸
    land.c.width=0;
    drawGrass(g,rand,bottom-6*U,Math.round(W/9),14*U,"#04070a",0.1);

    drawReeds(front.g,rand,Math.round(W/22)+8,"#010203");
    drawGrass(front.g,rand,H*0.975,Math.round(W/5),H*0.07,"#010203",-0.05);

    return {back:back,front:front,horizon:0.6,hMax:0.32,water:{top:top,bottom:bottom},twinkles:pickTwinkles(stars,rand)};
}//finished


function drawTrunk(g,rand,x,tw,groundY,col)
{
    g.fillStyle=col;
    g.strokeStyle=col;
    const lean=(rand()-0.5)*tw*0.8;
    g.beginPath();
    g.moveTo(x-tw*0.4+lean,-10);
    g.lineTo(x+tw*0.4+lean,-10);
    g.quadraticCurveTo(x+tw*0.48,groundY*0.6,x+tw*0.55,groundY-tw*0.7);
    g.quadraticCurveTo(x+tw*0.62,groundY-tw*0.1,x+tw*1.15,groundY+4);
    g.lineTo(x-tw*1.15,groundY+4);
    g.quadraticCurveTo(x-tw*0.62,groundY-tw*0.1,x-tw*0.55,groundY-tw*0.7);
    g.quadraticCurveTo(x-tw*0.48,groundY*0.6,x-tw*0.4+lean,-10);
    g.fill();

    const nb=Math.floor(rand()*3);
    g.lineCap="round";
    for(let i=0;i<nb;i++){
        const by=groundY*(0.08+rand()*0.4);
        const dir=rand()<0.5?-1:1;
        const len=Math.min(tw*(2.5+rand()*5)+10*U,90*U);
        g.lineWidth=tw*0.16+0.6;
        g.beginPath();
        g.moveTo(x+lean*(1-by/groundY),by);
        g.quadraticCurveTo(x+dir*len*0.5,by-len*0.08,x+dir*len,by-len*0.45);
        g.stroke();
    }
}

function drawFern(g,x,y,len,ang,col)
{
    const ex=x+Math.cos(ang)*len, ey=y+Math.sin(ang)*len;
    //先っぽ垂れる
    const cx=x+Math.cos(ang)*len*0.45, cy=y+Math.sin(ang)*len*0.45-len*0.28;
    const fx=ex, fy=ey+len*0.22;
    g.strokeStyle=col;
    g.lineCap="round";
    g.lineWidth=1.6*U;
    g.beginPath();
    g.moveTo(x,y);
    g.quadraticCurveTo(cx,cy,fx,fy);
    g.stroke();

    const n=20;
    for(let k=1;k<n;k++){
        const t=k/n;
        const px=(1-t)*(1-t)*x+2*(1-t)*t*cx+t*t*fx;
        const py=(1-t)*(1-t)*y+2*(1-t)*t*cy+t*t*fy;
        let dx=2*(1-t)*(cx-x)+2*t*(fx-cx);
        let dy=2*(1-t)*(cy-y)+2*t*(fy-cy);
        const d=Math.hypot(dx,dy)||1;
        dx/=d; dy/=d;
        const ll=len*0.17*Math.sin(Math.PI*Math.min(1,0.15+t*0.95));
        g.lineWidth=Math.max(0.6,1.3*U*(1-t*0.6));
        g.beginPath();
        g.moveTo(px,py);
        g.lineTo(px-dy*ll+dx*ll*0.35,py+dx*ll+dy*ll*0.35);
        g.moveTo(px,py);
        g.lineTo(px+dy*ll+dx*ll*0.35,py-dx*ll+dy*ll*0.35);
        g.stroke();
    }
}

function buildMori(rand)
{
    const back=makeLayer(), front=makeLayer();
    const g=back.g, fg=front.g;

    drawSky(g,0,H,[[0,"#03070e"],[0.45,"#0a1522"],[1,"#0e1922"]]);
    const stars=drawStars(g,rand,Math.round(W*H/14000),H*0.4);

    //月の光の筋
    g.save();
    g.globalCompositeOperation="lighter";
    for(let i=0;i<3;i++){
        const x0=W*(0.15+rand()*0.7), wd=W*(0.03+rand()*0.06), sl=H*0.35;
        const gr=g.createLinearGradient(0,0,0,H*0.85);
        gr.addColorStop(0,"rgba(110,140,175,0.045)");
        gr.addColorStop(1,"rgba(110,140,175,0)");
        g.fillStyle=gr;
        g.beginPath();
        g.moveTo(x0,0);
        g.lineTo(x0+wd,0);
        g.lineTo(x0+wd*2.2+sl,H*0.85);
        g.lineTo(x0+sl,H*0.85);
        g.fill();
    }
    g.restore();

    const layers=[
        {col:"#142130",n:18,w:5,ground:0.66},
        {col:"#0d1722",n:12,w:10,ground:0.71},
        {col:"#070d14",n:8,w:20,ground:0.79},
        {col:"#020406",n:4,w:46,ground:0.92}
    ];
    for(let L=0;L<layers.length;L++){
        const ly=layers[L];
        const gg=(L==3)?fg:g;
        const n=Math.round(ly.n*W/1300)+2;
        for(let i=0;i<n;i++){
            let x=(i+0.15+rand()*0.7)/n*W;
            if(L==3){
                x=edgeX(rand);//手前は端に
            }
            drawTrunk(gg,rand,x,ly.w*U*(0.7+rand()*0.7),H*ly.ground,ly.col);
        }
        drawRidge(gg,rand,H*ly.ground,H*0.012,ly.col);
        if(L<3){
            //霧
            const gy=H*ly.ground;
            const gr=g.createLinearGradient(0,gy-H*0.32,0,gy+H*0.04);
            gr.addColorStop(0,"rgba(70,96,120,0)");
            gr.addColorStop(0.8,"rgba(70,96,120,0.09)");
            gr.addColorStop(1,"rgba(70,96,120,0)");
            g.fillStyle=gr;
            g.fillRect(0,gy-H*0.32,W,H*0.36);
        }
    }

    //上の葉っぱ
    g.fillStyle="#020407";
    let x=-40*U;
    while(x<W+40*U){
        const r=(30+rand()*70)*U;
        const cy=-r*0.5+rand()*r*0.5;
        g.beginPath();
        for(let k=0;k<9;k++){
            const a=rand()*Math.PI*2;
            const rr=r*(0.2+rand()*0.35);
            const cx=x+Math.cos(a)*r*0.75;
            const yy=cy+Math.abs(Math.sin(a))*r*0.75;
            g.moveTo(cx+rr,yy);
            g.arc(cx,yy,rr,0,Math.PI*2);
        }
        g.moveTo(x+r*0.8,cy);
        g.arc(x,cy,r*0.8,0,Math.PI*2);
        g.fill();
        x+=r*(0.7+rand()*1.0);
    }

    const nf=Math.round(W/90)+6;
    for(let i=0;i<nf;i++){
        const fx=edgeX(rand);
        const left=fx<W/2;
        const ang=left?(-Math.PI*0.5+0.2+rand()*0.9):(-Math.PI*0.5-0.2-rand()*0.9);
        drawFern(fg,fx,H+6,H*(0.16+rand()*0.16),ang,"#010203");
    }

    return {back:back,front:front,horizon:0.66,hMax:0.4,water:null,twinkles:pickTwinkles(stars,rand)};
}


function drawHouse(g,rand,x,baseY,w,h,col,lights)
{
    g.fillStyle=col;
    g.fillRect(x,baseY-h,w,h+2);
    g.beginPath();
    g.moveTo(x-w*0.15,baseY-h);
    g.lineTo(x+w*0.18,baseY-h-h*0.65);
    g.lineTo(x+w*0.82,baseY-h-h*0.65);
    g.lineTo(x+w*1.15,baseY-h);
    g.fill();
    if(rand()<0.7){
        const lw=w*(0.16+rand()*0.12), lh=h*0.32;
        const lx=x+w*(0.15+rand()*0.55), ly=baseY-h*0.7;
        const gr=g.createRadialGradient(lx+lw/2,ly+lh/2,0,lx+lw/2,ly+lh/2,lw*3);
        gr.addColorStop(0,"rgba(255,180,100,0.22)");
        gr.addColorStop(1,"rgba(255,180,100,0)");
        g.fillStyle=gr;
        g.fillRect(lx-lw*3,ly-lw*3,lw*7,lw*7);
        g.fillStyle="rgba(255,196,122,0.85)";
        g.fillRect(lx,ly,lw,lh);
        lights.push({x:lx+lw/2,y:ly+lh/2,w:lw});
    }
}

function buildTanbo(rand)
{
    const back=makeLayer(), front=makeLayer();
    const g=back.g;
    const hz=H*0.56;

    drawSky(g,0,hz,[[0,"#02050c"],[0.6,"#0a152b"],[1,"#1c2a42"]]);
    const stars=drawStars(g,rand,Math.round(W*H/4800),hz*0.95);

    const land=makeLayer();
    const lg=land.g;
    drawRidge(lg,rand,hz-H*0.06,H*0.05,"#0d1829");
    drawRidge(lg,rand,hz-H*0.012,H*0.016,"#08101b");
    //集落
    const lights=[];
    const nv=2+Math.floor(rand()*2);
    for(let v=0;v<nv;v++){
        const vx=W*(0.1+(v+rand()*0.6)/nv*0.8);
        const vw=W*(0.08+rand()*0.08);
        /*const trees=makeLayer();
        drawTreeLine(trees.g,rand,hz,H*0.04,"#05090f");
        lg.save(); lg.rect(vx-vw/2,0,vw,hz+1); lg.clip(); ...*/
        //↑切り口がまっすぐで変
        drawTreeLine(lg,rand,hz+1,H*0.045,"#05090f",vx-vw/2,vx+vw/2);
        const nh=2+Math.floor(rand()*3);
        for(let i=0;i<nh;i++){
            const hw=(18+rand()*12)*U;
            drawHouse(lg,rand,vx-vw*0.3+rand()*(vw*0.6-hw),hz+1,hw,hw*0.55,"#05090f",lights);
        }
    }
    lg.clearRect(0,hz+1,W,H);
    g.drawImage(land.c,0,0,W,H);

    //水田
    g.save();
    g.beginPath();
    g.rect(0,hz,W,H-hz);
    g.clip();
    drawSky(g,hz,H,[[0,"#18263d"],[0.4,"#0a1425"],[1,"#02040a"]]);
    for(let i=0;i<stars.length;i++){
        const s=stars[i];
        const ry=hz*2-s.y;
        if(ry<H){
            g.fillStyle="rgba(222,230,255,"+(s.a*0.38).toFixed(3)+")";
            g.beginPath();
            g.arc(s.x,ry,s.r,0,Math.PI*2);
            g.fill();
        }
    }
    drawMirror(g,land.c,hz,0.8);
    for(let i=0;i<lights.length;i++){
        const l=lights[i];
        const ry=hz*2-l.y;
        const gr=g.createLinearGradient(0,ry-4*U,0,ry+26*U);
        gr.addColorStop(0,"rgba(255,180,100,0.3)");
        gr.addColorStop(1,"rgba(255,180,100,0)");
        g.fillStyle=gr;
        g.fillRect(l.x-l.w*0.6,ry-4*U,l.w*1.2,30*U);
    }
    drawShimmer(g,rand,hz,H,Math.round(W/8));
    g.restore();
    land.c.width=0;

    //あぜ道
    const azes=[0.42,0.8];
    const bands=[];
    for(let a=0;a<azes.length;a++){
        const d=azes[a];
        const y=hz+(H-hz)*Math.pow(d,1.7);
        const s=(y-hz)/(H-hz);
        const th=(2+30*s)*U;
        g.fillStyle="#04070a";
        g.fillRect(0,y,W,th);
        g.beginPath();
        for(let x=0;x<W;x+=(3+rand()*6)*U*(0.4+s)){
            const gl=(2+rand()*9)*U*(0.3+s);
            g.moveTo(x,y+1);
            g.lineTo(x+(rand()-0.5)*gl*0.6,y-gl);
        }
        g.strokeStyle="#04070a";
        g.lineWidth=(0.6+s)*U;
        g.stroke();
        bands.push([y-2,y+th]);
    }

    //稲
    const vp=W*0.5;
    const SP=58*U;
    const N=48;
    g.strokeStyle="rgba(6,12,9,0.92)";
    g.lineCap="round";
    for(let i=1;i<=N;i++){
        const d=i/N;
        const y=hz+(H-hz)*Math.pow(d,2.1);
        const s=(y-hz)/(H-hz);
        if(SP*s<6){
            continue;
        }
        let onAze=false;
        for(let b=0;b<bands.length;b++){
            if(y>bands[b][0]-2 && y<bands[b][1]+2){
                onAze=true;
            }
        }
        if(onAze==true){
            continue;
        }
        g.lineWidth=(0.5+1.4*s)*U;
        g.strokeStyle="rgba(6,12,9,"+(0.3+0.65*s).toFixed(3)+")";
        g.beginPath();
        const cmax=Math.ceil(W/(SP*s))+1;
        for(let c=-cmax;c<=cmax;c++){
            const x=vp+(c+0.5+(rand()-0.5)*0.35)*SP*s;
            if(x<-20 || x>W+20){
                continue;
            }
            const len=(3+17*s)*U*(0.8+rand()*0.4);
            for(let k=0;k<4;k++){
                const an=-Math.PI/2+(k-1.5)*0.28+(rand()-0.5)*0.2;
                g.moveTo(x,y);
                g.lineTo(x+Math.cos(an)*len,y+Math.sin(an)*len);
            }
        }
        g.stroke();
    }

    //電柱
    const py=bands[0][0]+2;
    const ph=H*0.2;
    const poles=[];
    for(let x=-W*0.12+rand()*W*0.1;x<W*1.2;x+=W*0.3){
        poles.push(x);
    }
    g.fillStyle="#03060a";
    g.strokeStyle="#03060a";
    for(let i=0;i<poles.length;i++){
        const x=poles[i];
        g.fillRect(x-1.4*U,py-ph,2.8*U,ph);
        g.fillRect(x-9*U,py-ph+6*U,18*U,1.6*U);
    }
    g.lineWidth=0.8*U;
    for(let i=0;i<poles.length-1;i++){
        const a=poles[i], b=poles[i+1];
        for(let k=-1;k<=1;k+=2){
            g.beginPath();
            g.moveTo(a+k*7*U,py-ph+6*U);
            g.quadraticCurveTo((a+b)/2,py-ph+6*U+H*0.03,b+k*7*U,py-ph+6*U);
            g.stroke();
        }
    }

    //手前の稲
    const fg=front.g;
    fg.strokeStyle="#010203";
    fg.lineCap="round";
    const nt=Math.round(W/120)+3;
    for(let i=0;i<nt;i++){
        const x=edgeX(rand);
        const len=H*(0.08+rand()*0.08);
        fg.lineWidth=2.4*U;
        fg.beginPath();
        for(let k=0;k<7;k++){
            const an=-Math.PI/2+(k-3)*0.17+(rand()-0.5)*0.15;
            const l=len*(0.7+rand()*0.4);
            fg.moveTo(x,H+4);
            fg.quadraticCurveTo(x+Math.cos(an)*l*0.4,H+4+Math.sin(an)*l*0.6,x+Math.cos(an)*l*1.1,H+4+Math.sin(an)*l*0.95);
        }
        fg.stroke();
    }

    return {back:back,front:front,horizon:0.56,hMax:0.28,water:{top:hz,bottom:H},twinkles:pickTwinkles(stars,rand)};
}


function buildYami(rand)
{
    const back=makeLayer();
    const g=back.g;
    g.fillStyle="#010204";
    g.fillRect(0,0,W,H);
    const gr=g.createRadialGradient(W/2,H*0.55,0,W/2,H*0.55,Math.max(W,H)*0.6);
    gr.addColorStop(0,"rgba(14,22,30,0.55)");
    gr.addColorStop(1,"rgba(14,22,30,0)");
    g.fillStyle=gr;
    g.fillRect(0,0,W,H);
    return {back:back,front:null,horizon:0.35,hMax:0.5,water:null,twinkles:[]};
}


function getScene(name)
{
    const rand=makeRand(SEEDS[name]);
    let s=null;
    if(name=="kawa"){
        s=buildKawa(rand);
    }else if(name=="mori"){
        s=buildMori(rand);
    }else if(name=="tanbo"){
        s=buildTanbo(rand);
    }else{
        s=buildYami(rand);
    }
    return s;
}

function makeSprite(soft)
{
    const s=128;
    const c=makeCanvas(s,s);
    const g=c.getContext("2d");
    const gr=g.createRadialGradient(64,64,0,64,64,64);
    if(soft==false){
        gr.addColorStop(0,"rgba(255,255,232,1)");
        gr.addColorStop(0.08,"rgba(240,255,180,0.95)");
        gr.addColorStop(0.16,"rgba(200,255,115,0.5)");
        gr.addColorStop(0.34,"rgba(160,240,80,0.15)");
        gr.addColorStop(0.62,"rgba(120,210,60,0.045)");
        gr.addColorStop(1,"rgba(100,200,50,0)");
    }else{
        gr.addColorStop(0,"rgba(245,255,205,0.85)");
        gr.addColorStop(0.13,"rgba(215,255,140,0.55)");
        gr.addColorStop(0.36,"rgba(165,240,85,0.16)");
        gr.addColorStop(0.7,"rgba(120,210,60,0.035)");
        gr.addColorStop(1,"rgba(100,200,50,0)");
    }
    g.fillStyle=gr;
    g.fillRect(0,0,s,s);
    return c;
}

function makeVignette()
{
    const v=makeLayer();
    const r=Math.hypot(W,H)/2;
    const gr=v.g.createRadialGradient(W/2,H/2,r*0.45,W/2,H/2,r);
    gr.addColorStop(0,"rgba(0,0,0,0)");
    gr.addColorStop(1,"rgba(0,0,0,0.55)");
    v.g.fillStyle=gr;
    v.g.fillRect(0,0,W,H);
    return v;
}//finished


//ほたる
function groundY(z)
{
    return horizonNow+(H-horizonNow)*z;
}

function maxHgt(z)
{
    return H*hMaxNow*(0.35+0.65*z);
}

function makeFly()
{
    const z=Math.random();
    const f={
        x:Math.random()*W,
        z:z,
        hgt:0,
        heading:Math.random()*Math.PI*2,
        speed:(9+Math.random()*16)*U,
        perched:Math.random()<0.18,
        period:2.4+Math.random()*1.2,
        dur:0.85+Math.random()*0.3,
        peak:0.55+Math.random()*0.45,
        ft:0,
        skip:false,
        w1:0.2+Math.random()*0.5, w2:0.5+Math.random()*0.9, w3:0.6+Math.random()*1.2,
        s1:Math.random()*7, s2:Math.random()*7, s3:Math.random()*7
    };
    f.ft=Math.random()*f.period;
    const mn=4+10*z;
    if(f.perched==true){
        f.hgt=mn*0.5+Math.random()*6*U;
    }else{
        f.hgt=mn+Math.random()*(maxHgt(z)-mn)*0.85;
    }
    if(slowMotion){
        f.speed*=0.4;
    }
    return f;
}

function fixFlyCount()
{
    let n=Math.round(W*H/11000);
    n=Math.max(40,Math.min(150,n));
    while(flies.length<n){
        flies.push(makeFly());
    }
    while(flies.length>n){
        flies.splice(Math.floor(Math.random()*flies.length),1);
    }
    //flies.length=n;  ←手前のばっかり消えた
    flies.sort(function(a,b){ return a.z-b.z; });
    splitIdx=flies.length;
    for(let i=0;i<flies.length;i++){
        if(flies[i].z>=0.72){
            splitIdx=i;
            break;
        }
    }
}

function flashLevel(f)
{
    if(f.skip==true){
        return 0;
    }
    const t=f.ft/f.dur;
    if(t<0.35){
        const k=t/0.35;
        return k*k*(3-2*k);
    }
    if(t<0.6){
        return 1;
    }
    if(t<1.7){
        const k=1-(t-0.6)/1.1;
        return k*k;
    }
    return 0;
}

function nudgeNeighbors(f)
{
    //近くのほたるを少し早める
    const fy=groundY(f.z)-f.hgt;
    const R=(140+160*f.z)*U;
    for(let j=0;j<flies.length;j++){
        const o=flies[j];
        if(o==f || Math.abs(o.z-f.z)>0.3){
            continue;
        }
        if(o.ft<o.period*0.55){
            continue;
        }
        const d=Math.hypot(o.x-f.x,(groundY(o.z)-o.hgt)-fy);
        if(d<R){
            o.ft+=0.12;
        }
    }
}

function updateFlies(dt)
{
    const margin=60*U;
    for(let i=0;i<flies.length;i++){
        const f=flies[i];
        f.ft+=dt;
        if(f.ft>=f.period){
            f.ft-=f.period;
            f.skip=Math.random()<0.14;
            if(f.skip==false){
                nudgeNeighbors(f);
            }
            //console.log("ぴか",i);
        }

        if(f.perched==true){
            continue;
        }
        const sc=0.45+1.1*f.z;
        f.heading+=(Math.sin(T*f.w1+f.s1)*0.9+Math.sin(T*f.w2+f.s2)*0.6)*dt*0.9;
        const sp=f.speed*sc;
        f.x+=Math.cos(f.heading)*sp*dt;
        f.hgt+=(-Math.sin(f.heading)*sp*0.45+Math.sin(T*f.w3+f.s3)*4*U*sc)*dt;

        const mx=maxHgt(f.z), mn=4+10*f.z;
        if(f.hgt>mx){
            f.hgt-=(f.hgt-mx)*Math.min(1,dt*0.8);
        }
        if(f.hgt<mn){
            f.hgt+=(mn-f.hgt)*Math.min(1,dt*1.5);
        }
        if(f.x<-margin){
            f.x=W+margin;
        }else if(f.x>W+margin){
            f.x=-margin;
        }
    }
}

function drawFlies(from,to,alpha)
{
    for(let i=from;i<to;i++){
        const f=flies[i];
        const b=flashLevel(f)*f.peak;
        if(b<0.01){
            continue;
        }
        const y=groundY(f.z)-f.hgt;
        const size=(22+44*f.z)*U*(0.85+0.25*b);
        const sp=(f.z>0.86)?spriteSoft:spriteSharp;
        ctx.globalAlpha=b*alpha;
        ctx.drawImage(sp,f.x-size/2,y-size/2,size,size);
    }
}

function drawReflections(s,alpha)
{
    const w=s.water;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,w.top,W,w.bottom-w.top);
    ctx.clip();
    for(let i=0;i<flies.length;i++){
        const f=flies[i];
        const gy=groundY(f.z);
        if(gy<w.top || gy>w.bottom){
            continue;
        }
        const b=flashLevel(f)*f.peak;
        if(b<0.01){
            continue;
        }
        const ry=gy+f.hgt*0.9;
        const wob=Math.sin(T*1.7+ry*0.05)*1.6*U;
        const size=(22+44*f.z)*U*0.95;
        ctx.globalAlpha=b*0.32*alpha;
        ctx.drawImage(spriteSoft,f.x-size/2+wob,ry-size*0.35,size,size*0.7);
    }
    ctx.restore();
}

function drawTwinkles(s,alpha)
{
    const tw=s.twinkles;
    for(let i=0;i<tw.length;i++){
        const t=tw[i];
        const a=0.5*(0.5+0.5*Math.sin(T*t.w+t.s))*alpha;
        ctx.globalAlpha=a;
        ctx.fillStyle="#e4ebff";
        ctx.beginPath();
        ctx.arc(t.x,t.y,t.r*1.25,0,Math.PI*2);
        ctx.fill();
    }
}


function frame(now)
{
    let dt=(now-last)/1000;
    last=now;
    if(dt>0.05){
        dt=0.05;
    }
    if(dt<0){
        dt=0;
    }
    T+=dt;

    if(fadeT<1){
        fadeT=Math.min(1,fadeT+dt/1.8);
        if(fadeT>=1){
            freeScene(oldScene);
            oldScene=null;
        }
    }
    const fe=fadeT*fadeT*(3-2*fadeT);
    const k=Math.min(1,dt*1.1);
    horizonNow+=(scene.horizon*H-horizonNow)*k;
    hMaxNow+=(scene.hMax-hMaxNow)*k;

    updateFlies(dt);

    ctx.setTransform(DPR,0,0,DPR,0,0);
    ctx.globalCompositeOperation="source-over";
    ctx.globalAlpha=1;
    ctx.fillStyle="#000";
    ctx.fillRect(0,0,W,H);//すき間から前のが残って白くなった
    if(oldScene){
        ctx.drawImage(oldScene.back.c,0,0,W,H);
        ctx.globalAlpha=fe;
    }
    ctx.drawImage(scene.back.c,0,0,W,H);
    drawTwinkles(scene,fe);

    ctx.globalCompositeOperation="lighter";
    if(scene.water){
        drawReflections(scene,fe);
    }
    drawFlies(0,splitIdx,1);

    ctx.globalCompositeOperation="source-over";
    if(oldScene && oldScene.front){
        ctx.globalAlpha=1-fe;
        ctx.drawImage(oldScene.front.c,0,0,W,H);
    }
    if(scene.front){
        ctx.globalAlpha=fe;
        ctx.drawImage(scene.front.c,0,0,W,H);
    }

    ctx.globalCompositeOperation="lighter";
    drawFlies(splitIdx,flies.length,1);

    ctx.globalCompositeOperation="source-over";
    ctx.globalAlpha=1;
    ctx.drawImage(vignette.c,0,0,W,H);

    requestAnimationFrame(frame);
}


function markButtons(name)
{
    const bs=document.querySelectorAll("nav button");
    for(let i=0;i<bs.length;i++){
        if(bs[i].dataset.scene==name){
            bs[i].classList.add("now");
        }else{
            bs[i].classList.remove("now");
        }
    }
}

function setScene(name)
{
    if(SEEDS[name]==undefined){
        name="kawa";
    }
    markButtons(name);
    if(scene && name==sceneName){
        return;
    }
    sceneName=name;
    const next=getScene(name);
    if(scene){
        freeScene(oldScene);
        oldScene=scene;
        fadeT=0;
    }
    scene=next;
    try{
        localStorage.setItem("hotaru_scene",name);
    }catch(e){
        //保存できなくてもいい
    }
}

function resize()
{
    if(window.innerWidth<1 || window.innerHeight<1){
        return;//まだ大きさない
    }
    const oldW=W;
    W=window.innerWidth;
    H=window.innerHeight;
    DPR=Math.min(2,window.devicePixelRatio||1);
    U=Math.max(0.6,Math.min(1.6,Math.min(W,H)/800));
    cv.width=Math.round(W*DPR);
    cv.height=Math.round(H*DPR);
    freeScene(oldScene);
    freeScene(scene);
    oldScene=null;
    fadeT=1;
    scene=getScene(sceneName);
    if(vignette){
        vignette.c.width=0;
    }
    vignette=makeVignette();
    if(oldW>0){
        for(let i=0;i<flies.length;i++){
            flies[i].x*=W/oldW;
        }
    }
    horizonNow=scene.horizon*H;
    hMaxNow=scene.hMax;
    fixFlyCount();
}


//UI
let idleTimer=0;
function wakeUi()
{
    document.body.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer=setTimeout(function(){
        document.body.classList.add("idle");
    },3500);
}

function setupUi()
{
    const bs=document.querySelectorAll("nav button");
    for(let i=0;i<bs.length;i++){
        bs[i].addEventListener("click",function(){
            setScene(bs[i].dataset.scene);
            wakeUi();
        });
    }
    window.addEventListener("pointermove",wakeUi);
    window.addEventListener("pointerdown",wakeUi);
    window.addEventListener("keydown",function(e){
        const names=["kawa","mori","tanbo","yami"];
        const n=parseInt(e.key,10);
        if(n>=1 && n<=4){
            setScene(names[n-1]);
        }
        wakeUi();
    });
    let rt=0;
    window.addEventListener("resize",function(){
        clearTimeout(rt);
        rt=setTimeout(resize,200);
    });
}


function main()
{
    let saved=null;
    try{
        saved=localStorage.getItem("hotaru_scene");
    }catch(e){
        saved=null;
    }
    if(saved && SEEDS[saved]!=undefined){
        sceneName=saved;
    }
    spriteSharp=makeSprite(false);
    spriteSoft=makeSprite(true);
    resize();
    setScene(sceneName);
    setupUi();
    wakeUi();
    requestAnimationFrame(function(now){
        last=now;
        cv.classList.add("on");
        requestAnimationFrame(frame);
    });
}

main();
