const assert = require('node:assert/strict');
const {before,after,beforeEach,it} = require('node:test');
const {useTemporaryDatabase,startApp} = require('../helpers');
useTemporaryDatabase('registration-username');
let app;
const form = (email, username) => ({name:'Username Tester',email,username,password:'Checkpoint123',confirmPassword:'Checkpoint123'});
before(async()=>{app=await startApp();});
after(()=>app.close());
beforeEach(()=>require('../../lib/security').registerLimiter.clear());
it('offers a labelled required username and saves the chosen lowercase handle',async()=>{
 const user=app.client();const page=await user.get('/register');
 assert.match(page.body,/<label for="username">Username<\/label>/);
 assert.match(page.body,/<input id="username"[^>]+required>/);
 assert.equal((await user.post('/register',form('handle@checkpoint.test','  Game_Fan  '))).status,302);
 assert.ok((await user.get('/profile')).body.includes('@game_fan'));
 assert.equal(JSON.parse((await user.get('/account/export')).body).account.username,'game_fan');
});
it('rejects missing, malformed and reserved usernames on the server',async()=>{
 const noUsername=form('missing@checkpoint.test','unused');delete noUsername.username;
 assert.equal((await app.client().request('/register',{method:'POST',form:noUsername})).status,422);
 for(const username of ['ab','bad name','player_900','admin','a'.repeat(25)]) {
  require('../../lib/security').registerLimiter.clear();
  const response=await app.client().post('/register',form('invalid@checkpoint.test',username));
  assert.equal(response.status,422,username);
 }
});
it('rejects case-insensitive duplicates and preserves other entered fields',async()=>{
 const response=await app.client().post('/register',form('duplicate@checkpoint.test','GAME_FAN'));
 assert.equal(response.status,422);assert.ok(response.body.includes('That username is already taken.'));
 assert.ok(response.body.includes('value="game_fan"'));assert.ok(response.body.includes('value="duplicate@checkpoint.test"'));
});
it('allows only one simultaneous claim and gives the other a friendly validation error',async()=>{
 const responses=await Promise.all(['race1','race2'].map(name=>app.client().post('/register',form(name+'@checkpoint.test','race_handle'))));
 assert.deepEqual(responses.map(r=>r.status).sort(),[302,422]);
 assert.ok(responses.find(r=>r.status===422).body.includes('That username is already taken.'));
});
