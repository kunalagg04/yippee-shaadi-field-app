// Checks the demo's two logins. Only salted hashes are kept here, never an ID or a password.
// This keeps casual visitors out. It is not real security: the page and its made-up data are public files.
const SALT = 'bb612700a68ddb6789519a18df6895eb';
const LOGINS = {
  '553e38f3b94ca36f71235fff3422c9734b17188c67bbb72cd61e5fafa68e9256': 'ravi',
  '65df1595b2f4aa52be67116d0527f3a05cc40abf61090a844109adc3af6d2680': 'desk',
};
export async function check(id, pass) {
  if (!crypto.subtle) throw new Error('This browser can’t check passwords. Use Chrome or Safari.');
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(id.trim().toLowerCase() + '\n' + pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(SALT), iterations: 300000 }, key, 256);
  return LOGINS[Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('')] || null;
}
