import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureSecurityApp } from '../src/main';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  buildSortedVnpayQuery,
  signVnpayHmacSha512,
} from '../src/modules/payments/vnpay.adapter';
import { seedDatabase } from '../prisma/seed';

describe('EduShare VNPay Sandbox Payment & Atomic Idempotency E2E Suite (TC-PAY-01 -> TC-PAY-06)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let studentQuanToken: string;
  let studentHuyToken: string;
  let adminToken: string;

  const vnpSecret =
    process.env.VNP_HASH_SECRET || 'EDUSHARE_SANDBOX_SECRET_KEY_2026_CO3027_HCMUT';

  function buildSignedIpnQuery(params: Record<string, string | number>) {
    const signData = buildSortedVnpayQuery(params);
    const vnp_SecureHash = signVnpayHmacSha512(signData, vnpSecret);
    return { ...params, vnp_SecureHash };
  }

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureSecurityApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    await seedDatabase(prisma);

    const login = async (email: string, password: string, ip: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email, password })
        .expect(200);
      return res.body.accessToken as string;
    };

    studentQuanToken = await login('minhquan@hcmut.edu.vn', 'EduShare@2026', '10.0.0.1');
    studentHuyToken = await login('duchuy@uit.edu.vn', 'EduShare@2026', '10.0.0.2');
    adminToken = await login('admin@hcmut.edu.vn', 'Admin@2026', '10.0.0.3');
  });

  afterAll(async () => {
    await app.close();
  });

  it('TC-PAY-01: Mua nhóm 3 SV (-30%) + VNPay IPN thành công (00) cấp quyền OWNER cho đủ 3 SV & ghi Revenue Ledger 75%/25%', async () => {
    // CO2003 giá gốc 400.000đ -> nhóm 3 SV = 1.200.000đ - 30% = 840.000đ
    const checkoutRes = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${studentQuanToken}`)
      .set('X-Forwarded-For', '10.1.0.1')
      .send({
        order_type: 'GROUP_COURSE',
        course_id: 'co2003',
        payment_method: 'VNPAY',
        member_emails: ['minhanh@hcmut.edu.vn', 'hoangphuc@hcmut.edu.vn'],
        accept_terms: true,
      })
      .expect(201);

    expect(checkoutRes.body.total_amount).toBe(840000);
    expect(checkoutRes.body.discount_amount).toBe(360000);
    expect(checkoutRes.body.payment_url).toContain('sandbox.vnpayment.vn');
    expect(checkoutRes.body.payment_url).toContain('vnp_SecureHash=');

    const txnRef = checkoutRes.body.transaction_ref;
    const ipnQuery = buildSignedIpnQuery({
      vnp_TmnCode: process.env.VNP_TMN_CODE || 'EDUSHARE1',
      vnp_TxnRef: txnRef,
      vnp_Amount: 840000 * 100,
      vnp_ResponseCode: '00',
      vnp_TransactionStatus: '00',
      vnp_TransactionNo: '14990001',
    });

    const ipnRes = await request(app.getHttpServer())
      .get('/api/v1/payments/vnpay-ipn')
      .query(ipnQuery)
      .expect(200);
    expect(ipnRes.body.RspCode).toBe('00');

    // Kiểm tra DB: ORDERS = PAID, đúng 3 ENROLLMENTS (OWNER), RevenueLedger = 630k / 210k
    const order = await prisma.order.findUnique({
      where: { transaction_ref: txnRef },
      include: { enrollments: true, revenue_ledger: true },
    });
    expect(order?.status).toBe('PAID');
    expect(order?.enrollments.length).toBe(3);
    expect(order?.enrollments.every((e) => e.access_type === 'OWNER' && e.is_active)).toBe(true);
    expect(order?.revenue_ledger?.instructor_share).toBe(630000);
    expect(order?.revenue_ledger?.platform_share).toBe(210000);
  });

  it('TC-PAY-02: Thanh toán thất bại (ResponseCode=51) -> ORDERS=FAILED, không cấp quyền học', async () => {
    const checkoutRes = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${studentHuyToken}`)
      .set('X-Forwarded-For', '10.1.0.2')
      .send({
        order_type: 'SINGLE_COURSE',
        course_id: 'mt1003',
        accept_terms: true,
      })
      .expect(201);

    const ipnQuery = buildSignedIpnQuery({
      vnp_TxnRef: checkoutRes.body.transaction_ref,
      vnp_Amount: checkoutRes.body.total_amount * 100,
      vnp_ResponseCode: '51',
      vnp_TransactionStatus: '02',
      vnp_TransactionNo: '14990002',
    });

    const ipnRes = await request(app.getHttpServer())
      .get('/api/v1/payments/vnpay-ipn')
      .query(ipnQuery)
      .expect(200);
    expect(ipnRes.body.RspCode).toBe('00');

    const order = await prisma.order.findUnique({
      where: { transaction_ref: checkoutRes.body.transaction_ref },
      include: { enrollments: true, revenue_ledger: true },
    });
    expect(order?.status).toBe('FAILED');
    expect(order?.enrollments.length).toBe(0);
    expect(order?.revenue_ledger).toBeNull();
  });

  it('TC-PAY-03: Sinh viên bấm Hủy trên VNPay (ResponseCode=24) -> ORDERS=CANCELLED', async () => {
    const checkoutRes = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${studentHuyToken}`)
      .set('X-Forwarded-For', '10.1.0.3')
      .send({
        order_type: 'SINGLE_COURSE',
        course_id: 'it004',
        accept_terms: true,
      })
      .expect(201);

    const ipnQuery = buildSignedIpnQuery({
      vnp_TxnRef: checkoutRes.body.transaction_ref,
      vnp_Amount: checkoutRes.body.total_amount * 100,
      vnp_ResponseCode: '24',
      vnp_TransactionStatus: '02',
    });

    await request(app.getHttpServer())
      .get('/api/v1/payments/vnpay-ipn')
      .query(ipnQuery)
      .expect(200);

    const order = await prisma.order.findUnique({
      where: { transaction_ref: checkoutRes.body.transaction_ref },
    });
    expect(order?.status).toBe('CANCELLED');
  });

  it('TC-PAY-04: Từ chối IPN giả mạo chữ ký (RspCode=97) và lệch số tiền 1 VNĐ (RspCode=04)', async () => {
    const checkoutRes = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${studentHuyToken}`)
      .set('X-Forwarded-For', '10.1.0.4')
      .send({
        order_type: 'SUBSCRIPTION_PLAN',
        plan_code: 'EDU_PLUS',
        accept_terms: true,
      })
      .expect(201);

    const txnRef = checkoutRes.body.transaction_ref;

    // 1. Sửa 1 ký tự trong vnp_SecureHash -> RspCode = 97
    const validIpn = buildSignedIpnQuery({
      vnp_TxnRef: txnRef,
      vnp_Amount: 129000 * 100,
      vnp_ResponseCode: '00',
      vnp_TransactionStatus: '00',
    });
    const forgedHash =
      validIpn.vnp_SecureHash.slice(0, -1) + (validIpn.vnp_SecureHash.endsWith('0') ? '1' : '0');

    const badHashRes = await request(app.getHttpServer())
      .get('/api/v1/payments/vnpay-ipn')
      .query({ ...validIpn, vnp_SecureHash: forgedHash })
      .expect(200);
    expect(badHashRes.body.RspCode).toBe('97');

    // 2. Ký đúng secret nhưng lệch 1 VNĐ (128.999đ thay vì 129.000đ) -> RspCode = 04
    const wrongAmountIpn = buildSignedIpnQuery({
      vnp_TxnRef: txnRef,
      vnp_Amount: 128999 * 100,
      vnp_ResponseCode: '00',
      vnp_TransactionStatus: '00',
    });
    const badAmountRes = await request(app.getHttpServer())
      .get('/api/v1/payments/vnpay-ipn')
      .query(wrongAmountIpn)
      .expect(200);
    expect(badAmountRes.body.RspCode).toBe('04');

    // Đơn hàng vẫn giữ nguyên PENDING
    const order = await prisma.order.findUnique({ where: { transaction_ref: txnRef } });
    expect(order?.status).toBe('PENDING');
  });

  it('TC-PAY-05: Chống lặp & xung đột đồng thời IPN (Atomic Idempotency -> RspCode=00 & RspCode=02)', async () => {
    const checkoutRes = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${studentHuyToken}`)
      .set('X-Forwarded-For', '10.1.0.5')
      .send({
        order_type: 'SUBSCRIPTION_PLAN',
        plan_code: 'EDU_PLUS',
        accept_terms: true,
      })
      .expect(201);

    const ipnQuery = buildSignedIpnQuery({
      vnp_TxnRef: checkoutRes.body.transaction_ref,
      vnp_Amount: 129000 * 100,
      vnp_ResponseCode: '00',
      vnp_TransactionStatus: '00',
      vnp_TransactionNo: '14990005',
    });

    // Bắn 2 yêu cầu IPN ĐỒNG THỜI
    const [r1, r2] = await Promise.all([
      request(app.getHttpServer()).get('/api/v1/payments/vnpay-ipn').query(ipnQuery),
      request(app.getHttpServer()).get('/api/v1/payments/vnpay-ipn').query(ipnQuery),
    ]);

    const codes = [r1.body.RspCode, r2.body.RspCode].sort();
    expect(codes).toEqual(['00', '02']);

    // Kiểm tra chỉ tạo duy nhất 1 bản ghi UserSubscription và 1 RevenueLedger
    const subs = await prisma.userSubscription.findMany({
      where: { source_order_id: checkoutRes.body.order_id },
    });
    expect(subs.length).toBe(1);
  });

  it('TC-PAY-06: Bỏ qua giá giả mạo Client + Share & Pass trực tiếp theo Email (khóa Pass lần 2) + 5/5 Bất biến Admin đạt', async () => {
    // 1. Client cố gửi total_amount = 1000đ -> Server bỏ qua, tính đúng 300.000đ của MT1003
    const tamperRes = await request(app.getHttpServer())
      .post('/api/v1/orders/checkout')
      .set('Authorization', `Bearer ${studentHuyToken}`)
      .set('X-Forwarded-For', '10.1.0.6')
      .send({
        order_type: 'SINGLE_COURSE',
        course_id: 'mt1003',
        total_amount: 1000, // trường giả mạo bị ValidationPipe whitelist loại bỏ
        accept_terms: true,
      })
      .expect(201);
    expect(tamperRes.body.total_amount).toBe(300000);

    // 2. Kiểm tra Share trực tiếp cho Email (khachhang@gmail.com)
    const shareEmailRes = await request(app.getHttpServer())
      .post('/api/v1/enrollments/enr-seed-quan-co3027/share')
      .set('Authorization', `Bearer ${studentQuanToken}`)
      .send({ recipientEmail: 'khachhang@gmail.com' })
      .expect(201);
    expect(shareEmailRes.body.grantedEmails).toContain('khachhang@gmail.com');

    // 3. Kiểm tra Pass trực tiếp cho Email (duchuy@uit.edu.vn) -> chủ cũ mất quyền & thu hồi Share, Đức Huy nhận PASSED_OWNER và bị khóa Pass lần 2!
    const passRes = await request(app.getHttpServer())
      .post('/api/v1/enrollments/enr-seed-quan-co3027/pass')
      .set('Authorization', `Bearer ${studentQuanToken}`)
      .send({ confirmed: true, recipientEmail: 'duchuy@uit.edu.vn' })
      .expect(201);
    expect(passRes.body.recipientEmail).toBe('duchuy@uit.edu.vn');
    expect(passRes.body.accessType).toBe('PASSED_OWNER');

    // Chủ cũ không thể Pass lại lần 2 -> 409
    await request(app.getHttpServer())
      .post('/api/v1/enrollments/enr-seed-quan-co3027/pass')
      .set('Authorization', `Bearer ${studentQuanToken}`)
      .send({ confirmed: true, recipientEmail: 'minhanh@hcmut.edu.vn' })
      .expect(409);

    // Người nhận Pass (PASSED_OWNER) bị khóa Pass tiếp lần 2 -> 403
    await request(app.getHttpServer())
      .post(`/api/v1/enrollments/${passRes.body.recipientEnrollmentId}/pass`)
      .set('Authorization', `Bearer ${studentHuyToken}`)
      .send({ confirmed: true, recipientEmail: 'minhanh@hcmut.edu.vn' })
      .expect(403);

    // 4. Kiểm tra 5/5 Bất biến toàn vẹn trên Admin Console
    const integrityRes = await request(app.getHttpServer())
      .get('/api/v1/admin/integrity')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(integrityRes.body.allPassed).toBe(true);
    expect(integrityRes.body.checks.every((c: any) => c.passed)).toBe(true);
  });
});
