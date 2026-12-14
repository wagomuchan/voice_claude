"use strict";

const out=document.getElementById("out");
const form=document.getElementById("line");
const input=document.getElementById("cmd");
const talks=window.TALKS || [];
const PS1="kami@oshaberi:~$ ";
const slowMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let skip=slowMotion;
let history=[];
let histIdx=0;


//partsは [文字, class, コマンド] の配列
function print_parts(parts)
{
    const div=document.createElement("div");
    for(let i=0;i<parts.length;i++){
        const p=parts[i];
        let el;
        if(p[2]){
            el=document.createElement("span");
            el.className="run "+(p[1]||"");
            el.tabIndex=0;
            el.setAttribute("role","button");
            el.addEventListener("click",function(){
                runTyped(p[2]);
            });
            el.addEventListener("keydown",function(e){
                if(e.key=="Enter"){
                    runTyped(p[2]);
                }
            });
        }else{
            el=document.createElement("span");
            if(p[1]){
                el.className=p[1];
            }
        }
        el.textContent=p[0];
        div.appendChild(el);
    }
    out.appendChild(div);
    return div;
}

function print_line(text,cls)
{
    return print_parts([[text,cls]]);
}

function scrollDown()
{
    window.scrollTo(0,document.body.scrollHeight);
}

function wait(ms)
{
    if(skip){
        return Promise.resolve();
    }
    return new Promise(function(ok){
        setTimeout(ok,ms);
    });
}

async function typeCommand(cmd)
{
    const div=print_parts([[PS1,"dim"],["",""]]);
    const span=div.lastChild;
    for(let i=0;i<cmd.length;i++){
        span.textContent+=cmd[i];
        await wait(45+Math.random()*60);//人っぽく揺らす
    }
    await wait(250);
}

function findTalk(arg)
{
    const n=parseInt(arg,10);
    for(let i=0;i<talks.length;i++){
        if(talks[i].no==n){
            return talks[i];
        }
    }
    return null;
}

function pad2(n)
{
    if(n<10){
        return "0"+n;
    }
    return ""+n;
}


//コマンドたち
function cmd_help()
{
    print_line("つかえるコマンド:","dim");
    const list=[
        ["ls","これまでの回を並べる"],
        ["log 1","第1回の会話ログを見る"],
        ["open 1","第1回のサイトを開く"],
        ["about","このサイトについて"],
        ["whoami","わたし"],
        ["clear","画面をきれいにする"]
    ];
    for(let i=0;i<list.length;i++){
        let name=list[i][0];
        while(name.length<8){
            name+=" ";
        }
        print_parts([["  ",""],[name,"",list[i][0]],[list[i][1],"dim"]]);
    }
}

function cmd_about()
{
    print_line("おしゃべりコーディング","big");
    print_line("しゃべってたら、できてた。","dim");
    print_line(" ");
    print_line("かみが Claude と声でおしゃべりしながら作る。");
    print_line("1回の会話で1つ。できたサイトをここに置いていく。");
    print_line(" ");
    print_parts([["姉妹サイト: 私のドライブコーディングサイト / ","dim"],["おやすみコーディング","dim"]]);
}

function cmd_ls()
{
    if(talks.length==0){
        print_line("（まだなにもない）","dim");
        return;
    }
    print_line("total "+talks.length,"dim");
    print_line("#   日付        しゃべった時間  なまえ","dim");
    for(let i=talks.length-1;i>=0;i--){
        const t=talks[i];
        print_parts([
            [pad2(t.no)+"  ",""],
            [t.date+"  ",""],
            [t.start+"-"+t.end+"     ","dim"],
            [t.title,"big","open "+t.no],
            ["  ",""],
            ["[log]","dim","log "+t.no]
        ]);
    }
    print_parts([["--  ----------  -----------     ","dim"],["（次は何しゃべろう）","dim"]]);
}

function cmd_log(arg)
{
    const t=findTalk(arg);
    if(t==null){
        print_line("log: 第"+(arg||"?")+"回 はないよ","err");
        return;
    }
    print_line("=== 第"+t.no+"回 "+t.title+" ("+t.date+") ===","big");
    print_line(t.desc,"dim");
    print_line(" ");
    for(let i=0;i<t.log.length;i++){
        const l=t.log[i];
        let who=l[1];
        let cls="claude";
        if(who=="かみ"){
            cls="kami";
            who="かみ  ";
        }
        print_parts([["["+l[0]+"] ","dim"],[who+"> ",cls],[l[2],cls]]);
    }
    print_line(" ");
    print_parts([["→ ","dim"],["open "+t.no,"","open "+t.no]]);
}

function cmd_open(arg)
{
    const t=findTalk(arg);
    if(t==null){
        print_line("open: 第"+(arg||"?")+"回 はないよ","err");
        return;
    }
    print_line("第"+t.no+"回 "+t.title+" を開いています...","dim");
    setTimeout(function(){
        location.href=t.dir;
    },400);
}

function runCommand(raw)
{
    const s=raw.trim();
    if(s==""){
        return;
    }
    const words=s.split(/\s+/);
    const name=words[0].toLowerCase();
    const arg=words[1];
    if(name=="help"){
        cmd_help();
    }else if(name=="ls"){
        cmd_ls();
    }else if(name=="log" || name=="cat"){
        cmd_log(arg);
    }else if(name=="open" || name=="cd"){
        cmd_open(arg);
    }else if(name=="about"){
        cmd_about();
    }else if(name=="whoami"){
        print_line("kami");
    }else if(name=="clear"){
        out.textContent="";
    }else if(name=="sudo"){
        print_line("かみにきいてください","err");
    }else if(name=="exit"){
        print_line("おやすみなさい","dim");
    }else{
        print_line(name+": command not found（help で一覧）","err");
    }
}

//クリックで打ったことにする
function runTyped(cmd)
{
    print_parts([[PS1,"dim"],[cmd,""]]);
    runCommand(cmd);
    print_line(" ");
    scrollDown();
}


function setupInput()
{
    form.addEventListener("submit",function(e){
        e.preventDefault();
        const v=input.value;
        input.value="";
        print_parts([[PS1,"dim"],[v,""]]);
        if(v.trim()!=""){
            history.push(v);
        }
        histIdx=history.length;
        runCommand(v);
        if(v.trim()!=""){
            print_line(" ");
        }
        scrollDown();
    });
    input.addEventListener("keydown",function(e){
        if(e.key=="ArrowUp"){
            if(histIdx>0){
                histIdx=histIdx-1;
                input.value=history[histIdx];
            }
            e.preventDefault();
        }else if(e.key=="ArrowDown"){
            if(histIdx<history.length-1){
                histIdx++;
                input.value=history[histIdx];
            }else{
                histIdx=history.length;
                input.value="";
            }
            e.preventDefault();
        }
    });
    //どこを押しても入力へ（文字選択中はやめる）
    document.addEventListener("click",function(e){
        if(e.target.closest(".run") || e.target.closest("a")){
            return;
        }
        if(String(window.getSelection())!=""){
            return;
        }
        input.focus({preventScroll:true});
    });
}


async function boot()
{
    form.classList.add("hide");
    //押したら早送り
    const fast=function(){
        skip=true;
    };
    window.addEventListener("pointerdown",fast,{once:true});
    window.addEventListener("keydown",fast,{once:true});

    print_line("oshaberi-term 1.0 -- 声で書く端末","dim");
    await wait(300);
    print_line("マイク ......... ok","dim");
    await wait(250);
    print_line("Claude ......... ok","dim");
    await wait(400);
    print_line(" ");
    await typeCommand("about");
    cmd_about();
    print_line(" ");
    await wait(500);
    await typeCommand("ls");
    cmd_ls();
    print_line(" ");
    await wait(300);
    print_parts([["なまえを押すと開く。[log] で会話ログ。help でコマンド一覧。","dim"]]);
    print_line(" ");

    form.classList.remove("hide");
    window.removeEventListener("pointerdown",fast);
    window.removeEventListener("keydown",fast);
    //スマホでいきなりキーボード出るのはうるさいので
    if(window.matchMedia("(pointer: fine)").matches){
        input.focus({preventScroll:true});
    }
}//finished


setupInput();
boot();
