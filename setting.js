'use strict';

/**
 * settings.js
 *
 * Backend validation module for the account settings form.
 * This module is PURE VALIDATION ONLY — it does not hash passwords,
 * hit the database, or send anything over the network. That keeps it
 * easy to unit test and prevents validation bugs from being entangled
 * with I/O/side-effect bugs.
 *
 * Usage:
 *   const { validateSettingsUpdate } = require('./settings');
 *   const result = validateSettingsUpdate(req.body);
 *   if (!result.valid) {
 *     return res.status(400).json({ errors: result.errors });
 *   }
 *   // result.data now contains cleaned, safe-to-use values
 */

// ---- Limits (also used as hard caps BEFORE regex is applied, to avoid
// feeding huge/adversarial strings into a regex engine — mitigates ReDoS) --
const LIMITS = {
  USERNAME_MIN: 3,
  USERNAME_MAX: 15,
  EMAIL_MAX: 254, // practical upper bound per RFC 5321/5322 discussions
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 128, // caps cost of downstream bcrypt/argon2 hashing
};

// Alphanumeric only, 3-15 chars. Anchored, bounded quantifier -> safe.
const USERNAME_REGEX = /^[a-zA-Z0-9]{3,15}$/;

// Deliberately NOT a "complete RFC 5322" pattern (those are notoriously
// slow/backtracking-prone and still let junk through). This is a
// practical, linear-time pattern: local-part, single @, domain with at
// least one dot, no consecutive dots, no leading/trailing dots.
// It also gets a hard length check up front (see LIMITS.EMAIL_MAX).
const EMAIL_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,63})@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,62})(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,62}))+$/;

// Password rules are checked individually (not as one giant regex) so
// error messages can be specific and so there's no single pattern with
// multiple lookaheads that could be abused for backtracking.
const PASSWORD_HAS_UPPER = /[A-Z]/;
const PASSWORD_HAS_DIGIT = /[0-9]/;

/**
 * Type/shape guard used before any string is passed to a regex.
 * Rejects non-strings, and rejects strings longer than `maxLen`
 * immediately (cheap check) so we never regex-test attacker-supplied
 * megabyte-sized strings.
 */
function isSafeString(value, maxLen) {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLen;
}

function validateUsername(username) {
  const errors = [];

  if (username === undefined || username === null) {
    errors.push('Username is required.');
    return errors;
  }

  if (typeof username !== 'string') {
    errors.push('Username must be a string.');
    return errors;
  }

  // Length guard before regex.
  if (username.length < LIMITS.USERNAME_MIN || username.length > LIMITS.USERNAME_MAX) {
    errors.push(
      `Username must be between ${LIMITS.USERNAME_MIN} and ${LIMITS.USERNAME_MAX} characters.`
    );
    return errors; // no point regex-testing an already-invalid length
  }

  if (!USERNAME_REGEX.test(username)) {
    errors.push('Username must contain only letters and numbers (no spaces or symbols).');
  }

  return errors;
}

function validateEmail(email) {
  const errors = [];

  if (email === undefined || email === null) {
    errors.push('Email is required.');
    return errors;
  }

  if (typeof email !== 'string') {
    errors.push('Email must be a string.');
    return errors;
  }

  const trimmed = email.trim();

  if (trimmed.length === 0) {
    errors.push('Email is required.');
    return errors;
  }

  // Hard length cap BEFORE regex — blocks pathological/huge input.
  if (!isSafeString(trimmed, LIMITS.EMAIL_MAX)) {
    errors.push(`Email must be ${LIMITS.EMAIL_MAX} characters or fewer.`);
    return errors;
  }

  if (!EMAIL_REGEX.test(trimmed)) {
    errors.push('Email format is invalid.');
  }

  return errors;
}

function validatePassword(password, { required = true } = {}) {
  const errors = [];

  if (password === undefined || password === null || password === '') {
    if (required) errors.push('Password is required.');
    return errors;
  }

  if (typeof password !== 'string') {
    errors.push('Password must be a string.');
    return errors;
  }

  // Length checks first — cheap, and caps cost/exposure before we run
  // further character-class regexes over the string.
  if (password.length < LIMITS.PASSWORD_MIN) {
    errors.push(`Password must be at least ${LIMITS.PASSWORD_MIN} characters long.`);
  }
  if (password.length > LIMITS.PASSWORD_MAX) {
    errors.push(`Password must be ${LIMITS.PASSWORD_MAX} characters or fewer.`);
    return errors; // don't keep validating an oversized string
  }

  if (!PASSWORD_HAS_UPPER.test(password)) {
    errors.push('Password must contain at least one uppercase letter.');
  }
  if (!PASSWORD_HAS_DIGIT.test(password)) {
    errors.push('Password must contain at least one number.');
  }

  return errors;
}

/**
 * Validates a full settings-update payload.
 *
 * @param {*} input - raw request body (untrusted)
 * @param {Object} [options]
 * @param {boolean} [options.passwordRequired=true] - if true, missing
 *   password is itself an error (mandatory password change flow). Set
 *   to false if you want to support "leave blank to keep current password".
 * @returns {{ valid: boolean, errors: Object<string,string[]>, data: Object }}
 */
function validateSettingsUpdate(input, options = {}) {
  const { passwordRequired = true } = options;
  const errors = {};

  // Guard against non-object payloads (null, arrays, strings, numbers,
  // or JSON bodies that never got parsed into an object).
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return {
      valid: false,
      errors: { _payload: ['Request body must be a JSON object.'] },
      data: null,
    };
  }

  // Defensive copy that only pulls the specific keys we expect, and
  // ignores/discards anything else in the payload. This is important:
  // it prevents prototype-pollution-style keys (e.g. "__proto__",
  // "constructor") or unexpected extra fields from ever being read or
  // passed downstream. We never do input[key] assignment onto objects
  // built from user keys, and we never merge input directly into
  // another object.
  const username = input.username;
  const email = input.email;
  const password = input.password;

  const usernameErrors = validateUsername(username);
  if (usernameErrors.length) errors.username = usernameErrors;

  const emailErrors = validateEmail(email);
  if (emailErrors.length) errors.email = emailErrors;

  const passwordErrors = validatePassword(password, { required: passwordRequired });
  if (passwordErrors.length) errors.password = passwordErrors;

  const valid = Object.keys(errors).length === 0;

  return {
    valid,
    errors,
    // Only populate `data` when fully valid, so callers can't
    // accidentally use partially-validated fields.
    data: valid
      ? {
          username: username,
          email: email.trim().toLowerCase(),
          password: password, // caller is responsible for hashing this;
                               // never log, echo, or store in plaintext
        }
      : null,
  };
}

module.exports = {
  validateSettingsUpdate,
  validateUsername,
  validateEmail,
  validatePassword,
  LIMITS,
};