// Teste real: sobe o servidor, 2 clientes entram na sala, sincronizam e reconectam.
// Uso: node tests/test-multiplayer.js
const {spawn}=require('child_process');
const PORT=3199, URL=`ws://127.0.0.1:${PORT}`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let falhas=0;
function ok(cond,nome){console.log((cond?'✅ ':'❌ ')+nome);if(!cond)falhas++;}
function cliente(nome){
  const ws=new WebSocket(URL); const c={ws,nome,msgs:[],waiters:[]};
  ws.onmessage=e=>{const m=JSON.parse(e.data);c.msgs.push(m);
    c.waiters=c.waiters.filter(w=>{if(w.pred(m)){w.res(m);return false;}return true;});};
  c.open=new Promise(r=>ws.onopen=r);
  c.send=o=>ws.send(JSON.stringify(o));
  c.wait=(pred,ms=5000)=>new Promise((res,rej)=>{
    const found=c.msgs.find(pred); if(found)return res(found);
    const w={pred,res};c.waiters.push(w);
    setTimeout(()=>rej(new Error(nome+': timeout esperando mensagem')),ms);});
  return c;
}
(async()=>{
  const srv=spawn('node',['server/server.js'],{env:{...process.env,PORT},stdio:'pipe'});
  try{
    await sleep(700);
    const health=await (await fetch(`http://127.0.0.1:${PORT}/health`)).json();
    ok(health.ok,'HTTP /health responde');
    const html=await (await fetch(`http://127.0.0.1:${PORT}/`)).text();
    ok(html.includes('ESTER')&&html.includes('game.js'),'HTTP serve o cliente (index.html)');
    const three=await fetch(`http://127.0.0.1:${PORT}/vendor/three.module.js`);
    ok(three.status===200,'Three.js local servido (sem CDN)');

    const a=cliente('A'), b=cliente('B');
    await Promise.all([a.open,b.open]);
    a.send({type:'create',name:'Ezequiel',color:'#ff5d8f',acc:'coroa',map:'corrida',mode:'corrida'});
    const wa=await a.wait(m=>m.type==='welcome');
    ok(/^[A-Z2-9]{6}$/.test(wa.code),'sala criada com código de 6 letras: '+wa.code);
    b.send({type:'join',code:wa.code,name:'Amigo',color:'#4361ee',acc:'laco'});
    const wb=await b.wait(m=>m.type==='welcome');
    const room2=await a.wait(m=>m.type==='room'&&m.players.length===2);
    ok(room2.players.length===2,'2 jogadores no lobby da mesma sala');

    const c=cliente('C'); await c.open;
    c.send({type:'join',code:'ZZZZZZ',name:'Intruso'});
    const err=await c.wait(m=>m.type==='error');
    ok(!!err,'código errado é recusado: '+err.msg); c.ws.close();

    a.send({type:'start'});
    const cd=await b.wait(m=>m.type==='room'&&m.phase==='countdown');
    ok(cd.startAt>Date.now(),'contagem sincronizada pelo servidor (startAt futuro)');
    await a.wait(m=>m.type==='room'&&m.phase==='playing',6000);
    ok(true,'partida começou após a contagem');

    // A se move em passos válidos; B deve ver no snapshot
    for(let i=1;i<=8;i++){a.send({type:'state',pos:{x:0,y:1,z:4-i*0.8},rot:Math.PI,anim:'run',progress:i/20});await sleep(90);}
    const snap=await b.wait(m=>m.type==='snapshot'&&m.players.some(p=>p.id===wa.playerId&&p.pos.z<-1));
    ok(!!snap,'B vê a posição de A sincronizada (snapshot 15Hz)');

    // anti-teleporte: salto absurdo é corrigido
    a.msgs.length=0;
    a.send({type:'state',pos:{x:50,y:1,z:-100},rot:0,anim:'run',progress:0.9});
    const corr=await a.wait(m=>m.type==='correct');
    ok(Math.abs(corr.pos.z)<10,'anti-teleporte corrige posição impossível');

    // reconexão com token
    b.ws.close(); await sleep(400);
    const b2=cliente('B2'); await b2.open;
    b2.send({type:'rejoin',code:wa.code,playerId:wb.playerId,token:wb.token});
    const wr=await b2.wait(m=>m.type==='welcome'&&m.rejoined);
    ok(wr.playerId===wb.playerId,'reconexão com token restaura o mesmo jogador');

    // token errado recusado
    const d=cliente('D'); await d.open;
    d.send({type:'rejoin',code:wa.code,playerId:wb.playerId,token:'errado'});
    ok(!!(await d.wait(m=>m.type==='error')),'token de reconexão errado é recusado');
    d.ws.close(); a.ws.close(); b2.ws.close();
  }catch(e){console.error('❌ ERRO:',e.message);falhas++;}
  finally{srv.kill();}
  console.log(falhas?`\n${falhas} FALHA(S)`:'\nTODOS OS TESTES PASSARAM 🎉');
  process.exit(falhas?1:0);
})();
