/**
 * GENZ FITNESS – Backend Server (Node.js + Express)
 * ===================================================
 * Handles: Contact form, Payment initiation, Customer reports,
 * Social media redirects, WhatsApp routing, AI chat logging,
 * Analytics tracking, Static files, Email notifications
 *
 * Usage:
 *   npm install
 *   node server.js
 *
 * Set environment variables in .env before running.
 */

require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const path       = require('path');
const fs         = require('fs');
const nodemailer = require('nodemailer');
const rateLimit  = require('express-rate-limit');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────
const CONFIG = {
  gymName     : 'GENZ FITNESS',
  phone       : '918122229652',
  whatsappNum : '918122229652',
  upiId       : 'caregenzgroup@indianbk',
  instagramURL: 'https://share.google/E6brw45lUHEnXM1V8',
  facebookURL : 'https://share.google/QxzTiIGDrClZSEADL',
  justdialURL : 'https://www.justdial.com/Sivakasi/Gen-z-fitness-and-recreation-adult-club/9999P4562-4562-250114130725-M1V2_BZDET',

  // Admin emails (reports go to both)
  adminEmails : [
    process.env.ADMIN_EMAIL_1 || 'genzrecreations@gmail.com',
    process.env.ADMIN_EMAIL_2 || 'Genzfitness@45567',
  ],

  // SMTP (Gmail App Password)
  smtpHost : process.env.SMTP_HOST || 'smtp.gmail.com',
  smtpPort : process.env.SMTP_PORT || 587,
  smtpUser : process.env.SMTP_USER || 'genzrecreations@gmail.com',
  smtpPass : process.env.SMTP_PASS || 'your_app_password_here',

  // Plans config
  plans: {
    'Junior Monthly Plan (≤23 yrs)' : { price: 500,   duration: 'Monthly'  },
    'Adult Monthly Plan (>23 yrs)'  : { price: 1000,  duration: 'Monthly'  },
    'Junior Annual Plan (≤23 yrs)'  : { price: 5000,  duration: 'Yearly'   },
    'Adult Annual Plan (>23 yrs)'   : { price: 10000, duration: 'Yearly'   },
    'Personal Training with Raja Sir': { price: 5000,  duration: 'Monthly'  },
  },
};

// ─────────────────────────────────────────
// MIDDLEWARE
// ─────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests. Please try again later.' }
});
app.use('/api/', apiLimiter);

// ─────────────────────────────────────────
// JSON STORE FILES
// ─────────────────────────────────────────
const ANALYTICS_FILE  = path.join(__dirname, 'analytics.json');
const ENQUIRIES_FILE  = path.join(__dirname, 'enquiries.json');
const PAYMENTS_FILE   = path.join(__dirname, 'payments.json');
const AI_CHATS_FILE   = path.join(__dirname, 'ai_chats.json');

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return fallback; }
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// ─────────────────────────────────────────
// EMAIL TRANSPORTER
// ─────────────────────────────────────────
const transporter = nodemailer.createTransport({
  host   : CONFIG.smtpHost,
  port   : CONFIG.smtpPort,
  secure : false,
  auth   : { user: CONFIG.smtpUser, pass: CONFIG.smtpPass },
});

/**
 * Send email to both admin addresses
 */
async function sendAdminEmail(subject, htmlBody) {
  for (const to of CONFIG.adminEmails) {
    try {
      await transporter.sendMail({
        from   : `"${CONFIG.gymName} Website" <${CONFIG.smtpUser}>`,
        to,
        subject,
        html   : htmlBody,
      });
    } catch (err) {
      console.warn(`Email to ${to} failed:`, err.message);
    }
  }
}

function emailCard(rows) {
  const rowsHtml = rows.map(([label, value]) => `
    <tr>
      <td style="padding:12px 16px;border:1px solid #eee;font-weight:600;background:#f9f9f9;white-space:nowrap">${label}</td>
      <td style="padding:12px 16px;border:1px solid #eee">${value || '—'}</td>
    </tr>`).join('');
  return `<table style="width:100%;border-collapse:collapse;font-family:sans-serif;font-size:14px">${rowsHtml}</table>`;
}

function emailWrapper(title, content) {
  return `
    <div style="font-family:sans-serif;max-width:600px;margin:auto">
      <div style="background:#0a0a0a;padding:24px 28px;border-bottom:3px solid #e50914">
        <h2 style="margin:0;color:#e50914;font-size:22px;letter-spacing:2px">💪 GENZ FITNESS</h2>
        <p style="margin:6px 0 0;color:#888;font-size:13px">Sivakasi's Premier Gym & Recreation Club</p>
      </div>
      <div style="padding:24px 28px;background:#fff">
        <h3 style="color:#e50914;margin:0 0 20px">${title}</h3>
        ${content}
      </div>
      <div style="background:#f5f5f5;padding:16px 28px;font-size:12px;color:#888;text-align:center">
        GENZ FITNESS · Opp. Mahindra Showroom, Thiruthangal Road, Sivakasi – 626 130<br/>
        📞 +91 81222 29652 · genzrecreations@gmail.com
      </div>
    </div>`;
}

// ─────────────────────────────────────────
// ROUTES
// ─────────────────────────────────────────

/** GET / */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ─── Contact Form ─────────────────────────
/**
 * POST /api/contact
 * Body: { name, phone, email, age, plan, message }
 */
app.post('/api/contact', async (req, res) => {
  const { name, phone, email, age, plan, message } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ success: false, error: 'Name and phone are required.' });
  }

  const enquiry = {
    id       : Date.now(),
    name, phone,
    email    : email || '—',
    age      : age || '—',
    plan     : plan || '—',
    message  : message || '—',
    timestamp: new Date().toISOString(),
    ip       : req.ip,
  };

  const enquiries = readJSON(ENQUIRIES_FILE, []);
  enquiries.push(enquiry);
  writeJSON(ENQUIRIES_FILE, enquiries);
  console.log(`📩 New enquiry: ${name} (${phone})`);

  // Customer report email
  const html = emailWrapper(
    `📩 New Enquiry – ${name}`,
    emailCard([
      ['Name', name],
      ['Phone', phone],
      ['Email', email || '—'],
      ['Age', age || '—'],
      ['Plan Interest', plan || '—'],
      ['Message', message || '—'],
      ['Time', new Date().toLocaleString('en-IN')],
    ]) + `
    <div style="margin-top:20px">
      <a href="https://wa.me/${CONFIG.whatsappNum}?text=Hi+${encodeURIComponent(name)},+we+saw+your+enquiry+on+GENZ+FITNESS+website!+How+can+we+help?"
         style="background:#25D366;color:#fff;padding:12px 24px;text-decoration:none;border-radius:4px;font-weight:bold;display:inline-block">
        💬 Reply on WhatsApp
      </a>
      <a href="tel:+91${phone.replace(/\D/g,'')}"
         style="background:#e50914;color:#fff;padding:12px 24px;text-decoration:none;border-radius:4px;font-weight:bold;display:inline-block;margin-left:12px">
        📞 Call Now
      </a>
    </div>`
  );

  sendAdminEmail(`🏋️ New Enquiry – ${name} | ${CONFIG.gymName}`, html).catch(() => {});

  res.json({ success: true, message: 'Enquiry received! We will contact you soon.' });
});

// ─── Payment Initiation ───────────────────
/**
 * POST /api/payment/initiate
 * Logs payment intent and sends customer report email
 * Body: { name, phone, email, plan, amount }
 */
app.post('/api/payment/initiate', async (req, res) => {
  const { name, phone, email, plan, amount, timestamp } = req.body;
  if (!name || !phone || !plan || !amount) {
    return res.status(400).json({ success: false, error: 'Missing required fields.' });
  }

  const payment = {
    id       : Date.now(),
    name, phone, email: email || '—', plan, amount,
    upiId    : CONFIG.upiId,
    status   : 'initiated',  // awaiting confirmation
    timestamp: timestamp || new Date().toISOString(),
    ip       : req.ip,
  };

  const payments = readJSON(PAYMENTS_FILE, []);
  payments.push(payment);
  writeJSON(PAYMENTS_FILE, payments);
  console.log(`💳 Payment initiated: ${name} – ${plan} – ₹${amount}`);

  // Customer report email
  const html = emailWrapper(
    `💳 Payment Initiated – ${name}`,
    emailCard([
      ['Customer Name', name],
      ['Phone', phone],
      ['Email', email || '—'],
      ['Plan Selected', plan],
      ['Amount', `₹${amount}`],
      ['UPI ID', CONFIG.upiId],
      ['Status', '⏳ Awaiting Payment Confirmation'],
      ['Time', new Date().toLocaleString('en-IN')],
    ]) + `
    <div style="margin-top:16px;padding:16px;background:#fff8f8;border:1px solid #e50914;border-radius:4px;font-size:13px">
      <strong>📌 Action Required:</strong> Customer has initiated GPay payment to <strong>${CONFIG.upiId}</strong>. 
      Ask them to send payment screenshot on WhatsApp to confirm membership activation.
    </div>
    <div style="margin-top:16px">
      <a href="https://wa.me/${CONFIG.whatsappNum}?text=Hi+${encodeURIComponent(name)},+we+received+your+payment+request+for+${encodeURIComponent(plan)}.+Please+share+your+payment+screenshot+to+activate+your+membership!"
         style="background:#25D366;color:#fff;padding:12px 24px;text-decoration:none;border-radius:4px;font-weight:bold;display:inline-block">
        💬 Follow Up on WhatsApp
      </a>
    </div>`
  );

  sendAdminEmail(`💳 Payment Initiated – ${name} | ₹${amount} | ${plan}`, html).catch(() => {});

  res.json({ success: true, message: 'Payment initiation logged.', upiId: CONFIG.upiId });
});

/**
 * POST /api/payment/confirm
 * Mark a payment as confirmed (admin use)
 * Body: { paymentId, status }
 */
app.post('/api/payment/confirm', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (token !== (process.env.ADMIN_TOKEN || 'genz_admin_2025')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { paymentId, status } = req.body;
  const payments = readJSON(PAYMENTS_FILE, []);
  const idx = payments.findIndex(p => p.id === parseInt(paymentId));
  if (idx === -1) return res.status(404).json({ error: 'Payment not found.' });
  payments[idx].status = status || 'confirmed';
  payments[idx].confirmedAt = new Date().toISOString();
  writeJSON(PAYMENTS_FILE, payments);
  res.json({ success: true, payment: payments[idx] });
});

// ─── Customer Report ─────────────────────
/**
 * POST /api/customer-report
 * Sends a general customer report email
 * Body: { name, phone, email, plan, amount, action }
 */
app.post('/api/customer-report', async (req, res) => {
  const { name, phone, email, plan, amount, action } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Name is required.' });

  const html = emailWrapper(
    `📊 Customer Report – ${action || 'Action'}`,
    emailCard([
      ['Customer', name],
      ['Phone', phone || '—'],
      ['Email', email || '—'],
      ['Plan', plan || '—'],
      ['Amount', amount ? `₹${amount}` : '—'],
      ['Action', action || '—'],
      ['Time', new Date().toLocaleString('en-IN')],
    ])
  );

  sendAdminEmail(`📊 Customer Report | ${name} | ${action || 'Action'}`, html).catch(() => {});
  res.json({ success: true });
});

// ─── AI Chat Logging ──────────────────────
/**
 * POST /api/ai-chat
 * Logs AI assistant chat queries
 */
app.post('/api/ai-chat', (req, res) => {
  const { question, timestamp } = req.body;
  const chats = readJSON(AI_CHATS_FILE, []);
  chats.push({ id: Date.now(), question, timestamp: timestamp || new Date().toISOString(), ip: req.ip });
  writeJSON(AI_CHATS_FILE, chats);
  res.json({ success: true });
});

// ─── WhatsApp Chat Tracking ───────────────
/**
 * POST /api/whatsapp/chat
 * Logs WhatsApp chatbot message
 */
app.post('/api/whatsapp/chat', (req, res) => {
  const { message, topic } = req.body;
  trackClick('whatsapp_chat');
  console.log(`💬 WhatsApp chatbot: ${topic || message}`);
  res.json({ success: true });
});

// ─── Social Redirect Routes ───────────────
app.get('/social/instagram', (req, res) => { trackClick('instagram'); res.redirect(302, CONFIG.instagramURL); });
app.get('/social/facebook',  (req, res) => { trackClick('facebook');  res.redirect(302, CONFIG.facebookURL);  });
app.get('/social/justdial',  (req, res) => { trackClick('justdial');  res.redirect(302, CONFIG.justdialURL);  });
app.get('/social/whatsapp',  (req, res) => {
  const msg = req.query.msg || 'Hi! I want to know more about GENZ FITNESS membership plans!';
  trackClick('whatsapp');
  res.redirect(302, `https://wa.me/${CONFIG.whatsappNum}?text=${encodeURIComponent(msg)}`);
});

// ─── Analytics Tracking ───────────────────
app.post('/api/social/track',   (req, res) => { const { platform } = req.body; if (platform) trackClick(platform); res.json({ success: true }); });
app.post('/api/whatsapp/track', (req, res) => { trackClick('whatsapp'); res.json({ success: true }); });

// ─── Admin APIs ───────────────────────────
function adminAuth(req, res) {
  const token = req.headers['x-admin-token'];
  if (token !== (process.env.ADMIN_TOKEN || 'genz_admin_2025')) {
    res.status(401).json({ error: 'Unauthorized' }); return false;
  }
  return true;
}

/** GET /api/analytics */
app.get('/api/analytics', (req, res) => {
  if (!adminAuth(req, res)) return;
  res.json({
    analytics     : readJSON(ANALYTICS_FILE, { clicks: {} }),
    totalEnquiries: readJSON(ENQUIRIES_FILE, []).length,
    totalPayments : readJSON(PAYMENTS_FILE, []).length,
    totalAiChats  : readJSON(AI_CHATS_FILE, []).length,
  });
});

/** GET /api/enquiries */
app.get('/api/enquiries', (req, res) => {
  if (!adminAuth(req, res)) return;
  res.json(readJSON(ENQUIRIES_FILE, []));
});

/** GET /api/payments */
app.get('/api/payments', (req, res) => {
  if (!adminAuth(req, res)) return;
  res.json(readJSON(PAYMENTS_FILE, []));
});

/** GET /api/ai-chats */
app.get('/api/ai-chats', (req, res) => {
  if (!adminAuth(req, res)) return;
  res.json(readJSON(AI_CHATS_FILE, []));
});

// ─── Plans Info (public) ──────────────────
/** GET /api/plans */
app.get('/api/plans', (req, res) => {
  res.json({
    plans: [
      { id: 'junior_monthly', name: 'Junior Monthly', age: '23 & below', price: 500, duration: 'month' },
      { id: 'adult_monthly',  name: 'Adult Monthly',  age: 'above 23',   price: 1000, duration: 'month' },
      { id: 'junior_annual',  name: 'Junior Annual',  age: '23 & below', price: 5000, duration: 'year' },
      { id: 'adult_annual',   name: 'Adult Annual',   age: 'above 23',   price: 10000, duration: 'year' },
      { id: 'personal',       name: 'Personal Training', age: 'all ages', price: 5000, duration: 'month' },
    ],
    upiId: CONFIG.upiId,
  });
});

// ─── Gym Info (public) ────────────────────
/** GET /api/info */
app.get('/api/info', (req, res) => {
  res.json({
    name    : CONFIG.gymName,
    phone   : CONFIG.phone,
    whatsapp: CONFIG.whatsappNum,
    timings : '2AM to 11PM daily',
    address : 'Opp. Mahindra Showroom, Thiruthangal Road, Sivakasi – 626 130',
    facilities: ['Chess', 'Volleyball', 'Hot Bath', 'Diet Plan', 'Bathing & Toilet Facility'],
    social  : { instagram: CONFIG.instagramURL, facebook: CONFIG.facebookURL },
  });
});

// ─── Helper ───────────────────────────────
function trackClick(platform) {
  const data = readJSON(ANALYTICS_FILE, { clicks: {}, lastUpdated: '' });
  data.clicks[platform] = (data.clicks[platform] || 0) + 1;
  data.lastUpdated = new Date().toISOString();
  writeJSON(ANALYTICS_FILE, data);
  console.log(`📊 Click: ${platform}`);
}

// ─── 404 ──────────────────────────────────
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'index.html'));
});

// ─── Start ────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🏋️  GENZ FITNESS Backend running → http://localhost:${PORT}`);
  console.log(`💳  Payments   : POST /api/payment/initiate`);
  console.log(`📩  Contact    : POST /api/contact`);
  console.log(`🤖  AI Chat    : POST /api/ai-chat`);
  console.log(`💬  WA Chat    : POST /api/whatsapp/chat`);
  console.log(`📊  Analytics  : GET  /api/analytics  (x-admin-token header)`);
  console.log(`📋  Enquiries  : GET  /api/enquiries   (x-admin-token header)`);
  console.log(`💰  Payments   : GET  /api/payments    (x-admin-token header)`);
  console.log(`🔗  Redirects  : /social/instagram | /social/facebook | /social/whatsapp\n`);
});
