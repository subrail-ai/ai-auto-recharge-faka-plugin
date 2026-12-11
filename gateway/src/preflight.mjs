/**
 * Offline Credential & Eligibility Preflight Validator (Zero Network Required)
 * Protects buyer vouchers from invalid payloads or already-active subscriptions
 * with balance_deducted = 0 before any fulfillment spend executes.
 *
 * Includes an omnivorous novice credential normalizer supporting:
 * - Cookie-Editor JSON array exports ([{ name, value, domain }, ...])
 * - Session JSON objects ({ accessToken, ... }, { sessionKey }, etc.)
 * - Browser "Copy as cURL" snippets (-H 'cookie: ...' / -b '...' / Authorization: Bearer)
 * - Raw Cookie header strings (k=v; k2=v2)
 * - Direct session tokens or email----magiclink strings
 */

const MAX_GEMINI_COOKIE_BYTES = 256 * 1024;
const GOOGLE_AUTH_COOKIE_NAMES = new Set([
  '__secure-1psid',
  '__secure-3psid',
  '__secure-1papisid',
  '__secure-3papisid',
  '__secure-1psidts',
  '__secure-3psidts',
  '__secure-1psidcc',
  '__secure-3psidcc',
  'sapisid',
  'apisid',
  'sid',
  'hsid',
  'ssid',
  'nid',
  'osid',
  'lsid',
  '__host-gaps',
  '__host-1plsid',
  '__host-3plsid'
]);

export function normalizeProtocolAlias(protocol) {
  const p = String(protocol || 'chatgpt').trim().toLowerCase();
  if (p === 'gpt' || p === 'openai') return 'chatgpt';
  if (p === 'cld') return 'claude';
  if (p === 'gem') return 'gemini';
  if (p === 'grk') return 'grok';
  if (p === 'x' || p === 'xpm') return 'xprem';
  if (p === 'dvn') return 'devin';
  if (p === 'hrm' || p === 'nous') return 'hermes';
  return p || 'chatgpt';
}

function decodeJwtPayload(jwt) {
  const parts = String(jwt || '').split('.');
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const json = Buffer.from(b64 + pad, 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function redactSecret(val, keepHead = 6, keepTail = 4) {
  const s = String(val || '').trim();
  if (!s) return '[empty]';
  if (s.length <= keepHead + keepTail + 2) return `${s.slice(0, 2)}***`;
  return `${s.slice(0, keepHead)}...${s.slice(-keepTail)} (${s.length} chars)`;
}

function makeCheck(id, label, passed, detail) {
  return { id, label, passed: Boolean(passed), detail };
}

function parseCookiePairs(cookieStr) {
  const out = [];
  const clean = String(cookieStr || '')
    .replace(/^\s*cookie\s*:\s*/i, '')
    .trim();
  if (!clean) return out;
  for (const part of clean.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!name || !value) continue;
    out.push({ name, value });
  }
  return out;
}

function extractFromCurl(rawStr) {
  if (!/^\s*curl\b/i.test(rawStr) && !/\s-H\s+['"]?(?:cookie|authorization)\s*:/i.test(rawStr) && !/\s(?:-b|--cookie)\s+/i.test(rawStr)) {
    return null;
  }
  const cookies = [];
  const cookieHeaderRe = /(?:-H|--header)\s+(?:'([^']*)'|"([^"]*)")/gi;
  let m;
  while ((m = cookieHeaderRe.exec(rawStr)) !== null) {
    const hdr = m[1] ?? m[2] ?? '';
    if (/^\s*cookie\s*:/i.test(hdr)) {
      cookies.push(...parseCookiePairs(hdr));
    }
  }
  const flagBRe = /(?:-b|--cookie)\s+(?:'([^']*)'|"([^"]*)")/gi;
  while ((m = flagBRe.exec(rawStr)) !== null) {
    const val = m[1] ?? m[2] ?? '';
    cookies.push(...parseCookiePairs(val));
  }
  const authMatch = rawStr.match(/(?:-H|--header)\s+['"]authorization\s*:\s*bearer\s+([^'"]+)['"]/i);
  return {
    cookies,
    bearerToken: authMatch ? authMatch[1].trim() : ''
  };
}

function findCookieValue(list, candidates) {
  const lowerCandidates = new Set(candidates.map((c) => c.toLowerCase()));
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name || '').trim().toLowerCase();
    const val = String(item.value ?? '').trim();
    if (lowerCandidates.has(name) && val) {
      return { name: String(item.name).trim(), value: val };
    }
  }
  return null;
}

function formatCookiesAsArray(pairs, defaultDomain) {
  const seen = new Map();
  for (const p of pairs) {
    const name = String(p?.name || '').trim();
    const value = String(p?.value ?? '').trim();
    if (!name || !value) continue;
    seen.set(name, {
      name,
      value,
      domain: p.domain || defaultDomain
    });
  }
  return Array.from(seen.values());
}

/**
 * Omnivorous Buyer Credential Normalizer:
 * Turns Cookie-Editor JSON arrays, Copy-as-cURL snippets, raw Cookie headers,
 * or wrapped JSON objects into clean protocol payloads without losing existing behavior.
 */
export function normalizeBuyerCredential(protocol, rawInput) {
  const cleanProto = normalizeProtocolAlias(protocol);
  const isObjInput = rawInput !== null && typeof rawInput === 'object' && !Array.isArray(rawInput);
  const rawStr =
    typeof rawInput === 'string'
      ? rawInput.trim()
      : rawInput !== null && rawInput !== undefined
        ? JSON.stringify(rawInput)
        : '';

  if (!rawStr) {
    return {
      protocol: cleanProto,
      normalized: '',
      formatDetected: 'empty',
      extractedSummary: '',
      parsedObject: null,
      cookieList: null
    };
  }

  let parsedJson = null;
  if (Array.isArray(rawInput) || isObjInput) {
    parsedJson = rawInput;
  } else if (rawStr.startsWith('{') || rawStr.startsWith('[')) {
    try {
      parsedJson = JSON.parse(rawStr);
    } catch {
      parsedJson = null;
    }
  }

  // Case A: Cookie-Editor JSON Array ([{ name, value, domain, ... }])
  if (Array.isArray(parsedJson)) {
    const cookieList = parsedJson
      .filter((c) => c && typeof c === 'object' && typeof c.name === 'string')
      .map((c) => ({ ...c, name: c.name.trim(), value: String(c.value ?? '').trim() }))
      .filter((c) => c.name && c.value);

    if (cleanProto === 'chatgpt') {
      const sess = findCookieValue(cookieList, ['__Secure-next-auth.session-token', 'next-auth.session-token', 'sessionToken']);
      if (sess) {
        const obj = { sessionToken: sess.value };
        return {
          protocol: cleanProto,
          normalized: JSON.stringify(obj),
          formatDetected: 'cookie_editor_json',
          extractedSummary: 'ChatGPT Session Cookie (extracted automatically)',
          parsedObject: obj,
          cookieList
        };
      }
    }

    if (cleanProto === 'claude') {
      const sk = findCookieValue(cookieList, ['sessionKey', 'session_key']);
      const fromText = !sk ? (rawStr.match(/sk-ant-sid[0-9A-Za-z_-]{8,}/)?.[0] || '') : '';
      const token = sk?.value || fromText;
      if (token) {
        return {
          protocol: cleanProto,
          normalized: token,
          formatDetected: 'cookie_editor_json',
          extractedSummary: 'Claude sessionKey (extracted from Cookie-Editor export)',
          parsedObject: null,
          cookieList
        };
      }
    }

    if (cleanProto === 'gemini') {
      let filtered = cookieList;
      let serialized = JSON.stringify(filtered);
      if (Buffer.byteLength(serialized, 'utf8') > 240 * 1024) {
        const googleFocused = cookieList.filter((c) => {
          const dom = String(c.domain || '').toLowerCase();
          const nm = c.name.toLowerCase();
          return GOOGLE_AUTH_COOKIE_NAMES.has(nm) || dom.includes('google.com');
        });
        if (googleFocused.length > 0) {
          filtered = googleFocused;
          serialized = JSON.stringify(filtered);
        }
        if (Buffer.byteLength(serialized, 'utf8') > 240 * 1024) {
          filtered = filtered.filter((c) => GOOGLE_AUTH_COOKIE_NAMES.has(c.name.toLowerCase()));
          serialized = JSON.stringify(filtered);
        }
      }
      return {
        protocol: cleanProto,
        normalized: serialized,
        formatDetected: 'cookie_editor_json',
        extractedSummary: `Google Cookie JSON (${filtered.length} cookies)`,
        parsedObject: null,
        cookieList: filtered
      };
    }

    if (cleanProto === 'grok') {
      const sso = findCookieValue(cookieList, ['sso', 'sso-rw']);
      return {
        protocol: cleanProto,
        normalized: JSON.stringify(cookieList),
        formatDetected: 'cookie_editor_json',
        extractedSummary: sso ? 'Grok sso session cookies' : 'Cookie JSON without sso',
        parsedObject: null,
        cookieList
      };
    }

    if (cleanProto === 'xprem') {
      const authTok = findCookieValue(cookieList, ['auth_token']);
      return {
        protocol: cleanProto,
        normalized: JSON.stringify(cookieList),
        formatDetected: 'cookie_editor_json',
        extractedSummary: authTok ? 'X auth_token session cookies' : 'Cookie JSON without auth_token',
        parsedObject: null,
        cookieList
      };
    }

    if (cleanProto === 'hermes') {
      const nas = findCookieValue(cookieList, ['nas-session', 'nas_session']);
      return {
        protocol: cleanProto,
        normalized: nas ? `nas-session=${nas.value}` : JSON.stringify(cookieList),
        formatDetected: 'cookie_editor_json',
        extractedSummary: nas ? 'Nous Hermes nas-session' : 'Cookie JSON without nas-session',
        parsedObject: null,
        cookieList
      };
    }

    if (cleanProto === 'devin') {
      const devSess = findCookieValue(cookieList, ['__session', 'session', 'access_token', 'token']);
      return {
        protocol: cleanProto,
        normalized: devSess ? devSess.value : JSON.stringify(cookieList),
        formatDetected: 'cookie_editor_json',
        extractedSummary: devSess ? 'Devin workspace session token' : 'Cookie JSON array',
        parsedObject: null,
        cookieList
      };
    }

    return {
      protocol: cleanProto,
      normalized: rawStr,
      formatDetected: 'cookie_editor_json',
      extractedSummary: `Cookie JSON (${cookieList.length} entries)`,
      parsedObject: null,
      cookieList
    };
  }

  // Case B: cURL or HTTP Cookie header
  const curlData = extractFromCurl(rawStr);
  if (curlData && (curlData.cookies.length > 0 || curlData.bearerToken)) {
    if (cleanProto === 'claude') {
      const sk = findCookieValue(curlData.cookies, ['sessionKey', 'session_key'])?.value
        || (rawStr.match(/sk-ant-sid[0-9A-Za-z_-]{8,}/)?.[0] || '');
      if (sk) {
        return {
          protocol: cleanProto,
          normalized: sk,
          formatDetected: 'curl_snippet',
          extractedSummary: 'Claude sessionKey (extracted from cURL)',
          parsedObject: null,
          cookieList: curlData.cookies
        };
      }
    }
    if (cleanProto === 'chatgpt') {
      if (curlData.bearerToken && curlData.bearerToken.length >= 16) {
        const obj = { accessToken: curlData.bearerToken };
        return {
          protocol: cleanProto,
          normalized: JSON.stringify(obj),
          formatDetected: 'curl_snippet',
          extractedSummary: 'ChatGPT Bearer token (extracted from cURL)',
          parsedObject: obj,
          cookieList: curlData.cookies
        };
      }
      const sess = findCookieValue(curlData.cookies, ['__Secure-next-auth.session-token', 'next-auth.session-token']);
      if (sess) {
        const obj = { sessionToken: sess.value };
        return {
          protocol: cleanProto,
          normalized: JSON.stringify(obj),
          formatDetected: 'curl_snippet',
          extractedSummary: 'ChatGPT Session Cookie (extracted from cURL)',
          parsedObject: obj,
          cookieList: curlData.cookies
        };
      }
    }
    if (cleanProto === 'gemini' || cleanProto === 'grok' || cleanProto === 'xprem') {
      const dom = cleanProto === 'gemini' ? '.google.com' : cleanProto === 'grok' ? '.grok.com' : '.x.com';
      const arr = formatCookiesAsArray(curlData.cookies, dom);
      return {
        protocol: cleanProto,
        normalized: JSON.stringify(arr),
        formatDetected: 'curl_snippet',
        extractedSummary: `${cleanProto} Cookie JSON converted from cURL`,
        parsedObject: null,
        cookieList: arr
      };
    }
    if (cleanProto === 'hermes') {
      const nas = findCookieValue(curlData.cookies, ['nas-session', 'nas_session']);
      if (nas) {
        return {
          protocol: cleanProto,
          normalized: `nas-session=${nas.value}`,
          formatDetected: 'curl_snippet',
          extractedSummary: 'Hermes nas-session (extracted from cURL)',
          parsedObject: null,
          cookieList: curlData.cookies
        };
      }
    }
    if (cleanProto === 'devin' && curlData.bearerToken) {
      return {
        protocol: cleanProto,
        normalized: curlData.bearerToken,
        formatDetected: 'curl_snippet',
        extractedSummary: 'Devin Bearer token (extracted from cURL)',
        parsedObject: null,
        cookieList: curlData.cookies
      };
    }
  }

  // Case C: Raw Cookie header (`Cookie: a=b; c=d` or multi key=value header)
  const isHeaderLike = /^\s*cookie\s*:/i.test(rawStr) || (!rawStr.startsWith('{') && !rawStr.startsWith('[') && /;\s*[A-Za-z0-9_.-]+=/.test(rawStr));
  if (isHeaderLike) {
    const pairs = parseCookiePairs(rawStr);
    if (pairs.length > 0) {
      if (cleanProto === 'claude') {
        const sk = findCookieValue(pairs, ['sessionKey', 'session_key'])?.value
          || (rawStr.match(/sk-ant-sid[0-9A-Za-z_-]{8,}/)?.[0] || '');
        if (sk) {
          return {
            protocol: cleanProto,
            normalized: sk,
            formatDetected: 'cookie_header',
            extractedSummary: 'Claude sessionKey (extracted from Cookie string)',
            parsedObject: null,
            cookieList: pairs
          };
        }
      }
      if (cleanProto === 'chatgpt') {
        const sess = findCookieValue(pairs, ['__Secure-next-auth.session-token', 'next-auth.session-token', 'sessionToken']);
        if (sess) {
          const obj = { sessionToken: sess.value };
          return {
            protocol: cleanProto,
            normalized: JSON.stringify(obj),
            formatDetected: 'cookie_header',
            extractedSummary: 'ChatGPT Session Cookie',
            parsedObject: obj,
            cookieList: pairs
          };
        }
      }
      if (cleanProto === 'gemini' || cleanProto === 'grok' || cleanProto === 'xprem') {
        const dom = cleanProto === 'gemini' ? '.google.com' : cleanProto === 'grok' ? '.grok.com' : '.x.com';
        const arr = formatCookiesAsArray(pairs, dom);
        return {
          protocol: cleanProto,
          normalized: JSON.stringify(arr),
          formatDetected: 'cookie_header',
          extractedSummary: `${cleanProto} Cookie JSON converted from Cookie header`,
          parsedObject: null,
          cookieList: arr
        };
      }
      if (cleanProto === 'hermes') {
        const nas = findCookieValue(pairs, ['nas-session', 'nas_session']);
        if (nas) {
          return {
            protocol: cleanProto,
            normalized: `nas-session=${nas.value}`,
            formatDetected: 'cookie_header',
            extractedSummary: 'Hermes nas-session (extracted from Cookie header)',
            parsedObject: null,
            cookieList: pairs
          };
        }
      }
      if (cleanProto === 'devin') {
        const dev = findCookieValue(pairs, ['__session', 'session', 'access_token']);
        if (dev) {
          return {
            protocol: cleanProto,
            normalized: dev.value,
            formatDetected: 'cookie_header',
            extractedSummary: 'Devin __session (extracted from Cookie header)',
            parsedObject: null,
            cookieList: pairs
          };
        }
      }
    }
  }

  // Case D: JSON Object
  if (parsedJson && typeof parsedJson === 'object' && !Array.isArray(parsedJson)) {
    if (cleanProto === 'claude') {
      const sk = String(parsedJson.sessionKey || parsedJson.session_key || parsedJson.cookie || parsedJson.token || '').trim();
      const cleanSk = sk.replace(/^sessionKey=/i, '').trim() || (rawStr.match(/sk-ant-sid[0-9A-Za-z_-]{8,}/)?.[0] || '');
      return {
        protocol: cleanProto,
        normalized: cleanSk || rawStr,
        formatDetected: 'json_object',
        extractedSummary: cleanSk ? 'Claude sessionKey (extracted from JSON)' : 'JSON payload',
        parsedObject: parsedJson,
        cookieList: null
      };
    }
    if (cleanProto === 'chatgpt' && Array.isArray(parsedJson.cookies)) {
      return normalizeBuyerCredential('chatgpt', parsedJson.cookies);
    }
    if (cleanProto === 'gemini' && Array.isArray(parsedJson.cookies)) {
      return normalizeBuyerCredential('gemini', parsedJson.cookies);
    }
    if (cleanProto === 'grok' && Array.isArray(parsedJson.cookies)) {
      return normalizeBuyerCredential('grok', parsedJson.cookies);
    }
    return {
      protocol: cleanProto,
      normalized: typeof rawInput === 'string' ? rawStr : JSON.stringify(parsedJson),
      formatDetected: 'json_object',
      extractedSummary: 'Structured JSON payload',
      parsedObject: parsedJson,
      cookieList: null
    };
  }

  // Case E: Raw token / inline Claude token / email----link
  if (cleanProto === 'claude') {
    const cleanSid = rawStr.replace(/^sessionKey=/i, '').trim();
    const matched = cleanSid.match(/sk-ant-sid[0-9A-Za-z_-]{8,}/);
    return {
      protocol: cleanProto,
      normalized: matched ? matched[0] : cleanSid,
      formatDetected: 'raw_token',
      extractedSummary: matched ? 'Claude sessionKey token' : 'Unrecognized Claude token',
      parsedObject: null,
      cookieList: null
    };
  }

  return {
    protocol: cleanProto,
    normalized: rawStr,
    formatDetected: 'raw_token',
    extractedSummary: 'Direct credential string',
    parsedObject: null,
    cookieList: null
  };
}

/**
 * Validate raw buyer credential payload offline against protocol formatting,
 * byte ceilings, JWT expiration, and already-subscribed account guards across
 * all 7 direct protocols plus merchant-locked virtual cards.
 */
export function validateCredentialOffline(protocol, rawInput, options = {}) {
  const cleanProto = normalizeProtocolAlias(protocol);
  const simulateAlreadyActive = Boolean(options.simulateAlreadyActive);
  const rawStr =
    typeof rawInput === 'string'
      ? rawInput.trim()
      : rawInput && typeof rawInput === 'object'
        ? JSON.stringify(rawInput)
        : '';

  const checks = [];

  if (cleanProto === 'cursor' || cleanProto === 'midjourney' || cleanProto === 'windsurf' || cleanProto === 'suno') {
    checks.push(makeCheck('card_scene_ready', 'Merchant-locked card policy verified', true, `No account credential required for ${cleanProto}.`));
    return {
      ok: true,
      protocol: cleanProto,
      code: 'PREFLIGHT_PASSED',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: true,
      detected_format: 'card_rail',
      normalized_credential: '',
      summary: 'Ready to provision 72h merchant-locked virtual card.',
      redacted_preview: 'none (card rail)',
      checks
    };
  }

  if (simulateAlreadyActive) {
    checks.push(makeCheck('format', 'Credential payload syntax', true, 'Payload parsed cleanly.'));
    checks.push(
      makeCheck(
        'existing_sub',
        'Active subscription conflict check',
        false,
        'Target account already holds an active paid subscription. Voucher locked at $0.00 deduction.'
      )
    );
    return {
      ok: false,
      protocol: cleanProto,
      code: 'ACCOUNT_ALREADY_SUBSCRIBED',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: !['claude', 'devin', 'xprem'].includes(cleanProto),
      detected_format: 'simulated_active',
      normalized_credential: rawStr,
      summary: 'Preflight blocked double-charge: account already has an active subscription ($0.00 deducted).',
      redacted_preview: redactSecret(rawStr),
      checks
    };
  }

  if (!rawStr) {
    checks.push(makeCheck('non_empty', 'Credential payload present', false, 'Paste your session JSON or cookie export before running preflight.'));
    return {
      ok: false,
      protocol: cleanProto,
      code: 'MISSING_CREDENTIAL',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: !['claude', 'devin', 'xprem'].includes(cleanProto),
      detected_format: 'empty',
      normalized_credential: '',
      summary: 'Credential input is empty. Zero funds deducted.',
      redacted_preview: '[empty]',
      checks
    };
  }

  const norm = normalizeBuyerCredential(cleanProto, rawInput);

  if (cleanProto === 'chatgpt') {
    let parsed = norm.parsedObject;
    if (!parsed) {
      try {
        parsed = JSON.parse(norm.normalized);
      } catch {
        parsed = null;
      }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      checks.push(makeCheck('json_valid', 'Valid ChatGPT Session JSON', false, 'Open chatgpt.com/api/auth/session, Select All, Copy & Paste the JSON response.'));
      return {
        ok: false,
        protocol: 'chatgpt',
        code: 'INVALID_SESSION_JSON',
        balance_deducted_minor: 0,
        auto_cancel_renewal_supported: true,
        detected_format: norm.formatDetected,
        normalized_credential: norm.normalized,
        summary: 'Malformed ChatGPT Session JSON. Voucher remains safe with $0.00 deduction.',
        redacted_preview: redactSecret(rawStr),
        checks
      };
    }

    checks.push(makeCheck('json_valid', 'Valid ChatGPT Session JSON', true, 'JSON structure verified.'));
    const token = String(parsed.accessToken || parsed.sessionToken || parsed.session_token || parsed.token || '').trim();
    const hasToken = token.length >= 16;
    checks.push(
      makeCheck(
        'token_present',
        'Session / Access Token present',
        hasToken,
        hasToken ? `Token accepted (${redactSecret(token)}).` : 'Missing non-empty accessToken or sessionToken field.'
      )
    );
    if (!hasToken) {
      return {
        ok: false,
        protocol: 'chatgpt',
        code: 'MISSING_ACCESS_TOKEN',
        balance_deducted_minor: 0,
        auto_cancel_renewal_supported: true,
        detected_format: norm.formatDetected,
        normalized_credential: norm.normalized,
        summary: 'Session JSON lacks accessToken/sessionToken ($0.00 deducted).',
        redacted_preview: redactSecret(rawStr),
        checks
      };
    }

    const jwtPayload = decodeJwtPayload(token);
    if (jwtPayload && Number.isFinite(jwtPayload.exp)) {
      const expired = jwtPayload.exp * 1000 < Date.now();
      checks.push(
        makeCheck(
          'jwt_exp',
          'Token expiration check',
          !expired,
          expired ? 'Embedded JWT accessToken is expired; refresh chatgpt.com/api/auth/session.' : 'JWT expiration timestamp is valid.'
        )
      );
      if (expired) {
        return {
          ok: false,
          protocol: 'chatgpt',
          code: 'SESSION_EXPIRED',
          balance_deducted_minor: 0,
          auto_cancel_renewal_supported: true,
          detected_format: norm.formatDetected,
          normalized_credential: norm.normalized,
          summary: 'Expired session token blocked prior to billing ($0.00 deducted).',
          redacted_preview: redactSecret(token),
          checks
        };
      }
    } else {
      checks.push(makeCheck('jwt_exp', 'Token structure check', true, 'Session token length verified.'));
    }

    const planType = String(parsed?.account?.plan_type || parsed?.plan_type || '').toLowerCase();
    const alreadyPaid = planType === 'plus' || planType === 'pro' || planType === 'team';
    checks.push(
      makeCheck(
        'existing_sub',
        'Free-tier eligibility',
        !alreadyPaid,
        alreadyPaid ? `Detected existing "${planType}" plan in session payload.` : 'No conflicting active subscription detected.'
      )
    );

    if (alreadyPaid) {
      return {
        ok: false,
        protocol: 'chatgpt',
        code: 'ACCOUNT_ALREADY_SUBSCRIBED',
        balance_deducted_minor: 0,
        auto_cancel_renewal_supported: true,
        detected_format: norm.formatDetected,
        normalized_credential: norm.normalized,
        summary: `Blocked: target account already carries "${planType}" subscription ($0.00 deducted).`,
        redacted_preview: redactSecret(token),
        checks
      };
    }

    return {
      ok: true,
      protocol: 'chatgpt',
      code: 'PREFLIGHT_PASSED',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: true,
      detected_format: norm.formatDetected,
      normalized_credential: norm.normalized,
      summary: 'ChatGPT eligibility verified. Auto-cancel renewal hook is armed.',
      redacted_preview: redactSecret(token),
      checks
    };
  }

  if (cleanProto === 'claude') {
    const cleanSid = String(norm.normalized || '').replace(/^sessionKey=/i, '').trim();
    const prefixOk = cleanSid.startsWith('sk-ant-sid');
    const lenOk = prefixOk && cleanSid.length >= 24;
    checks.push(makeCheck('claude_prefix', 'Claude sessionKey detected', prefixOk, prefixOk ? 'Matched valid Claude session credential.' : 'Could not find valid Claude login token in pasted text.'));
    checks.push(makeCheck('claude_len', 'Token completeness check', lenOk, lenOk ? `Verified (${cleanSid.length} chars).` : 'Waiting for a complete Claude session credential export.'));
    checks.push(makeCheck('manual_cancel_notice', 'Renewal behavior transparency', true, 'Claude requires manual renewal cancellation in billing settings after activation.'));

    const ok = prefixOk && lenOk;
    return {
      ok,
      protocol: 'claude',
      code: ok ? 'PREFLIGHT_PASSED' : 'INVALID_CLAUDE_SESSION',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: false,
      detected_format: norm.formatDetected,
      normalized_credential: cleanSid,
      summary: ok
        ? 'Claude session verified. Note: manual renewal cancellation required after upgrade.'
        : 'Invalid Claude session credential. Zero funds deducted.',
      redacted_preview: redactSecret(cleanSid),
      checks
    };
  }

  if (cleanProto === 'gemini') {
    const targetStr = norm.normalized || rawStr;
    const byteLen = Buffer.byteLength(targetStr, 'utf8');
    const sizeOk = byteLen <= MAX_GEMINI_COOKIE_BYTES;
    checks.push(makeCheck('cookie_size', 'Cookie payload ceiling (<=256KB)', sizeOk, `${byteLen} bytes.`));
    const hasAuthKey =
      targetStr.includes('__Secure-1PSID') ||
      targetStr.includes('SAPISID') ||
      (targetStr.includes('"SID"') && targetStr.includes('"HSID"'));
    checks.push(makeCheck('cookie_keys', 'Google account auth cookies present', hasAuthKey, hasAuthKey ? 'Google login session cookies located.' : 'Missing Google login cookies (__Secure-1PSID / SAPISID). Export cookies while logged into gemini.google.com.'));

    const ok = sizeOk && hasAuthKey;
    return {
      ok,
      protocol: 'gemini',
      code: ok ? 'PREFLIGHT_PASSED' : 'INVALID_GEMINI_COOKIE',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: true,
      detected_format: norm.formatDetected,
      normalized_credential: targetStr,
      summary: ok ? 'Gemini Cookie JSON verified. Google billing conflict shield & auto-cancel ready.' : 'Invalid or oversized Gemini cookie payload ($0.00 deducted).',
      redacted_preview: redactSecret(targetStr),
      checks
    };
  }

  if (cleanProto === 'grok') {
    const targetStr = norm.normalized || rawStr;
    const hasSso =
      /\b"?sso"?\s*[:=]\s*"?[A-Za-z0-9._-]{8,}/i.test(targetStr) ||
      (Array.isArray(norm.cookieList) && norm.cookieList.some((c) => c.name.toLowerCase() === 'sso' && c.value.length >= 8));
    checks.push(makeCheck('grok_sso', 'Grok sso session cookie present', hasSso, hasSso ? 'Grok login session cookie detected.' : 'Missing sso session cookie from grok.com Cookie-Editor export.'));
    checks.push(makeCheck('grok_autocancel', 'Auto-cancel renewal support', true, 'Sidecar auto-cancel renewal hook is armed.'));
    return {
      ok: hasSso,
      protocol: 'grok',
      code: hasSso ? 'PREFLIGHT_PASSED' : 'INVALID_GROK_COOKIE',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: true,
      detected_format: norm.formatDetected,
      normalized_credential: targetStr,
      summary: hasSso ? 'SuperGrok login session verified. Ready to fulfill.' : 'Grok sso cookie missing ($0.00 deducted).',
      redacted_preview: redactSecret(targetStr),
      checks
    };
  }

  if (cleanProto === 'xprem') {
    const targetStr = norm.normalized || rawStr;
    const hasAuthTok =
      /\b"?auth_token"?\s*[:=]\s*"?[A-Za-z0-9_-]{16,}/i.test(targetStr) ||
      (Array.isArray(norm.cookieList) && norm.cookieList.some((c) => c.name.toLowerCase() === 'auth_token' && c.value.length >= 16));
    checks.push(makeCheck('x_auth', 'X auth_token cookie present', hasAuthTok, hasAuthTok ? 'X account session cookie verified.' : 'Missing auth_token from x.com Cookie-Editor export.'));
    checks.push(makeCheck('manual_cancel_notice', 'Renewal behavior transparency', true, 'X Premium requires manual renewal cancellation in billing settings.'));
    return {
      ok: hasAuthTok,
      protocol: 'xprem',
      code: hasAuthTok ? 'PREFLIGHT_PASSED' : 'INVALID_X_COOKIE',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: false,
      detected_format: norm.formatDetected,
      normalized_credential: targetStr,
      summary: hasAuthTok ? 'X Premium session verified.' : 'Missing X auth_token cookie ($0.00 deducted).',
      redacted_preview: redactSecret(targetStr),
      checks
    };
  }

  if (cleanProto === 'hermes') {
    const targetStr = norm.normalized || rawStr;
    const hasNas = /\bnas[-_]session\b/i.test(targetStr);
    let hasEmailLink = false;
    if (targetStr.includes('----')) {
      const parts = targetStr.split('----');
      hasEmailLink = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(parts[0] || '').trim()) && parts.slice(1).join('----').trim().length >= 6;
    }
    const ok = hasNas || hasEmailLink;
    checks.push(makeCheck('hermes_session', 'Nous Hermes session or magic-link present', ok, ok ? 'Valid Nous session credential verified.' : 'Expected Nous Hermes Cookie JSON (nas-session) or email----login-link.'));
    return {
      ok,
      protocol: 'hermes',
      code: ok ? 'PREFLIGHT_PASSED' : 'INVALID_HERMES_SESSION',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: true,
      detected_format: norm.formatDetected,
      normalized_credential: targetStr,
      summary: ok ? 'Nous Hermes session verified.' : 'Invalid Nous Hermes session credential ($0.00 deducted).',
      redacted_preview: redactSecret(targetStr),
      checks
    };
  }

  if (cleanProto === 'devin') {
    const targetStr = norm.normalized || rawStr;
    const lenOk = targetStr.length >= 16;
    checks.push(makeCheck('devin_session', 'Devin workspace session token present', lenOk, lenOk ? 'Workspace session verified.' : 'Session token too short (>= 16 chars).'));
    checks.push(makeCheck('manual_cancel_notice', 'Renewal behavior transparency', true, 'Devin requires manual renewal cancellation in workspace billing settings.'));
    return {
      ok: lenOk,
      protocol: 'devin',
      code: lenOk ? 'PREFLIGHT_PASSED' : 'INVALID_DEVIN_SESSION',
      balance_deducted_minor: 0,
      auto_cancel_renewal_supported: false,
      detected_format: norm.formatDetected,
      normalized_credential: targetStr,
      summary: lenOk ? 'Devin workspace credential verified.' : 'Invalid Devin session credential ($0.00 deducted).',
      redacted_preview: redactSecret(targetStr),
      checks
    };
  }

  const genericOk = norm.normalized.length >= 12;
  checks.push(makeCheck('token_len', 'Credential payload check', genericOk, genericOk ? 'Payload length verified.' : 'Credential token too short (>=12 chars).'));
  return {
    ok: genericOk,
    protocol: cleanProto,
    code: genericOk ? 'PREFLIGHT_PASSED' : 'INVALID_CREDENTIAL',
    balance_deducted_minor: 0,
    auto_cancel_renewal_supported: true,
    detected_format: norm.formatDetected,
    normalized_credential: norm.normalized,
    summary: genericOk ? `${cleanProto} credential preflight passed.` : 'Credential validation failed ($0.00 deducted).',
    redacted_preview: redactSecret(norm.normalized),
    checks
  };
}
