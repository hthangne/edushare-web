import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

function encryptAes256Gcm(plaintext: string): string {
  const secret = process.env.KYC_ENCRYPTION_KEY || 'edushare-dev-aes256gcm-kyc-master-key-32bytes!';
  const key = crypto.createHash('sha256').update(secret).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export async function seedDatabase(client: PrismaClient = prisma) {
  const studentPasswordHash = await bcrypt.hash('EduShare@2026', 10);
  const instructorPasswordHash = await bcrypt.hash('Instructor@2026', 10);
  const adminPasswordHash = await bcrypt.hash('Admin@2026', 10);

  // 1. Seed Subscription Plans (Free, EduPlus 129k, EduTeam 59k)
  const plans = [
    {
      plan_id: 'plan-free',
      code: 'FREE',
      name: 'Gói Free Tiêu chuẩn',
      price: 0,
      duration_days: 3650,
      max_share_slots: 5,
      share_duration_minutes: 60,
      free_pass_quota: 1,
      description: '5 slot Share / phiên · 60 phút · 1 lượt Pass miễn phí / khóa',
    },
    {
      plan_id: 'plan-eduplus',
      code: 'EDU_PLUS',
      name: 'Gói EduPlus (Học kỳ 4 tháng)',
      price: 129000,
      duration_days: 120,
      max_share_slots: 10,
      share_duration_minutes: 180,
      free_pass_quota: 3,
      description: '10 slot Share / phiên · 3 giờ / phiên · 3 lượt Pass miễn phí',
    },
    {
      plan_id: 'plan-eduteam',
      code: 'EDU_TEAM',
      name: 'Gói EduTeam (Theo khóa học)',
      price: 59000,
      duration_days: 90,
      max_share_slots: 8,
      share_duration_minutes: 120,
      free_pass_quota: 2,
      description: '8 slot Share / phiên · 2 giờ / phiên · Tối ưu học nhóm',
    },
  ];

  for (const plan of plans) {
    await client.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: plan,
      create: plan,
    });
  }

  // 2. Seed Accounts (Admin, 2 Instructors, 4 Students for Group Buying & Share/Pass tests)
  const admin = await client.user.upsert({
    where: { edu_email: 'admin@hcmut.edu.vn' },
    update: { is_student_verified: true, student_edu_email: 'admin@hcmut.edu.vn' },
    create: {
      user_id: 'usr-admin-01',
      edu_email: 'admin@hcmut.edu.vn',
      is_student_verified: true,
      student_edu_email: 'admin@hcmut.edu.vn',
      university_code: 'HCMUT',
      school_name: 'ĐH Bách Khoa TP.HCM',
      full_name: 'Quản trị viên EduShare',
      short_name: 'Admin',
      password_hash: adminPasswordHash,
      role: 'ADMIN',
      current_plan: 'EDU_PLUS',
      is_verified: true,
      privacy_accepted_at: new Date(),
    },
  });

  const instructorNam = await client.user.upsert({
    where: { edu_email: 'nam.tran@hcmut.edu.vn' },
    update: {},
    create: {
      user_id: 'usr-inst-nam',
      edu_email: 'nam.tran@hcmut.edu.vn',
      university_code: 'HCMUT',
      school_name: 'ĐH Bách Khoa TP.HCM',
      full_name: 'ThS. Trần Hoàng Nam',
      short_name: 'Nam',
      password_hash: instructorPasswordHash,
      role: 'INSTRUCTOR',
      current_plan: 'FREE',
      is_verified: true,
      privacy_accepted_at: new Date(),
    },
  });

  const instructorBao = await client.user.upsert({
    where: { edu_email: 'bao.pham@uit.edu.vn' },
    update: {},
    create: {
      user_id: 'usr-inst-bao',
      edu_email: 'bao.pham@uit.edu.vn',
      university_code: 'UIT',
      school_name: 'ĐH Công nghệ Thông tin',
      full_name: 'ThS. Phạm Quốc Bảo',
      short_name: 'Bảo',
      password_hash: instructorPasswordHash,
      role: 'INSTRUCTOR',
      current_plan: 'FREE',
      is_verified: true,
      privacy_accepted_at: new Date(),
    },
  });

  // Seed encrypted KYC profile for Instructor Nam (AES-256-GCM)
  await client.instructorProfile.upsert({
    where: { user_id: instructorNam.user_id },
    update: {},
    create: {
      user_id: instructorNam.user_id,
      cccd_encrypted: encryptAes256Gcm('079201018492'),
      tax_code_encrypted: encryptAes256Gcm('8451920384'),
      bank_account_encrypted: encryptAes256Gcm('19036281940218'),
      bank_name: 'Techcombank CN TP.HCM',
      cccd_last4: '8492',
      bank_last4: '0218',
      verified_by_admin_id: admin.user_id,
      verified_at: new Date(),
    },
  });

  const students = [
    {
      user_id: 'usr-sv-quan',
      edu_email: 'minhquan@hcmut.edu.vn',
      university_code: 'HCMUT',
      school_name: 'ĐH Bách Khoa TP.HCM',
      full_name: 'Nguyễn Minh Quân',
      short_name: 'Quân',
    },
    {
      user_id: 'usr-sv-anh',
      edu_email: 'minhanh@hcmut.edu.vn',
      university_code: 'HCMUT',
      school_name: 'ĐH Bách Khoa TP.HCM',
      full_name: 'Trần Minh Anh',
      short_name: 'Anh',
    },
    {
      user_id: 'usr-sv-phuc',
      edu_email: 'hoangphuc@hcmut.edu.vn',
      university_code: 'HCMUT',
      school_name: 'ĐH Bách Khoa TP.HCM',
      full_name: 'Lê Hoàng Phúc',
      short_name: 'Phúc',
    },
    {
      user_id: 'usr-sv-huy',
      edu_email: 'duchuy@uit.edu.vn',
      university_code: 'UIT',
      school_name: 'ĐH Công nghệ Thông tin',
      full_name: 'Phạm Đức Huy',
      short_name: 'Huy',
    },
  ];

  for (const s of students) {
    await client.user.upsert({
      where: { edu_email: s.edu_email },
      update: { is_student_verified: true, student_edu_email: s.edu_email },
      create: {
        ...s,
        is_student_verified: true,
        student_edu_email: s.edu_email,
        password_hash: studentPasswordHash,
        role: 'STUDENT',
        current_plan: 'FREE',
        is_verified: true,
        privacy_accepted_at: new Date(),
      },
    });
  }

  // Seed 1 tài khoản Gmail phổ thông (chưa xác thực sinh viên) để test đăng ký Gmail & xác thực ưu đãi SV
  await client.user.upsert({
    where: { edu_email: 'khachhang@gmail.com' },
    update: {},
    create: {
      user_id: 'usr-gmail-demo',
      edu_email: 'khachhang@gmail.com',
      is_student_verified: false,
      student_edu_email: null,
      university_code: 'GENERAL',
      school_name: 'Tài khoản phổ thông (Gmail)',
      full_name: 'Trần Khách Hàng',
      short_name: 'Khách',
      password_hash: studentPasswordHash,
      role: 'STUDENT',
      current_plan: 'FREE',
      is_verified: true,
      privacy_accepted_at: new Date(),
    },
  });

  // 3. Seed 4 Courses matching existing Frontend catalog
  const coursesData = [
    {
      course_id: 'co3027',
      code: 'CO3027',
      category_label: 'E-COMMERCE',
      school: 'HCMUT',
      school_full: 'ĐH Bách Khoa TP.HCM',
      subtitle_tag: 'ÔN TẬP CHUYÊN SÂU',
      banner_theme: 'blue',
      title: 'Thương mại điện tử',
      full_title: 'Thương mại điện tử:\nTừ nền tảng đến ứng dụng',
      instructor_id: instructorNam.user_id,
      instructor_name: 'ThS. Trần Hoàng Nam',
      instructor_bio: 'ThS. Trần Hoàng Nam · Trợ giảng & mentor đồ án. Bài giảng bám sát đề cương CO3027, kèm slide tóm tắt và ngân hàng đề luyện tập.',
      rating: 4.9,
      review_count: 3,
      student_count: 1240,
      lesson_count: 6,
      chapter_count: 3,
      total_hours: '12 giờ video',
      semester: 'HK261',
      individual_price: 400000,
      group_price: 280000,
      group_size: 3,
      group3_discount: 30,
      group5_discount: 40,
      supports_pass: true,
      trailer_duration: '02:30',
      trailer_tagline: 'Hiểu mô hình. Nắm chiến lược. Làm chủ thương mại số.',
      overview_json: JSON.stringify([
        'Bám sát 100% đề cương môn CO3027 tại ĐH Bách Khoa TP.HCM (HK261).',
        'Phân tích sâu các mô hình B2B, B2C, C2C và chiến lược bảo mật – thanh toán trực tuyến.',
        'Hướng dẫn thiết kế trải nghiệm UI/UX, tích hợp VNPay Sandbox và giải đề thi mẫu.',
        'Hỗ trợ học nhóm qua Share ID hợp pháp và chuyển nhượng Pass sau khi hoàn thành ≥ 80%.',
      ]),
      materials_json: JSON.stringify([
        { id: 'm1', name: '01 · Slide tổng quan TMĐT.pdf', size: '2.4 MB', summary: 'Tóm tắt toàn bộ kiến thức Chương 1 CO3027.' },
        { id: 'm2', name: '02 · Bài tập mô hình kinh doanh & Bảo mật.pdf', size: '1.8 MB', summary: '15 bài tập phân tích B2B/B2C/C2C và OWASP Top 10.' },
        { id: 'm3', name: '03 · Đề cương CO3027.pdf', size: '940 KB', summary: 'Đề cương môn Thương mại điện tử HK261 — HCMUT.' },
      ]),
      chapters: [
        {
          chapter_id: 'co3027-ch1',
          number: '01',
          title: 'Tổng quan thương mại điện tử',
          meta: '3 bài · 75 phút',
          previewable: true,
          sort_order: 1,
          lessons: [
            {
              lesson_id: 'co3027-l1',
              number: '01',
              title: 'Tổng quan thương mại điện tử',
              duration: '18:24',
              chapter_label: 'BÀI 01 / 06 · CHƯƠNG 1',
              sort_order: 1,
              slides_json: JSON.stringify([
                { eyebrow: '01 / Khái niệm cốt lõi', heading: 'Thương mại điện tử là hoạt động mua, bán và trao đổi sản phẩm, dịch vụ qua mạng điện tử.', body: 'Ví dụ C2C–B2C: EduShare kết nối giảng viên và sinh viên; hỗ trợ mua nhóm, Share ID và chuyển nhượng Pass.' },
                { eyebrow: '02 / 8 đặc trưng công nghệ TMĐT', heading: 'Tính phổ biến, phạm vi toàn cầu, tiêu chuẩn chung, giàu thông tin và tương tác hai chiều.', body: 'Cá nhân hóa lộ trình ôn tập theo đúng mã môn đại học.' },
              ]),
            },
            {
              lesson_id: 'co3027-l2',
              number: '02',
              title: 'Thị trường số và hệ sinh thái',
              duration: '24:10',
              chapter_label: 'BÀI 02 / 06 · CHƯƠNG 1',
              sort_order: 2,
              slides_json: JSON.stringify([
                { eyebrow: '01 / Thị trường số', heading: 'Thị trường số giảm chi phí tìm kiếm, chi phí giao dịch và rào cản địa lý.', body: 'Cơ chế kiểm soát bản quyền bằng Signed URL động bảo vệ doanh thu giảng viên.' },
              ]),
            },
            {
              lesson_id: 'co3027-l3',
              number: '03',
              title: 'Các mô hình B2B, B2C và C2C',
              duration: '32:45',
              chapter_label: 'BÀI 03 / 06 · CHƯƠNG 1',
              sort_order: 3,
              slides_json: JSON.stringify([
                { eyebrow: '01 / Doanh thu 3 tầng', heading: 'Kết hợp mua khóa lẻ/nhóm, gói EduPlus/EduTeam và phí chuyển nhượng Pass.', body: 'Minh bạch phân bổ sổ cái doanh thu 75/25 và tuân thủ NĐ 52/2024.' },
              ]),
            },
          ],
        },
        {
          chapter_id: 'co3027-ch2',
          number: '02',
          title: 'Bảo mật hệ thống TMĐT & OWASP Top 10',
          meta: '2 bài · 60 phút',
          previewable: false,
          sort_order: 2,
          lessons: [
            {
              lesson_id: 'co3027-l4',
              number: '04',
              title: 'Xác thực .edu.vn, BCrypt, JWT & RBAC 2 tầng',
              duration: '28:15',
              chapter_label: 'BÀI 04 / 06 · CHƯƠNG 2',
              sort_order: 4,
              slides_json: JSON.stringify([
                { eyebrow: '01 / AuthN & AuthZ', heading: 'Bảo vệ tài khoản bằng BCrypt cost 10, OTP 6 số và Bearer JWT có JTI Blacklist.', body: 'Kiểm soát quyền theo USERS.role kết hợp ENROLLMENTS.access_type chống IDOR.' },
              ]),
            },
            {
              lesson_id: 'co3027-l5',
              number: '05',
              title: 'Phòng chống SQLi, XSS, CSRF & Race Condition',
              duration: '31:45',
              chapter_label: 'BÀI 05 / 06 · CHƯƠNG 2',
              sort_order: 5,
              slides_json: JSON.stringify([
                { eyebrow: '01 / Phòng vệ theo chiều sâu', heading: 'Parameterized Queries, Helmet CSP, Rate Limiting và khóa dòng PostgreSQL.', body: 'Đảm bảo tuyệt đối giới hạn slot Share ID và tính nguyên tử của giao dịch.' },
              ]),
            },
          ],
        },
        {
          chapter_id: 'co3027-ch3',
          number: '03',
          title: 'Tích hợp cổng thanh toán trực tuyến VNPay & Đối soát',
          meta: '1 bài · 35 phút',
          previewable: false,
          sort_order: 3,
          lessons: [
            {
              lesson_id: 'co3027-l6',
              number: '06',
              title: 'Kiến trúc IPN, HMAC-SHA512 & Atomic Idempotency',
              duration: '35:00',
              chapter_label: 'BÀI 06 / 06 · CHƯƠNG 3',
              sort_order: 6,
              slides_json: JSON.stringify([
                { eyebrow: '01 / Thanh toán an toàn', heading: 'Chữ ký HMAC-SHA512, timingSafeEqual và updateMany(status: PENDING) chống lặp IPN.', body: 'Đáp ứng tiêu chuẩn PCI-DSS SAQ A khi ủy thác nhập thẻ tại cổng thanh toán.' },
              ]),
            },
          ],
        },
      ],
    },
    {
      course_id: 'co2003',
      code: 'CO2003',
      category_label: 'DATA / ALGORITHMS',
      school: 'HCMUT',
      school_full: 'ĐH Bách Khoa TP.HCM',
      subtitle_tag: 'ÔN TẬP CHUYÊN SÂU',
      banner_theme: 'purple',
      title: 'Cấu trúc dữ liệu & Giải thuật',
      full_title: 'Cấu trúc dữ liệu & Giải thuật:\nChinh phục Lab & Thi cuối kỳ',
      instructor_id: instructorNam.user_id,
      instructor_name: 'ThS. Trần Hoàng Nam',
      instructor_bio: 'Chuyên hướng dẫn bài tập lớn C++ và thuật toán cây cân bằng, đồ thị chuẩn đề cương CO2003 HCMUT.',
      rating: 4.9,
      review_count: 1,
      student_count: 980,
      lesson_count: 3,
      chapter_count: 2,
      total_hours: '14 giờ video',
      semester: 'HK261',
      individual_price: 400000,
      group_price: 280000,
      group_size: 3,
      group3_discount: 30,
      group5_discount: 40,
      supports_pass: true,
      trailer_duration: '02:15',
      trailer_tagline: 'Hiểu bản chất con trỏ, cây cân bằng AVL và tối ưu độ phức tạp thuật toán.',
      overview_json: JSON.stringify([
        'Tổng hợp đầy đủ Linked List, Stack, Queue, BST, AVL Tree, Heap và Graph.',
        'Giải chi tiết 100% dạng bài tập Lab và Assignment chuẩn C++ của CO2003.',
      ]),
      materials_json: JSON.stringify([
        { id: 'c2-m1', name: '01 · Slide Cấu trúc dữ liệu C++.pdf', size: '3.1 MB', summary: 'Tóm tắt trực quan các cấu trúc dữ liệu tuyến tính và phi tuyến.' },
      ]),
      chapters: [
        {
          chapter_id: 'co2003-ch1',
          number: '01',
          title: 'Độ phức tạp thuật toán & Đệ quy',
          meta: '2 bài · 45 phút',
          previewable: true,
          sort_order: 1,
          lessons: [
            {
              lesson_id: 'co2003-l1',
              number: '01',
              title: 'Phân tích Big-O, Omega và Theta',
              duration: '20:15',
              chapter_label: 'BÀI 01 / 03 · CHƯƠNG 1',
              sort_order: 1,
              slides_json: JSON.stringify([{ eyebrow: '01 / Đánh giá thuật toán', heading: 'Tốc độ tăng trưởng O(1), O(log n), O(n log n) và O(n²).', body: 'Áp dụng Master Theorem giải nhanh trắc nghiệm giữa kỳ CO2003.' }]),
            },
            {
              lesson_id: 'co2003-l2',
              number: '02',
              title: 'Danh sách liên kết đơn & đôi trong C++',
              duration: '24:45',
              chapter_label: 'BÀI 02 / 03 · CHƯƠNG 1',
              sort_order: 2,
              slides_json: JSON.stringify([{ eyebrow: '02 / Con trỏ C++', heading: 'Quản lý bộ nhớ động an toàn tránh memory leak.', body: 'Mẫu cài đặt Linked List chuẩn bài Lab CO2003.' }]),
            },
          ],
        },
        {
          chapter_id: 'co2003-ch2',
          number: '02',
          title: 'Cây nhị phân tìm kiếm & Cây AVL',
          meta: '1 bài · 28 phút',
          previewable: false,
          sort_order: 2,
          lessons: [
            {
              lesson_id: 'co2003-l3',
              number: '03',
              title: 'Phép xoay đơn và xoay kép trên cây AVL',
              duration: '28:15',
              chapter_label: 'BÀI 03 / 03 · CHƯƠNG 2',
              sort_order: 3,
              slides_json: JSON.stringify([{ eyebrow: '01 / Cân bằng cây', heading: '4 trường hợp mất cân bằng LL, RR, LR, RL.', body: 'Ví dụ minh họa từng bước cập nhật hệ số cân bằng.' }]),
            },
          ],
        },
      ],
    },
    {
      course_id: 'mt1003',
      code: 'MT1003',
      category_label: 'CALCULUS 01',
      school: 'HCMUT',
      school_full: 'ĐH Bách Khoa TP.HCM',
      subtitle_tag: 'ÔN TẬP CHUYÊN SÂU',
      banner_theme: 'mint',
      title: 'Giải tích 1: Chinh phục cuối kỳ',
      full_title: 'Giải tích 1: Chinh phục cuối kỳ\n& Tổng ôn đề thi mẫu HCMUT',
      instructor_id: instructorNam.user_id,
      instructor_name: 'ThS. Trần Hoàng Nam',
      instructor_bio: 'Hệ thống hóa 100% dạng bài trắc nghiệm & tự luận Giải tích 1 cho sinh viên năm nhất HCMUT.',
      rating: 4.9,
      review_count: 1,
      student_count: 1560,
      lesson_count: 2,
      chapter_count: 1,
      total_hours: '10 giờ video',
      semester: 'HK261',
      individual_price: 300000,
      group_price: 210000,
      group_size: 3,
      group3_discount: 30,
      group5_discount: 40,
      supports_pass: true,
      trailer_duration: '02:00',
      trailer_tagline: 'Nắm trọn công thức giới hạn, đạo hàm, tích phân và phương trình vi phân.',
      overview_json: JSON.stringify([
        'Hệ thống hóa 100% dạng bài đề thi MT1003.',
        'Mẹo kiểm tra nhanh giới hạn, tích phân suy rộng và chuỗi số.',
      ]),
      materials_json: JSON.stringify([
        { id: 'm1-d1', name: '01 · Tờ công thức thần tốc MT1003.pdf', size: '1.2 MB', summary: 'Tóm tắt toàn bộ công thức MT1003 trên 4 trang A4.' },
      ]),
      chapters: [
        {
          chapter_id: 'mt1003-ch1',
          number: '01',
          title: 'Giới hạn, Liên tục & Khai triển Taylor',
          meta: '2 bài · 41 phút',
          previewable: true,
          sort_order: 1,
          lessons: [
            {
              lesson_id: 'mt1003-l1',
              number: '01',
              title: 'Vô cùng bé tương đương & Quy tắc L’Hôpital',
              duration: '19:40',
              chapter_label: 'BÀI 01 / 02 · CHƯƠNG 1',
              sort_order: 1,
              slides_json: JSON.stringify([{ eyebrow: '01 / Giới hạn', heading: 'Bảng VCB tương đương rút gọn nhanh trong 30 giây.', body: 'Lưu ý điều kiện áp dụng tránh triệt tiêu bậc thấp.' }]),
            },
            {
              lesson_id: 'mt1003-l2',
              number: '02',
              title: 'Khai triển Taylor & Maclaurin ứng dụng',
              duration: '21:15',
              chapter_label: 'BÀI 02 / 02 · CHƯƠNG 1',
              sort_order: 2,
              slides_json: JSON.stringify([{ eyebrow: '02 / Khai triển', heading: 'Ứng dụng chuỗi Taylor tính giới hạn dạng vô định.', body: 'Tổng hợp các câu thi cuối kỳ HCMUT 3 năm gần nhất.' }]),
            },
          ],
        },
      ],
    },
    {
      course_id: 'it004',
      code: 'IT004',
      category_label: 'DATABASES',
      school: 'UIT',
      school_full: 'ĐH Công nghệ Thông tin',
      subtitle_tag: 'ÔN TẬP CHUYÊN SÂU',
      banner_theme: 'amber',
      title: 'Cơ sở dữ liệu & SQL thực chiến',
      full_title: 'Cơ sở dữ liệu:\nMô hình ERD, Chuẩn hóa & Truy vấn SQL',
      instructor_id: instructorBao.user_id,
      instructor_name: 'ThS. Phạm Quốc Bảo',
      instructor_bio: 'ThS. Phạm Quốc Bảo · Giảng viên chuyên ngành Hệ thống thông tin, bám sát đề cương IT004 của UIT.',
      rating: 4.8,
      review_count: 1,
      student_count: 620,
      lesson_count: 2,
      chapter_count: 1,
      total_hours: '9 giờ video',
      semester: 'HK261',
      individual_price: 380000,
      group_price: 266000,
      group_size: 3,
      group3_discount: 30,
      group5_discount: 40,
      supports_pass: true,
      trailer_duration: '02:10',
      trailer_tagline: 'Thành thạo đại số quan hệ, chuẩn hóa 3NF/BCNF và truy vấn SQL tối ưu.',
      overview_json: JSON.stringify([
        'Bám sát đề cương IT004 tại ĐH Công nghệ Thông tin (UIT).',
        'Thực hành truy vấn SQL nâng cao, Trigger và bài tập chuẩn hóa 3NF/BCNF.',
      ]),
      materials_json: JSON.stringify([
        { id: 'it4-m1', name: '01 · Slide SQL & Đại số quan hệ.pdf', size: '2.1 MB', summary: 'Tổng hợp cú pháp SQL và bài tập mẫu UIT.' },
      ]),
      chapters: [
        {
          chapter_id: 'it004-ch1',
          number: '01',
          title: 'Mô hình thực thể kết hợp (ERD) & Đại số quan hệ',
          meta: '2 bài · 40 phút',
          previewable: true,
          sort_order: 1,
          lessons: [
            {
              lesson_id: 'it004-l1',
              number: '01',
              title: 'Chuyển đổi ERD sang lược đồ quan hệ chuẩn',
              duration: '20:10',
              chapter_label: 'BÀI 01 / 02 · CHƯƠNG 1',
              sort_order: 1,
              slides_json: JSON.stringify([{ eyebrow: '01 / Ánh xạ ERD', heading: 'Xử lý thực thể yếu và quan hệ nhiều-nhiều.', body: 'Áp dụng vào bài Lab 1–2 môn IT004 tại UIT.' }]),
            },
            {
              lesson_id: 'it004-l2',
              number: '02',
              title: 'Chuẩn hóa 1NF, 2NF, 3NF và BCNF',
              duration: '19:50',
              chapter_label: 'BÀI 02 / 02 · CHƯƠNG 1',
              sort_order: 2,
              slides_json: JSON.stringify([{ eyebrow: '02 / Chuẩn hóa', heading: 'Tìm khóa ứng viên và khử phụ thuộc hàm bắc cầu.', body: 'Đảm bảo không mất thông tin khi tách bảng.' }]),
            },
          ],
        },
      ],
    },
  ];

  for (const c of coursesData) {
    const { chapters, ...courseFields } = c;
    await client.course.upsert({
      where: { course_id: courseFields.course_id },
      update: courseFields,
      create: courseFields,
    });

    for (const ch of chapters) {
      const { lessons, ...chFields } = ch;
      await client.chapter.upsert({
        where: { chapter_id: chFields.chapter_id },
        update: { ...chFields, course_id: courseFields.course_id },
        create: { ...chFields, course_id: courseFields.course_id },
      });

      for (const l of lessons) {
        await client.lesson.upsert({
          where: { lesson_id: l.lesson_id },
          update: { ...l, chapter_id: chFields.chapter_id },
          create: { ...l, chapter_id: chFields.chapter_id },
        });
      }
    }
  }

  // 4. Seed 1 historical PAID order + Enrollment + Active Share ID (EDU8X2K9) for demo student Minh Quân
  const seedOrder = await client.order.upsert({
    where: { transaction_ref: 'ES-261001' },
    update: {},
    create: {
      order_id: 'ord-seed-001',
      transaction_ref: 'ES-261001',
      buyer_id: 'usr-sv-quan',
      course_id: 'co3027',
      order_type: 'SINGLE_COURSE',
      payment_method: 'VNPAY',
      quantity: 1,
      original_amount: 400000,
      discount_amount: 0,
      total_amount: 400000,
      status: 'PAID',
      expires_at: new Date(Date.now() + 15 * 60 * 1000),
      gateway_txn_no: '14582910',
      gateway_response_code: '00',
      paid_at: new Date(),
    },
  });

  const existingHistory = await client.orderStatusHistory.findFirst({
    where: { order_id: seedOrder.order_id, to_status: 'PAID' },
  });
  const seedCreatedAt = new Date(Date.now() - 60 * 1000);
  const seedPaidAt = new Date();
  if (!existingHistory) {
    await client.orderStatusHistory.createMany({
      data: [
        {
          order_id: seedOrder.order_id,
          from_status: null,
          to_status: 'PENDING',
          actor_type: 'USER',
          actor_id: 'usr-sv-quan',
          note: 'Khởi tạo đơn hàng CO3027',
          created_at: seedCreatedAt,
        },
        {
          order_id: seedOrder.order_id,
          from_status: 'PENDING',
          to_status: 'PAID',
          actor_type: 'VNPAY_IPN',
          note: 'VNPay IPN xác nhận thành công (00)',
          created_at: seedPaidAt,
        },
      ],
    });
  } else {
    // Đảm bảo mốc thời gian PENDING luôn đứng trước PAID trên PostgreSQL
    await client.orderStatusHistory.updateMany({
      where: { order_id: seedOrder.order_id, to_status: 'PENDING', from_status: null },
      data: { created_at: new Date(existingHistory.created_at.getTime() - 60 * 1000) },
    });
  }

  await client.revenueLedger.upsert({
    where: { order_id: seedOrder.order_id },
    update: {},
    create: {
      order_id: seedOrder.order_id,
      instructor_id: instructorNam.user_id,
      gross_amount: 400000,
      instructor_share: 300000,
      platform_share: 100000,
      share_ratio_note: '75% Giảng viên / 25% EduShare (Mua khóa học)',
    },
  });

  const seedEnrollment = await client.enrollment.upsert({
    where: {
      user_id_course_id_source_order_id: {
        user_id: 'usr-sv-quan',
        course_id: 'co3027',
        source_order_id: seedOrder.order_id,
      },
    },
    update: {
      is_active: true,
      is_passed: false,
      access_type: 'OWNER',
    },
    create: {
      enrollment_id: 'enr-seed-quan-co3027',
      user_id: 'usr-sv-quan',
      course_id: 'co3027',
      source_order_id: seedOrder.order_id,
      access_type: 'OWNER',
      is_active: true,
      is_passed: false,
    },
  });

  // Reset any previous demo PASS token & recipient enrollment for idempotent re-seeding
  await client.shareToken.deleteMany({
    where: { enrollment_id: seedEnrollment.enrollment_id, token_type: 'PASS' },
  });
  await client.enrollment.deleteMany({
    where: { user_id: 'usr-sv-huy', course_id: 'co3027', access_type: 'PASSED_OWNER' },
  });

  // Mark 5/6 lessons complete (>80%) so demo student can test Pass flow immediately
  for (const lid of ['co3027-l1', 'co3027-l2', 'co3027-l3', 'co3027-l4', 'co3027-l5']) {
    await client.lessonProgress.upsert({
      where: {
        enrollment_id_lesson_id: {
          enrollment_id: seedEnrollment.enrollment_id,
          lesson_id: lid,
        },
      },
      update: {},
      create: {
        enrollment_id: seedEnrollment.enrollment_id,
        lesson_id: lid,
      },
    });
  }

  // Seed active Share ID EDU8X2K9 (valid 60 minutes from seed, reset slots cleanly for tests)
  await client.shareParticipant.deleteMany({
    where: { token_id: 'tok-seed-edu8x2k9' },
  });
  await client.shareToken.upsert({
    where: { code: 'EDU8X2K9' },
    update: {
      expires_at: new Date(Date.now() + 60 * 60 * 1000),
      status: 'ACTIVE',
      current_activations: 0,
    },
    create: {
      token_id: 'tok-seed-edu8x2k9',
      code: 'EDU8X2K9',
      token_type: 'SHARE',
      enrollment_id: seedEnrollment.enrollment_id,
      course_id: 'co3027',
      owner_id: 'usr-sv-quan',
      max_activations: 5,
      current_activations: 0,
      duration_minutes: 60,
      expires_at: new Date(Date.now() + 60 * 60 * 1000),
      status: 'ACTIVE',
    },
  });

  // Seed 1 review from verified owner
  await client.review.upsert({
    where: {
      course_id_user_id: { course_id: 'co3027', user_id: 'usr-sv-quan' },
    },
    update: {},
    create: {
      course_id: 'co3027',
      user_id: 'usr-sv-quan',
      rating: 5.0,
      content: 'Bài giảng bám sát đề cương CO3027 HCMUT, phần bảo mật OWASP và tích hợp VNPay cực kỳ dễ hiểu.',
      reviewer_badge: 'OWNER',
    },
  });

  console.log('[seed] EduShare database seeded successfully.');
  console.log('[seed] Demo Accounts:');
  console.log('  - Student 1 : minhquan@hcmut.edu.vn / EduShare@2026 (Owner CO3027)');
  console.log('  - Student 2 : minhanh@hcmut.edu.vn  / EduShare@2026');
  console.log('  - Student 3 : hoangphuc@hcmut.edu.vn / EduShare@2026');
  console.log('  - Student 4 : duchuy@uit.edu.vn     / EduShare@2026');
  console.log('  - Instructor: nam.tran@hcmut.edu.vn / Instructor@2026');
  console.log('  - Admin     : admin@hcmut.edu.vn    / Admin@2026');
}

if (require.main === module) {
  seedDatabase()
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
