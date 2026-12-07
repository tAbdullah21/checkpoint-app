const nodemailer = require('nodemailer');
function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.MAIL_FROM);
}
function smtpOptions() {
  if (!smtpConfigured()) throw new Error('Set SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM.');
  const port = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('SMTP_PORT is invalid.');
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(process.env.MAIL_FROM)) throw new Error('MAIL_FROM must be a sender email address.');
  return {
    host:process.env.SMTP_HOST, port, secure:port === 465,
    requireTLS:process.env.NODE_ENV !== 'test',
    auth:{user:process.env.SMTP_USER, pass:process.env.SMTP_PASS},
    connectionTimeout:10000, greetingTimeout:10000, socketTimeout:15000,
    logger:false, debug:false, disableFileAccess:true, disableUrlAccess:true,
  };
}
function smtpTransport() { return nodemailer.createTransport(smtpOptions()); }
module.exports = { smtpConfigured, smtpOptions, smtpTransport };
