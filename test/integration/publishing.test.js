const assert = require('node:assert/strict');
const net = require('node:net');
const {before,after,it} = require('node:test');
const {startApp,useTemporaryDatabase,waitUntil} = require('../helpers');
useTemporaryDatabase('publishing');
const keys=['SMTP_HOST','SMTP_PORT','SMTP_USER','SMTP_PASS','MAIL_FROM','PUBLIC_URL'];
const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
const messages=[];
let smtp,app,member;
function receive(socket) {
  socket.write('220 test.local ESMTP\r\n');
  let buffer='',data=false,body='';
  socket.on('data',chunk=>{
    buffer+=chunk;
    while(buffer.includes('\r\n')) {
      const end=buffer.indexOf('\r\n'); const line=buffer.slice(0,end);buffer=buffer.slice(end+2);
      if(data && line!=='.') {body+=line+'\r\n';continue;}
      if(data) {messages.push(body.replace(/=\r\n/g,''));body='';data=false;socket.write('250 accepted\r\n');continue;}
      if(line.startsWith('EHLO')) socket.write('250-test.local\r\n250 AUTH PLAIN LOGIN\r\n');
      else if(line.startsWith('AUTH')) socket.write('235 authenticated\r\n');
      else if(line==='DATA') {data=true;socket.write('354 send message\r\n');}
      else if(line==='QUIT') socket.end('221 bye\r\n');
      else socket.write('250 ok\r\n');
    }
  });
}
before(async()=>{
  smtp=net.createServer(receive);await new Promise(resolve=>smtp.listen(0,'127.0.0.1',resolve));
  Object.assign(process.env,{SMTP_HOST:'127.0.0.1',SMTP_PORT:String(smtp.address().port),SMTP_USER:'fixture',SMTP_PASS:'fixture',MAIL_FROM:'sender@checkpoint.test',PUBLIC_URL:'https://checkpoint.test'});
  app=await startApp();member=await app.client().signUp('Release Player','release@checkpoint.test');
});
after(async()=>{await app.close();await new Promise(resolve=>smtp.close(resolve));for(const k of keys){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}});
it('edits unique usernames, searches them, exports them and protects private profiles',async()=>{
  assert.match((await member.get('/profile')).body,/@test_[a-f0-9]+/);
  assert.equal((await member.post('/profile/edit',{name:'Release Player',username:'Release_Player',profilePublic:'on'})).status,302);
  assert.ok((await member.get('/profile')).body.includes('@release_player'));
  assert.equal(JSON.parse((await member.get('/account/export')).body).account.username,'release_player');
  assert.ok((await app.client().get('/members?q=release_player')).body.includes('Release Player'));
  const other=await app.client().signUp('Other Player','other@checkpoint.test');
  assert.equal((await other.post('/profile/edit',{name:'Other Player',username:'RELEASE_PLAYER'})).status,422);
  assert.equal((await other.post('/profile/edit',{name:'Other Player',username:'player_9999'})).status,422);
  assert.equal((await other.post('/profile/edit',{name:'Other Player',username:'bad name'})).status,422);
  await member.post('/profile/edit',{name:'Release Player',username:'release_player'});
  assert.ok(!(await app.client().get('/members?q=release_player')).body.includes('Release Player'));
});
it('delivers a reset through SMTP, accepts the link once and invalidates signed-in sessions',async()=>{
  const guest=app.client();
  assert.equal((await guest.post('/forgot-password',{email:'release@checkpoint.test'})).status,302);
  await waitUntil(()=>messages.length>=1);
  assert.match(messages[0],/Subject: Reset your Checkpoint password/);
  const token=messages[0].match(/https:\/\/checkpoint.test\/reset-password\/([a-zA-Z0-9_-]+)/)[1];
  assert.equal((await guest.get('/reset-password/'+token)).status,200);
  const result=await guest.post('/reset-password/'+token,{password:'UpdatedPass123',confirmPassword:'UpdatedPass123'});
  assert.equal(result.status,302);
  assert.equal((await guest.get('/reset-password/'+token)).status,404);
  assert.equal((await member.get('/account')).status,302);
  assert.equal((await app.client().post('/login',{email:'release@checkpoint.test',password:'UpdatedPass123'})).status,302);
  await waitUntil(()=>messages.length>=2);
  assert.match(messages[1],/Subject: Your Checkpoint password was changed/);
  assert.equal((await guest.get('/dev/mailbox')).status,404);
});
