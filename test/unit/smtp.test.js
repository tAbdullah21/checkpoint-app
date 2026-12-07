const assert=require('node:assert/strict');
const {it,afterEach,mock}=require('node:test');
const nodemailer=require('nodemailer');
const {smtpOptions}=require('../../lib/smtp');
const {sendMail}=require('../../lib/mailer');
const keys=['SMTP_HOST','SMTP_PORT','SMTP_USER','SMTP_PASS','MAIL_FROM','NODE_ENV'];
const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
function configure(){Object.assign(process.env,{SMTP_HOST:'smtp.example.test',SMTP_PORT:'587',SMTP_USER:'user',SMTP_PASS:'SECRET-PASSWORD',MAIL_FROM:'sender@example.test',NODE_ENV:'production'});}
afterEach(()=>{mock.restoreAll();for(const k of keys){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}});
it('requires TLS and bounds SMTP timeouts without enabling debug logging',()=>{
 configure();let options=smtpOptions();assert.equal(options.requireTLS,true);assert.equal(options.secure,false);assert.equal(options.debug,false);assert.equal(options.socketTimeout,15000);
 process.env.SMTP_PORT='465';options=smtpOptions();assert.equal(options.secure,true);
 process.env.SMTP_PORT='bad';assert.throws(smtpOptions,/SMTP_PORT/);
});
it('contains delivery failures and never logs recipient, token or SMTP credentials',async()=>{
 configure();mock.method(nodemailer,'createTransport',()=>({sendMail:async()=>{throw new Error('SECRET-PASSWORD private@example.test TOKEN');}}));
 const warning=mock.method(console,'warn',()=>{});
 assert.equal(await sendMail({to:'private@example.test',subject:'Reset',text:'TOKEN'}),false);
 const logs=JSON.stringify(warning.mock.calls.map(c=>c.arguments));
 for(const secret of ['SECRET-PASSWORD','private@example.test','TOKEN']) assert.ok(!logs.includes(secret));
});
