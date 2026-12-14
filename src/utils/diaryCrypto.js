const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function deriveKey(pin, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function createDiaryPinRecord(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(pin, salt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const check = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode('diary-pin-check'));
  return { diary_pin_salt: bytesToBase64(salt), diary_pin_check: bytesToBase64(new Uint8Array([...iv, ...new Uint8Array(check)])) };
}

export async function verifyDiaryPin(pin, profile) {
  if (!profile?.diary_pin_salt || !profile?.diary_pin_check) return false;
  try {
    const salt = base64ToBytes(profile.diary_pin_salt);
    const packed = base64ToBytes(profile.diary_pin_check);
    const key = await deriveKey(pin, salt);
    const result = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: packed.slice(0, 12) }, key, packed.slice(12));
    return decoder.decode(result) === 'diary-pin-check';
  } catch { return false; }
}

export async function encryptDiary(text, pin, profile) {
  const key = await deriveKey(pin, base64ToBytes(profile.diary_pin_salt));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text));
  return { iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(ciphertext)) };
}

export async function decryptDiary(record, pin, profile) {
  const key = await deriveKey(pin, base64ToBytes(profile.diary_pin_salt));
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: base64ToBytes(record.iv) }, key, base64ToBytes(record.ciphertext));
  return decoder.decode(plaintext);
}
