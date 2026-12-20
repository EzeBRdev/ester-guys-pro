// Ester Guys Pro — servidor Node zero-dependência (HTTP + WebSocket RFC6455 manual)
// Uso: node server/server.js   (PORT=3000 padrão, escuta 0.0.0.0 p/ Wi-Fi)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const PORT = process.env.PORT || 3000;
const CLIENT = path.join(__dirname, '..', 'client');
const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const server = http.createServer((req,res)=>{
  let url = decodeURIComponent((req.url||'/').split('?')[0]);
  if(url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,jogo:'Ester Guys Pro',salas:rooms.size}));}
  if(url==='/') url='/index.html';
  const file = path.resolve(CLIENT, '.'+url);
  if(!file.startsWith(CLIENT)){res.writeHead(403);return res.end('proibido');}
  fs.readFile(file,(e,data)=>{
    if(e){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('não encontrado');}
    res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':url.includes('/vendor/')?'public,max-age=86400':'no-cache'});
    res.end(data);
  });
});

// ---------- WebSocket mínimo (texto, ping/pong, close, fragmentação simples) ----------
function acceptKey(key){return crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');}
function encodeFrame(str){
  const p=Buffer.from(str); let h;
  if(p.length<126){h=Buffer.alloc(2);h[1]=p.length;}
  else if(p.length<65536){h=Buffer.alloc(4);h[1]=126;h.writeUInt16BE(p.length,2);}
  else{h=Buffer.alloc(10);h[1]=127;h.writeBigUInt64BE(BigInt(p.length),2);}
  h[0]=0x81; return Buffer.concat([h,p]);
}
class Conn{
  constructor(sock){this.sock=sock;this.buf=Buffer.alloc(0);this.frags=[];this.alive=true;this.player=null;this.room=null;this.msgTimes=[];}
  send(obj){ if(this.alive && !this.sock.destroyed){ try{this.sock.write(encodeFrame(JSON.stringify(obj)));}catch(e){} } }
  feed(chunk){
    this.buf=Buffer.concat([this.buf,chunk]);
    while(true){
      if(this.buf.length<2) return;
      const b0=this.buf[0],b1=this.buf[1],fin=!!(b0&0x80),op=b0&0x0f,masked=!!(b1&0x80);
      let len=b1&0x7f,off=2;
      if(len===126){if(this.buf.length<4)return;len=this.buf.readUInt16BE(2);off=4;}
      else if(len===127){if(this.buf.length<10)return;len=Number(this.buf.readBigUInt64BE(2));off=10;}
      if(len>65536){this.close();return;}
      let mask=null;
      if(masked){if(this.buf.length<off+4)return;mask=this.buf.slice(off,off+4);off+=4;}
      if(this.buf.length<off+len) return;
      let payload=Buffer.from(this.buf.slice(off,off+len));
      this.buf=this.buf.slice(off+len);
      if(mask) for(let i=0;i<payload.length;i++) payload[i]^=mask[i%4];
      if(op===8){this.close();return;}
      if(op===9){ // ping -> pong
        const h=Buffer.alloc(2);h[0]=0x8a;h[1]=payload.length;
        if(!this.sock.destroyed) this.sock.write(Buffer.concat([h,payload])); continue;
      }
      if(op===10) continue;
      if(op===1||op===0){
        this.frags.push(payload);
        if(fin){const txt=Buffer.concat(this.frags).toString('utf8');this.frags=[];onMessage(this,txt);}
      }
    }
  }
  close(){ if(!this.alive)return; this.alive=false; try{this.sock.end();}catch(e){} onDisconnect(this); }
}

// ---------- Salas ----------
const rooms=new Map();
const CODE_CHARS='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem ambíguos
function newCode(){let c;do{c=Array.from({length:6},()=>CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join('');}while(rooms.has(c));return c;}
const cleanName=s=>String(s||'Jogador').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,16)||'Jogador';
const MAPS=['corrida','montanha','arena','ponte','tropical','extrema'];
const MODES=['corrida','sobrevivencia','eliminacao','treino'];
function pubPlayer(p){return{id:p.id,name:p.name,color:p.color,acc:p.acc,connected:p.connected,finished:p.finished,place:p.place,eliminated:p.eliminated,progress:p.progress||0,pos:p.pos,rot:p.rot,anim:p.anim};}
function roomState(r){return{type:'room',code:r.code,map:r.map,mode:r.mode,phase:r.phase,hostId:r.hostId,seed:r.seed,startAt:r.startAt,serverNow:Date.now(),players:[...r.players.values()].map(pubPlayer)};}
function broadcast(r,obj){for(const p of r.players.values()) if(p.conn) p.conn.send(obj);}
function broadcastRoom(r){broadcast(r,roomState(r));}
function addPlayer(conn,room,data){
  const token=crypto.randomBytes(18).toString('hex');
  const p={id:crypto.randomBytes(6).toString('hex'),name:cleanName(data.name),
    color:typeof data.color==='string'?data.color.slice(0,9):'#ff5d8f',
    acc:String(data.acc||'nenhum').slice(0,12),conn,connected:true,
    pos:{x:0,y:2,z:0},rot:0,anim:'idle',finished:false,place:0,eliminated:false,progress:0,
    tokenHash:crypto.createHash('sha256').update(token).digest('hex'),
    lastPos:null,lastT:0,disconnectAt:0};
  room.players.set(p.id,p); conn.player=p; conn.room=room;
  conn.send({type:'welcome',playerId:p.id,token,code:room.code});
  broadcastRoom(room); return p;
}
function finishCheck(room){
  const ps=[...room.players.values()];
  const active=ps.filter(p=>!p.finished&&!p.eliminated);
  if(room.phase==='playing' && ps.length && active.length===0){
    room.phase='finished';
    const ranking=ps.slice().sort((a,b)=>(a.place||99)-(b.place||99)).map(p=>({name:p.name,place:p.place||0,eliminated:p.eliminated,time:p.finishTime||0}));
    broadcast(room,{type:'result',ranking}); broadcastRoom(room);
  }
  if(room.phase==='playing' && room.mode==='sobrevivencia' && ps.length>1 && active.length===1){
    const w=active[0]; w.finished=true; w.place=1; w.finishTime=Date.now()-room.startAt; finishCheck(room);
  }
}
function onMessage(conn,txt){
  const now=Date.now();
  conn.msgTimes=conn.msgTimes.filter(t=>now-t<1000); conn.msgTimes.push(now);
  if(conn.msgTimes.length>40) return; // rate limit
  let m; try{m=JSON.parse(txt);}catch(e){return;}
  if(m.type==='ping'){conn.send({type:'pong',t:m.t,serverNow:now});return;}
  if(m.type==='create'){
    if(conn.room) return;
    const room={code:newCode(),map:MAPS.includes(m.map)?m.map:'corrida',mode:MODES.includes(m.mode)?m.mode:'corrida',
      phase:'lobby',hostId:null,players:new Map(),seed:crypto.randomInt(1e9),startAt:0,places:0,created:now};
    rooms.set(room.code,room);
    const p=addPlayer(conn,room,m); room.hostId=p.id; broadcastRoom(room); return;
  }
  if(m.type==='join'){
    if(conn.room) return;
    const room=rooms.get(String(m.code||'').toUpperCase().trim());
    if(!room) return conn.send({type:'error',msg:'Sala não encontrada. Confira o código.'});
    if(room.players.size>=12) return conn.send({type:'error',msg:'Sala cheia (12 jogadores).'});
    if(room.phase==='playing'||room.phase==='countdown') return conn.send({type:'error',msg:'A partida já começou. Espere terminar.'});
    addPlayer(conn,room,m); return;
  }
  if(m.type==='rejoin'){
    const room=rooms.get(String(m.code||'').toUpperCase().trim());
    if(!room) return conn.send({type:'error',msg:'Sala não existe mais.'});
    const hash=crypto.createHash('sha256').update(String(m.token||'')).digest('hex');
    for(const p of room.players.values()){
      if(p.id===m.playerId && p.tokenHash===hash){
        p.conn=conn;p.connected=true;p.disconnectAt=0;conn.player=p;conn.room=room;
        conn.send({type:'welcome',playerId:p.id,token:m.token,code:room.code,rejoined:true});
        broadcastRoom(room); return;
      }
    }
    return conn.send({type:'error',msg:'Reconexão recusada (token inválido).'});
  }
  const room=conn.room, p=conn.player;
  if(!room||!p) return;
  if(m.type==='config' && room.hostId===p.id && room.phase!=='playing'){
    if(MAPS.includes(m.map)) room.map=m.map;
    if(MODES.includes(m.mode)) room.mode=m.mode;
    broadcastRoom(room); return;
  }
  if(m.type==='start' && room.hostId===p.id && (room.phase==='lobby'||room.phase==='finished')){
    room.phase='countdown'; room.places=0; room.seed=crypto.randomInt(1e9);
    room.startAt=now+3500;
    for(const q of room.players.values()){q.finished=false;q.place=0;q.eliminated=false;q.progress=0;q.finishTime=0;q.lastPos=null;q.pos={x:0,y:2,z:0};}
    broadcastRoom(room);
    setTimeout(()=>{ if(room.phase==='countdown'){room.phase='playing';broadcastRoom(room);} },3500);
    return;
  }
  if(m.type==='state' && room.phase==='playing' && !p.finished && !p.eliminated){
    const pos=m.pos||{};
    const x=+pos.x,y=+pos.y,z=+pos.z;
    if(![x,y,z].every(Number.isFinite)) return;
    if(Math.abs(x)>120||Math.abs(z)>400||y<-30||y>120) return; // limites do mundo
    // anti-teleporte: velocidade máxima ~16 u/s + tolerância de latência
    if(p.lastPos){
      const dt=Math.max(0.02,(now-p.lastT)/1000);
      const d=Math.hypot(x-p.lastPos.x,y-p.lastPos.y,z-p.lastPos.z);
      if(d>16*dt+2.5){ conn.send({type:'correct',pos:p.pos}); return; }
    }
    p.pos={x,y,z}; p.lastPos={x,y,z}; p.lastT=now;
    p.rot=+m.rot||0; p.anim=String(m.anim||'idle').slice(0,12);
    p.progress=Math.max(0,Math.min(1,+m.progress||0));
    return;
  }
  if(m.type==='finish' && room.phase==='playing' && !p.finished && !p.eliminated){
    // servidor só aceita chegada com progresso alto (cliente não inventa vitória do nada)
    if((p.progress||0)<0.85 && room.mode!=='sobrevivencia') return;
    p.finished=true; p.place=++room.places; p.finishTime=now-room.startAt; p.anim='celebrate';
    broadcast(room,{type:'classified',playerId:p.id,name:p.name,place:p.place,time:p.finishTime});
    broadcastRoom(room); finishCheck(room); return;
  }
  if(m.type==='eliminated' && room.phase==='playing' && !p.eliminated && !p.finished){
    p.eliminated=true; p.anim='fall';
    broadcast(room,{type:'eliminated',playerId:p.id,name:p.name});
    broadcastRoom(room); finishCheck(room); return;
  }
  if(m.type==='leave'){ onDisconnect(conn,true); conn.room=null; conn.player=null; }
}
function onDisconnect(conn,explicit){
  const room=conn.room,p=conn.player;
  if(!room||!p) return;
  p.connected=false; p.conn=null; p.disconnectAt=Date.now();
  if(explicit){ room.players.delete(p.id); if(room.hostId===p.id){const nxt=[...room.players.values()][0];room.hostId=nxt?nxt.id:null;} }
  if(room.players.size===0){rooms.delete(room.code);return;}
  broadcastRoom(room);
}
// snapshot 15 Hz + limpeza de desconectados (60s p/ reconectar) e salas vazias
setInterval(()=>{
  const now=Date.now();
  for(const room of [...rooms.values()]){
    for(const p of [...room.players.values()])
      if(!p.connected && p.disconnectAt && now-p.disconnectAt>60000) room.players.delete(p.id);
    if(room.players.size===0){rooms.delete(room.code);continue;}
    if(room.phase==='playing'||room.phase==='countdown')
      broadcast(room,{type:'snapshot',serverNow:now,startAt:room.startAt,seed:room.seed,phase:room.phase,players:[...room.players.values()].map(pubPlayer)});
  }
},67);

server.on('upgrade',(req,sock)=>{
  const key=req.headers['sec-websocket-key'];
  if(!key){sock.destroy();return;}
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+acceptKey(key)+'\r\n\r\n');
  const conn=new Conn(sock);
  sock.on('data',c=>conn.feed(c));
  sock.on('close',()=>conn.close());
  sock.on('error',()=>conn.close());
});
server.listen(PORT,'0.0.0.0',()=>{
  console.log('🎮 Ester Guys Pro rodando!');
  console.log('   Neste aparelho:  http://localhost:'+PORT);
  for(const ifs of Object.values(os.networkInterfaces()))
    for(const i of ifs||[]) if(i.family==='IPv4'&&!i.internal)
      console.log('   No Wi-Fi (celular/PC da mesma rede):  http://'+i.address+':'+PORT);
  console.log('   Crie uma sala no jogo e passe o código de 6 letras pros amigos.');
});
