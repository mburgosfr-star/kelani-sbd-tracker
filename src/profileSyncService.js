import { openProfileRecords } from './profileSyncTransport.js';

function decodeSession(session) {
  if (!session?.user?.id || !session.access_token) throw new Error('Invalid sign-in response');
  const expiresAt = Number.isFinite(session.expires_at) ? session.expires_at * 1000
    : Number.isFinite(session.expires_in) ? Date.now() + session.expires_in * 1000 : undefined;
  return { account: session.user.id, token: session.access_token, refreshToken: session.refresh_token, expiresAt };
}

export function createProfileSyncService(origin, publicKey, fetcher = (...args) => fetch(...args)) {
  if (!origin && !publicKey) return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publicKey ?? '')) {
    throw new Error('Invalid profile sync configuration');
  }

  async function call(path, payload, token) {
    const controller = new AbortController();
    let timer;
    // Some WebViews leave fetch or response.json pending even after cancellation.
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new DOMException('Account request timed out', 'TimeoutError'));
        controller.abort();
      }, 10000);
    });
    try {
      return await Promise.race([request(path, payload, token, controller.signal), deadline]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function request(path, payload, token, signal) {
    const response = await fetcher(origin + path, {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      signal,
      headers: {
        apikey: publicKey,
        'Content-Type': 'application/json',
        ...(token && { Authorization: 'Bearer ' + token }),
      },
      body: JSON.stringify(payload),
    });
    if (signal.aborted) throw new DOMException('Account request timed out', 'TimeoutError');
    const data = response.status === 204 ? null : await response.json();
    if (!response.ok) {
      throw Object.assign(new Error('Profile sync request failed'), {
        status: response.status,
        code: payload?.create_user === true && response.status === 403 &&
          (data?.msg ?? data?.message) === 'Registration is closed.'
          ? 'signup_disabled' : data?.error_code ?? data?.code,
      });
    }
    return data;
  }

  return openProfileRecords(call, {
    progressPriority: true,
    sessionIssuer: origin,
    requestCode: email => call('/auth/v1/otp', { email, create_user: false }),
    requestRegistrationCode: email => call('/auth/v1/otp', { email, create_user: true }),
    async verifyCode(email, code) {
      if (!/^\d{6,10}$/.test(code)) throw new Error('Invalid sign-in code');
      const session = await call('/auth/v1/verify', { email, token: code, type: 'email' });
      return decodeSession(session);
    },
    async refreshSession(refreshToken) {
      const session = decodeSession(await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: refreshToken }));
      if (!session.refreshToken) throw new Error('Invalid refreshed sign-in response');
      return session;
    },
    signOutDevice: token => call('/auth/v1/logout?scope=local', {}, token),
  });
}
