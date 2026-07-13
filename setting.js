const express = require('express');

const app = express();
app.use(express.urlencoded({ extended: true })); 
app.use(express.static('public'));

let settings = {
  displayName: 'Jordan',
  email: 'jordan@example.com',
  timezone: 'UTC',
  notifications: 'weekly',
};

const TIMEZONES = ['UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Karachi'];
const NOTIFICATION_OPTIONS = ['off', 'daily', 'weekly', 'monthly'];

function validateSettings(input) {
  const errors = {};
  const clean = {};

  // displayName: required, 2-50 chars
  const displayName = (input.displayName || '').trim();
  if (!displayName) {
    errors.displayName = 'Display name is required.';
  } else if (displayName.length < 2 || displayName.length > 50) {
    errors.displayName = 'Display name must be between 2 and 50 characters.';
  } else {
    clean.displayName = displayName;
  }

  const email = (input.email || '').trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) {
    errors.email = 'Email is required.';
  } else if (!emailRegex.test(email)) {
    errors.email = 'Please enter a valid email address.';
  } else {
    clean.email = email;
  }

  
  const timezone = input.timezone;
  if (!TIMEZONES.includes(timezone)) {
    errors.timezone = 'Please select a valid timezone.';
  } else {
    clean.timezone = timezone;
  }

  
  const notifications = input.notifications;
  if (!NOTIFICATION_OPTIONS.includes(notifications)) {
    errors.notifications = 'Please select a valid notification frequency.';
  } else {
    clean.notifications = notifications;
  }

  return { errors, clean, isValid: Object.keys(errors).length === 0 };
}

function renderForm({ values, errors = {}, message = '' }) {
  const field = (name, label, type = 'text') => `
    <label for="${name}">${label}</label>
    <input
      id="${name}"
      name="${name}"
      type="${type}"
      value="${(values[name] || '').replace(/"/g, '&quot;')}"
      class="${errors[name] ? 'invalid' : ''}"
    />
    ${errors[name] ? `<p class="error">${errors[name]}</p>` : ''}
  `;

  const select = (name, label, options) => `
    <label for="${name}">${label}</label>
    <select id="${name}" name="${name}" class="${errors[name] ? 'invalid' : ''}">
      ${options
        .map((opt) => `<option value="${opt}" ${values[name] === opt ? 'selected' : ''}>${opt}</option>`)
        .join('')}
    </select>
    ${errors[name] ? `<p class="error">${errors[name]}</p>` : ''}
  `;

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Account Settings</title>
        <style>
          body { font-family: system-ui, sans-serif; max-width: 480px; margin: 40px auto; color: #1a1a1a; }
          label { display: block; margin-top: 16px; font-weight: 600; font-size: 14px; }
          input, select { width: 100%; padding: 8px; margin-top: 4px; font-size: 14px; box-sizing: border-box; border: 1px solid #ccc; border-radius: 4px; }
          input.invalid, select.invalid { border-color: #d33; }
          .error { color: #d33; font-size: 13px; margin: 4px 0 0; }
          .success { background: #e6f6e6; border: 1px solid #4caf50; padding: 12px; border-radius: 4px; margin-bottom: 16px; }
          button { margin-top: 24px; padding: 10px 20px; font-size: 14px; cursor: pointer; }
        </style>
      </head>
      <body>
        <h1>Account Settings</h1>
        ${message ? `<div class="success">${message}</div>` : ''}
        <form method="POST" action="/settings">
          ${field('displayName', 'Display Name')}
          ${field('email', 'Email', 'email')}
          ${select('timezone', 'Timezone', TIMEZONES)}
          ${select('notifications', 'Notification Frequency', NOTIFICATION_OPTIONS)}
          <button type="submit">Save Settings</button>
        </form>
      </body>
    </html>
  `;
}

app.get('/settings', (req, res) => {
  res.send(renderForm({ values: settings }));
});


app.post('/settings', (req, res) => {
  const { errors, clean, isValid } = validateSettings(req.body);

  if (!isValid) {
    return res.status(400).send(renderForm({ values: req.body, errors }));
  }

  settings = { ...settings, ...clean };
  res.send(renderForm({ values: settings, message: 'Settings saved successfully.' }));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Settings app running at http://localhost:${PORT}/settings`));