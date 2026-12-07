# Publishing Checkpoint 1.2

## 1. Install and preserve the database

Use the private ZIP locally to keep the existing users. Upload only the GitHub ZIP to your repository. If people have used an older running copy since this ZIP was created, stop that copy and back up its latest database. Transfer that latest database to the new app instead of overwriting it with this snapshot. Startup adds usernames without changing existing passwords or library/rating records.

From the extracted project folder:

```bash
npm ci
npm run setup
npm start
```

Existing users retain their usernames. Accounts migrated from before 1.1 receive unique player_ID usernames; new users choose a username when registering. They can change them in Edit profile. The username is separate from their display name and private email. Usernames use 3–24 letters, numbers or underscores, start with a letter and are stored lowercase. Reserved administrative names and the player_ namespace cannot be claimed. Private profiles stay excluded from public search.

## 2. Configure real email

Create SMTP credentials with your email provider and verify the sender address/domain as the provider requires. Use an SMTP-specific credential or app password when required by your provider. Put the values in the host's private environment settings or your local configuration, never in GitHub:

```dotenv
SMTP_HOST=smtp.your-provider.example
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-credential
MAIL_FROM=verified-sender@your-domain.example
PUBLIC_URL=https://your-checkpoint-domain.example
```

Port 587 requires STARTTLS; port 465 uses TLS immediately. Certificate validation stays enabled. The app sends plain-text recovery and password-change notifications. It never logs SMTP credentials, reset links or recipient addresses on delivery failure. Failed delivery produces a generic operational warning; after fixing the provider issue, request a new reset link. Delivery is asynchronous and is not a persistent retry queue. A process interrupted during a send can require a new request.

Without email settings, local development uses the private test mailbox. Production disables that mailbox and reports password recovery temporarily unavailable instead of claiming an email was sent. When SMTP is configured, the mailbox is disabled even locally.

## 3. Configure hosting

Use a Node.js 24+/Python 3.10+ host with persistent writable storage and HTTPS. Set NODE_ENV=production, a strong SESSION_SECRET, the public HTTPS PUBLIC_URL and DATABASE_PATH to your persistent database file. Set TRUST_PROXY=1 only behind one trusted HTTPS reverse proxy. Use one application instance with SQLite. Keep the database outside the public web root and Git repository. The included Dockerfile is an optional deployment method.

Run before publishing:

```bash
npm run preflight
npm run verify
```

Preflight tests SMTP connectivity/authentication without sending an email. It does not establish sender authorization or inbox delivery. After deployment, request a password reset for an account you own, check the inbox/spam folder, use the link and confirm the old password stops working. Requesting another link invalidates the previous one. Links expire after 30 minutes and work once. A successful reset signs out every device.

## 4. Acceptance and operations

Verify health, registration, sign-in, ratings, library movement, recommendations, profile editing, privacy, follows, reviews and moderation on the actual HTTPS website. Check two laptops and mobile widths. Choose an existing moderator using the admin command. Set up backups to separate private storage and test restoration. Complete the 30-minute acceptance workload and real-participant recommendation study in the SRS checklist.

The code and local tests do not provision a hosting account, sender domain or SMTP subscription. Your host and provider must allow outbound SMTP. Do not publish until a real reset message reaches your own inbox successfully.

SMTP configuration reference: https://nodemailer.com/smtp
