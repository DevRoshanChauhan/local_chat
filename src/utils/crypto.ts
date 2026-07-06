async function getKey(passcode: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const rawKey = await window.crypto.subtle.digest('SHA-256', enc.encode(passcode));
  return window.crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptText(text: string, passcode: string): Promise<string> {
  if (!passcode || !text) return text;
  try {
    const key = await getKey(passcode);
    const enc = new TextEncoder();
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      enc.encode(text)
    );
    
    // Combine IV and Encrypted buffer
    const result = new Uint8Array(iv.length + encrypted.byteLength);
    result.set(iv, 0);
    result.set(new Uint8Array(encrypted), iv.length);
    
    // Convert to Base64
    return btoa(String.fromCharCode(...result));
  } catch (err) {
    console.error('Encryption failed', err);
    return text;
  }
}

export async function decryptText(encryptedBase64: string, passcode: string): Promise<string> {
  if (!passcode || !encryptedBase64) return encryptedBase64;
  try {
    const key = await getKey(passcode);
    // Decode Base64
    const binary = atob(encryptedBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    
    // IV is first 12 bytes
    const iv = bytes.slice(0, 12);
    const data = bytes.slice(12);
    
    const decrypted = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );
    
    return new TextDecoder().decode(decrypted);
  } catch (err) {
    // Return a special placeholder indicating it is encrypted
    return `[Encrypted: ${encryptedBase64.substring(0, 15)}...]`;
  }
}
