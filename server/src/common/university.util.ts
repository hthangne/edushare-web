export const UNIVERSITY_DOMAINS: Record<string, { code: string; name: string }> = {
  'hcmut.edu.vn': { code: 'HCMUT', name: 'ĐH Bách Khoa TP.HCM' },
  'uit.edu.vn': { code: 'UIT', name: 'ĐH Công nghệ Thông tin' },
  'hcmus.edu.vn': { code: 'HCMUS', name: 'ĐH Khoa học Tự nhiên' },
  'uel.edu.vn': { code: 'UEL', name: 'ĐH Kinh tế - Luật' },
  'ueh.edu.vn': { code: 'UEH', name: 'ĐH Kinh tế TP.HCM' },
  'hust.edu.vn': { code: 'HUST', name: 'ĐH Bách Khoa Hà Nội' },
};

export function detectEduUniversity(email: string): { code: string; name: string } | null {
  if (!email || !email.includes('@')) return null;
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const domain = parts[1];
  if (UNIVERSITY_DOMAINS[domain]) {
    return UNIVERSITY_DOMAINS[domain];
  }
  if (/^[a-z0-9-]+\.edu\.vn$/.test(domain)) {
    const prefix = domain.replace('.edu.vn', '').toUpperCase();
    return { code: prefix, name: `Trường ĐH (${prefix})` };
  }
  return null;
}

export function extractShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : 'Sinh viên';
}
