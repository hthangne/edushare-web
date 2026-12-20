import * as crypto from 'crypto';

function getKycKey(): Buffer {
  const secret = process.env.KYC_ENCRYPTION_KEY || 'edushare-dev-aes256gcm-kyc-master-key-32bytes!';
  return crypto.createHash('sha256').update(secret).digest();
}

function getMediaSecret(): string {
  return process.env.MEDIA_SIGNING_SECRET || 'edushare-dev-media-signed-url-hmac-secret';
}

function getOtpPepper(): string {
  return process.env.OTP_PEPPER || 'edushare-dev-otp-pepper-secret-key';
}

/**
 * AES-256-GCM Authenticated Encryption (IV 12 bytes, AuthTag 16 bytes)
 * Dùng để mã hóa thông tin định danh giảng viên (CCCD, MST, Số tài khoản) ở trạng thái nghỉ.
 */
export function encryptAes256Gcm(plaintext: string): string {
  const key = getKycKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptAes256Gcm(ciphertext: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid AES-256-GCM payload format');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(tagHex, 'hex');
  const encrypted = Buffer.from(dataHex, 'hex');

  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error('Invalid IV or AuthTag length');
  }

  const key = getKycKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

export function hashOtp(otp: string): string {
  return crypto
    .createHmac('sha256', getOtpPepper())
    .update(otp.trim())
    .digest('hex');
}

export function generateNumericOtp(digits = 6): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits);
  return String(crypto.randomInt(min, max));
}

export function generateSecureCode(prefix: string, totalLength = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = prefix.toUpperCase();
  while (result.length < totalLength) {
    const idx = crypto.randomInt(0, alphabet.length);
    result += alphabet[idx];
  }
  return result;
}

export function timingSafeEqualHex(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex) return false;
  const aBuf = Buffer.from(aHex.toLowerCase(), 'utf8');
  const bBuf = Buffer.from(bHex.toLowerCase(), 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b) return false;
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Signed URL cho nội dung bài giảng HLS/Slide với TTL động:
 * TTL_URL = min(TTL_max, T_remaining)
 */
export function signMediaToken(params: {
  lessonId: string;
  userId: string;
  enrollmentId: string;
  expUnix: number;
}): string {
  const payload = `${params.lessonId}|${params.userId}|${params.enrollmentId}|${params.expUnix}`;
  return crypto
    .createHmac('sha256', getMediaSecret())
    .update(payload)
    .digest('hex');
}

export function verifyMediaToken(params: {
  lessonId: string;
  userId: string;
  enrollmentId: string;
  expUnix: number;
  sig: string;
}): boolean {
  if (!params.sig || !Number.isFinite(params.expUnix)) return false;
  if (Math.floor(Date.now() / 1000) > params.expUnix) return false;
  const expected = signMediaToken({
    lessonId: params.lessonId,
    userId: params.userId,
    enrollmentId: params.enrollmentId,
    expUnix: params.expUnix,
  });
  return timingSafeEqualHex(expected, params.sig);
}

/**
 * Phòng chống CSV Formula Injection (OWASP A03)
 * Thêm dấu nháy đơn thoát an toàn trước các ô bắt đầu bằng =, +, -, @, tab, CR, LF.
 */
export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const dangerousStart = /^[=+\-@\t\r\n]/;
  const neutralized = dangerousStart.test(str) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Làm sạch chuỗi người dùng chống Stored/Reflected XSS cơ bản ở lớp API.
 */
export function sanitizeUserText(input: string): string {
  return String(input || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript\s*:/gi, '')
    .trim();
}
