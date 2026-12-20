import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { configureSecurityApp } from '../src/main';
import { PrismaService } from '../src/prisma/prisma.service';
import { MailerService } from '../src/common/mailer.service';
import {
  decryptAes256Gcm,
  encryptAes256Gcm,
  escapeCsvCell,
} from '../src/common/crypto.util';
import { seedDatabase } from '../prisma/seed';

describe('EduShare Security & OWASP E2E Suite (TC-SEC-01 -> TC-SEC-10)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mailer: MailerService;

  let studentQuanToken: string;
  let studentAnhToken: string;
  let instructorNamToken: string;
  let adminToken: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureSecurityApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    mailer = app.get(MailerService);
    await seedDatabase(prisma);

    // Login demo accounts
    const login = async (email: string, password: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);
      return res.body.accessToken as string;
    };

    studentQuanToken = await login('minhquan@hcmut.edu.vn', 'EduShare@2026');
    studentAnhToken = await login('minhanh@hcmut.edu.vn', 'EduShare@2026');
    instructorNamToken = await login('nam.tran@hcmut.edu.vn', 'Instructor@2026');
    adminToken = await login('admin@hcmut.edu.vn', 'Admin@2026');
  });

  afterAll(async () => {
    await app.close();
  });

  it('TC-SEC-01: SQL Injection bị vô hiệu hóa nhờ Prisma Parameterized Queries', async () => {
    const res1 = await request(app.getHttpServer())
      .get('/api/v1/courses')
      .query({ subject: "' OR '1'='1' --" })
      .expect(200);
    expect(res1.body.courses).toEqual([]);

    const res2 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: "admin@hcmut.edu.vn' OR 1=1--", password: 'wrong' });
    expect([400, 401]).toContain(res2.status);
  });

  it('TC-SEC-02: XSS (<script>alert(1)</script>) bị làm sạch ở tầng API và chặn bằng CSP', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/courses/co3027/reviews')
      .set('Authorization', `Bearer ${studentQuanToken}`)
      .send({
        rating: 5,
        content: "<script>alert('XSS')</script>Khóa học CO3027 rất hữu ích",
      })
      .expect(201);

    expect(res.body.content).not.toContain('<script>');
    expect(res.body.content).toContain('Khóa học CO3027 rất hữu ích');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('TC-SEC-03: Chống CSRF nhờ Bearer JWT Header & CORS Whitelist chặn nguồn lạ', async () => {
    // Request không mang Authorization Bearer bị chặn HTTP 401
    await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .send({ order_type: 'SINGLE_COURSE', course_id: 'co3027', accept_terms: true })
      .expect(401);

    // Origin ngoài whitelist bị CORS từ chối (không trả Access-Control-Allow-Origin)
    const crossRes = await request(app.getHttpServer())
      .get('/api/v1/courses')
      .set('Origin', 'https://evil-phishing.example');
    expect(crossRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('TC-SEC-04: Rate Limiting chặn dò mã Share ID từ request thứ 6 (HTTP 429)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/tokens/redeem-share')
        .set('Authorization', `Bearer ${studentAnhToken}`)
        .set('X-Forwarded-For', '203.0.113.55')
        .send({ code: 'INVALID9' });
      statuses.push(res.status);
    }
    // 5 lượt đầu vào tới handler (404), từ lượt 6 trở đi bị chặn HTTP 429
    expect(statuses.slice(0, 5).every((s) => s === 404)).toBe(true);
    expect(statuses.slice(5).every((s) => s === 429)).toBe(true);
  });

  it('TC-SEC-05: Phân quyền RBAC & Chống IDOR (Student gọi Admin -> 403; GV A sửa khóa GV B -> 403)', async () => {
    // Student gọi API Admin -> 403
    await request(app.getHttpServer())
      .get('/api/v1/admin/integrity')
      .set('Authorization', `Bearer ${studentQuanToken}`)
      .expect(403);

    // Giảng viên Nam (HCMUT) thử sửa khóa học it004 của Giảng viên Bảo (UIT) -> 403 IDOR blocked
    await request(app.getHttpServer())
      .put('/api/v1/instructor/courses/it004')
      .set('Authorization', `Bearer ${instructorNamToken}`)
      .send({ title: 'Bị sửa trái phép' })
      .expect(403);

    // Student Minh Anh thử xem đơn ES-261001 của Minh Quân -> 403 IDOR blocked
    await request(app.getHttpServer())
      .get('/api/v1/orders/ES-261001')
      .set('Authorization', `Bearer ${studentAnhToken}`)
      .expect(403);
  });

  it('TC-SEC-06: Chống Race Condition vượt 5 slot Share ID & Thu hồi tức thì Signed URL', async () => {
    // Tạo 7 tài khoản sinh viên giả lập để bắn 7 luồng đồng thời vào cùng 1 mã Share tối đa 5 slot
    const hash = await bcrypt.hash('TestPass@123', 6);
    const raceUsers: { token: string; userId: string }[] = [];
    for (let i = 1; i <= 7; i++) {
      const email = `race_sv_${i}_${Date.now()}@hcmut.edu.vn`;
      const u = await prisma.user.create({
        data: {
          edu_email: email,
          full_name: `Race SV ${i}`,
          short_name: `SV${i}`,
          password_hash: hash,
          role: 'STUDENT',
          is_verified: true,
        },
      });
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', `198.51.100.${i}`)
        .send({ email, password: 'TestPass@123' })
        .expect(200);
      raceUsers.push({ token: loginRes.body.accessToken, userId: u.user_id });
    }

    // Chủ khóa học tạo phiên Share (maxSlots = 5)
    const shareRes = await request(app.getHttpServer())
      .post('/api/v1/enrollments/enr-seed-quan-co3027/share')
      .set('Authorization', `Bearer ${studentQuanToken}`)
      .expect(201);
    const shareCode = shareRes.body.code;

    // Reset current_activations về 0 để đo chính xác 5 slot
    await prisma.shareToken.update({
      where: { code: shareCode },
      data: { current_activations: 0, status: 'ACTIVE', expires_at: new Date(Date.now() + 3600_000) },
    });
    await prisma.shareParticipant.deleteMany({
      where: { token: { code: shareCode } },
    });

    // Bắn 7 yêu cầu ĐỒNG THỜI (mỗi SV từ 1 IP khác nhau để kiểm chứng tầng khóa dòng DB, không dính rate limit)
    const results = await Promise.all(
      raceUsers.map((ru, idx) =>
        request(app.getHttpServer())
          .post('/api/v1/tokens/redeem-share')
          .set('Authorization', `Bearer ${ru.token}`)
          .set('X-Forwarded-For', `198.51.100.${10 + idx}`)
          .send({ code: shareCode }),
      ),
    );

    const succeeded = results.filter((r) => r.status === 200);
    const conflict = results.filter((r) => r.status === 409);
    expect(succeeded.length).toBe(5);
    expect(conflict.length).toBe(2);

    const tokenInDb = await prisma.shareToken.findUnique({ where: { code: shareCode } });
    expect(tokenInDb?.current_activations).toBe(5);

    // Kiểm chứng Signed URL hoạt động khi phiên đang mở và bị chặn ngay sau Revoke
    const winner = raceUsers[results.findIndex((r) => r.status === 200)];
    const streamInit = await request(app.getHttpServer())
      .get('/api/v1/learning/courses/co3027/lessons/co3027-l1/stream-url')
      .set('Authorization', `Bearer ${winner.token}`)
      .expect(200);
    expect(streamInit.body.ttlSeconds).toBeLessThanOrEqual(300);

    // Truy cập media bằng Signed URL hợp lệ -> 200
    await request(app.getHttpServer()).get(streamInit.body.signedUrl).expect(200);

    // Chủ khóa học bấm Revoke tức thì -> Signed URL vừa cấp lập tức bị chặn 403!
    await request(app.getHttpServer())
      .post('/api/v1/enrollments/enr-seed-quan-co3027/share/revoke')
      .set('Authorization', `Bearer ${studentQuanToken}`)
      .expect(200);

    await request(app.getHttpServer()).get(streamInit.body.signedUrl).expect(403);
  });

  it('TC-SEC-07: Mã hóa AES-256-GCM hồ sơ KYC giảng viên & phát hiện giả mạo 1 byte bản mã', async () => {
    const cipher = encryptAes256Gcm('079201018492');
    expect(cipher).not.toContain('079201018492');
    expect(decryptAes256Gcm(cipher)).toBe('079201018492');

    // Cố tình sửa 1 ký tự trong bản mã -> giải mã phải thất bại (Auth Tag mismatch)
    const tampered = cipher.slice(0, -1) + (cipher.endsWith('a') ? 'b' : 'a');
    expect(() => decryptAes256Gcm(tampered)).toThrow();

    // Chỉ ADMIN mới giải mã được KYC giảng viên và hệ thống phải ghi Audit Log
    const kycRes = await request(app.getHttpServer())
      .get('/api/v1/admin/instructors/usr-inst-nam/kyc')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(kycRes.body.cccd).toBe('079201018492');

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'ADMIN_DECRYPT_INSTRUCTOR_KYC' },
    });
    expect(audit).toBeTruthy();
  });

  it('TC-SEC-08: Đăng ký mở mọi Gmail + Xác thực riêng .edu.vn nhận ưu đãi SV + Thu hồi JWT qua JTI Blacklist', async () => {
    // 1. Đăng ký thành công bằng tài khoản Gmail bất kỳ
    const freshGmail = `user_${Date.now()}@gmail.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('X-Forwarded-For', '203.0.113.88')
      .send({
        email: freshGmail,
        fullName: 'Trần Người Dùng Gmail',
        password: 'Password123',
        acceptPrivacy: true,
      })
      .expect(201);

    const regOtp = mailer.getLastTestOtp(freshGmail);
    expect(regOtp).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/verify-otp')
      .set('X-Forwarded-For', '203.0.113.88')
      .send({ email: freshGmail, otp: regOtp })
      .expect(200);

    expect(verifyRes.body.user.isStudentVerified).toBe(false);
    const jwt = verifyRes.body.accessToken;

    // 2a. Tài khoản Gmail chưa xác thực SV VẪN mua khóa học lẻ (SINGLE_COURSE) bình thường (HTTP 201)
    const singleOrderRes = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${jwt}`)
      .set('X-Forwarded-For', '203.0.113.89')
      .send({
        order_type: 'SINGLE_COURSE',
        course_id: 'mt1003',
        accept_terms: true,
      })
      .expect(201);
    expect(singleOrderRes.body.total_amount).toBe(300000);

    // 2b. Nhưng chưa xác thực .edu.vn -> bị chặn nhận ưu đãi Mua nhóm sinh viên (-30%) bằng HTTP 403
    await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${jwt}`)
      .set('X-Forwarded-For', '203.0.113.89')
      .send({
        order_type: 'GROUP_COURSE',
        course_id: 'co2003',
        member_emails: ['minhanh@hcmut.edu.vn', 'hoangphuc@hcmut.edu.vn'],
        accept_terms: true,
      })
      .expect(403);

    // 3. Yêu cầu xác thực ưu đãi SV: chặn email không phải .edu.vn (400), chấp nhận .edu.vn + OTP
    await request(app.getHttpServer())
      .post('/api/v1/users/me/verify-student-email/request')
      .set('Authorization', `Bearer ${jwt}`)
      .set('X-Forwarded-For', '203.0.113.89')
      .send({ studentEmail: 'other@gmail.com' })
      .expect(400);

    const eduEmail = `sv_${Date.now()}@hcmut.edu.vn`;
    await request(app.getHttpServer())
      .post('/api/v1/users/me/verify-student-email/request')
      .set('Authorization', `Bearer ${jwt}`)
      .set('X-Forwarded-For', '203.0.113.89')
      .send({ studentEmail: eduEmail })
      .expect(200);

    const svOtp = mailer.getLastTestOtp(eduEmail);
    expect(svOtp).toMatch(/^\d{6}$/);

    const confirmRes = await request(app.getHttpServer())
      .post('/api/v1/users/me/verify-student-email/confirm')
      .set('Authorization', `Bearer ${jwt}`)
      .set('X-Forwarded-For', '203.0.113.89')
      .send({ studentEmail: eduEmail, otp: svOtp })
      .expect(200);
    expect(confirmRes.body.user.isStudentVerified).toBe(true);
    expect(confirmRes.body.user.studentEduEmail).toBe(eduEmail);

    // 3b. Sau khi xác thực .edu.vn thành công -> tài khoản Gmail đó được hưởng ngay ưu đãi Mua nhóm -30% (HTTP 201)!
    const groupAfterVerify = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${jwt}`)
      .set('X-Forwarded-For', '203.0.113.90')
      .send({
        order_type: 'GROUP_COURSE',
        course_id: 'co2003',
        member_emails: ['minhanh@hcmut.edu.vn', 'hoangphuc@hcmut.edu.vn'],
        accept_terms: true,
      })
      .expect(201);
    expect(groupAfterVerify.body.total_amount).toBe(840000);
    expect(groupAfterVerify.body.discount_amount).toBe(360000);

    // 4. Logout -> JTI vào RevokedTokens -> gọi lại /users/me bị từ chối HTTP 401
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${jwt}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${jwt}`)
      .expect(401);
  });

  it('TC-SEC-09: Phòng chống CSV Formula Injection khi xuất báo cáo doanh thu', () => {
    expect(escapeCsvCell('=CMD|\' /C calc\'!A0')).toBe('"\'=CMD|\' /C calc\'!A0"');
    expect(escapeCsvCell('+SUM(A1:A5)')).toBe('"\'+SUM(A1:A5)"');
    expect(escapeCsvCell('@HYPERLINK("http://evil")')).toBe('"\'@HYPERLINK(""http://evil"")"');
    expect(escapeCsvCell('CO3027')).toBe('"CO3027"');
  });

  it('TC-SEC-10: Đầy đủ 6 HTTP Security Headers & Readiness Probe (/api/v1/health/ready)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks.database).toBe('ok');
    expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
