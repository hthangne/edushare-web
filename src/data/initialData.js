export const UNIVERSITY_DOMAINS = {
  'hcmut.edu.vn': { code: 'HCMUT', name: 'ĐH Bách Khoa TP.HCM' },
  'uit.edu.vn': { code: 'UIT', name: 'ĐH Công nghệ Thông tin' },
  'hcmus.edu.vn': { code: 'HCMUS', name: 'ĐH Khoa học Tự nhiên' },
  'uel.edu.vn': { code: 'UEL', name: 'ĐH Kinh tế - Luật' },
  'hust.edu.vn': { code: 'HUST', name: 'ĐH Bách Khoa Hà Nội' },
};

export function detectUniversity(email) {
  if (!email || !email.includes('@')) return null;
  const domain = email.trim().toLowerCase().split('@')[1];
  if (!domain) return null;
  if (UNIVERSITY_DOMAINS[domain]) {
    return UNIVERSITY_DOMAINS[domain];
  }
  if (domain.endsWith('.edu.vn') && domain.length > 7) {
    const prefix = domain.replace('.edu.vn', '').toUpperCase();
    return { code: prefix, name: `Trường ĐH (${prefix})` };
  }
  return null;
}

export function extractStudentName(email) {
  if (!email || !email.includes('@')) return { shortName: 'Quân', fullName: 'Nguyễn Minh Quân' };
  const local = email.split('@')[0].toLowerCase();
  if (local === 'minhquan') {
    return { shortName: 'Quân', fullName: 'Nguyễn Minh Quân' };
  }
  const clean = local.replace(/[._0-9-]+/g, ' ').trim();
  if (!clean) return { shortName: 'Sinh viên', fullName: 'Sinh viên EduShare' };
  const parts = clean.split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  const shortName = parts[parts.length - 1];
  return { shortName, fullName: parts.join(' ') };
}

export function formatVND(amount) {
  if (amount === null || amount === undefined) return '—';
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const INITIAL_COURSES = [
  {
    id: 'co3027',
    code: 'CO3027',
    categoryLabel: 'E-COMMERCE',
    school: 'HCMUT',
    schoolFull: 'ĐH Bách Khoa TP.HCM',
    subtitleTag: 'ÔN TẬP CHUYÊN SÂU',
    bannerTheme: 'blue',
    title: 'Thương mại điện tử',
    fullTitle: 'Thương mại điện tử:\nTừ nền tảng đến ứng dụng',
    instructor: 'ThS. Trần Hoàng Nam',
    instructorBio:
      'ThS. Trần Hoàng Nam · Trợ giảng & mentor đồ án. Bài giảng bám sát đề cương CO3027, kèm slide tóm tắt và ngân hàng đề luyện tập.',
    rating: 4.9,
    reviewCount: 128,
    studentCount: 1240,
    lessonCount: 24,
    chapterCount: 6,
    totalHours: '12 giờ video',
    semester: 'HK261',
    individualPrice: 500000,
    groupPrice: 350000,
    groupSize: 3,
    discountPercent: 30,
    shareSlots: 5,
    shareDurationMinutes: 60,
    supportsPass: true,
    trailerDuration: '02:30',
    trailerTagline: 'Hiểu mô hình. Nắm chiến lược. Làm chủ thương mại số.',
    overview: [
      'Bám sát 100% đề cương môn CO3027 tại ĐH Bách Khoa TP.HCM (HK261).',
      'Phân tích sâu các mô hình B2B, B2C, C2C và chiến lược tối ưu tỷ lệ chuyển đổi (CRO).',
      'Hướng dẫn thiết kế trải nghiệm UI/UX, thanh toán điện tử và giải đề thi mẫu các năm gần nhất.',
      'Hỗ trợ học nhóm qua Share ID hợp pháp và chuyển nhượng Pass sau khi kết thúc môn.',
    ],
    chapters: [
      {
        id: 'ch1',
        number: '01',
        title: 'Tổng quan thương mại điện tử',
        meta: '4 bài · 90 phút',
        previewable: true,
        lessons: [
          {
            id: 'co3027-l1',
            number: '01',
            title: 'Tổng quan thương mại điện tử',
            duration: '18:24',
            chapterLabel: 'BÀI 01 / 24 · CHƯƠNG 1',
            slides: [
              {
                eyebrow: '01 / Khái niệm cốt lõi',
                heading: 'Thương mại điện tử là hoạt động mua, bán và trao đổi sản phẩm, dịch vụ qua các mạng điện tử.',
                body: 'Ví dụ C2C: EduShare kết nối mentor và sinh viên; hỗ trợ mua nhóm, chia sẻ có giới hạn và chuyển nhượng quyền học.',
              },
              {
                eyebrow: '02 / 8 đặc trưng của công nghệ TMĐT',
                heading: 'Tính phổ biến, phạm vi toàn cầu, tiêu chuẩn chung, giàu thông tin và tương tác hai chiều.',
                body: 'Giảm bất cân xứng thông tin và cho phép cá nhân hóa trải nghiệm học tập theo đúng mã môn đại học.',
              },
              {
                eyebrow: '03 / Ứng dụng tại Việt Nam',
                heading: 'Thị trường EdTech & thanh toán ví điện tử tăng trưởng mạnh trong nhóm sinh viên đại học.',
                body: 'Tích hợp MoMo, ZaloPay và VNPay QR giúp rút ngắn quy trình hoàn tất đơn hàng xuống dưới 3 bước.',
              },
            ],
          },
          {
            id: 'co3027-l2',
            number: '02',
            title: 'Thị trường số và hệ sinh thái',
            duration: '24:10',
            chapterLabel: 'BÀI 02 / 24 · CHƯƠNG 1',
            slides: [
              {
                eyebrow: '01 / Thị trường số',
                heading: 'Thị trường số giảm chi phí tìm kiếm, chi phí giao dịch và loại bỏ rào cản địa lý.',
                body: 'Sinh viên tại HCMUT có thể tìm đúng khóa học bám sát đề cương CO3027 chỉ trong vài giây.',
              },
              {
                eyebrow: '02 / Hệ sinh thái đa bên',
                heading: 'Kết nối chặt chẽ giữa Giảng viên/Mentor, Sinh viên mua chung và Người nhận Share ID.',
                body: 'Cơ chế kiểm soát bản quyền bằng thời lượng và giới hạn slot bảo vệ doanh thu giảng viên.',
              },
            ],
          },
          {
            id: 'co3027-l3',
            number: '03',
            title: 'Các mô hình B2B, B2C và C2C',
            duration: '32:45',
            chapterLabel: 'BÀI 03 / 24 · CHƯƠNG 1',
            slides: [
              {
                eyebrow: '01 / Phân loại mô hình TMĐT',
                heading: 'So sánh mô hình doanh thu giao dịch, gói thành viên (Subscription) và sàn C2C.',
                body: 'EduShare kết hợp bán khóa học giá cố định, ưu đãi mua nhóm 30% và nâng cấp gói Pro mở rộng slot Share.',
              },
              {
                eyebrow: '02 / Giá trị khác biệt (UVP)',
                heading: 'Chia sẻ hợp pháp thay cho dùng chung mật khẩu lén lút.',
                body: 'Minh bạch quyền học, tôn trọng bản quyền nội dung số của giảng viên.',
              },
            ],
          },
          {
            id: 'co3027-l4',
            number: '04',
            title: 'Phân tích chuỗi giá trị và bài tập chương 1',
            duration: '14:41',
            chapterLabel: 'BÀI 04 / 24 · CHƯƠNG 1',
            slides: [
              {
                eyebrow: '01 / Chuỗi giá trị số',
                heading: 'Tối ưu từng điểm chạm từ khám phá khóa học đến hoàn tất thanh toán và giữ chân người học.',
                body: 'Ôn tập các câu hỏi trắc nghiệm và tình huống thực tế cho bài kiểm tra giữa kỳ CO3027.',
              },
            ],
          },
        ],
      },
      {
        id: 'ch2',
        number: '02',
        title: 'Mô hình kinh doanh số & C2C',
        meta: '5 bài · 120 phút',
        previewable: false,
        lessons: [
          { id: 'co3027-l5', number: '05', title: '8 yếu tố cốt lõi của mô hình kinh doanh số', duration: '22:15', chapterLabel: 'BÀI 05 / 24 · CHƯƠNG 2' },
          { id: 'co3027-l6', number: '06', title: 'Phân tích đối thủ & định vị giá trị', duration: '25:00', chapterLabel: 'BÀI 06 / 24 · CHƯƠNG 2' },
          { id: 'co3027-l7', number: '07', title: 'Hiệu ứng mạng lưới trên sàn C2C', duration: '24:30', chapterLabel: 'BÀI 07 / 24 · CHƯƠNG 2' },
          { id: 'co3027-l8', number: '08', title: 'Mô hình định giá Freemium & Group Buying', duration: '26:10', chapterLabel: 'BÀI 08 / 24 · CHƯƠNG 2' },
          { id: 'co3027-l9', number: '09', title: 'Case study: Thiết kế sàn EduShare', duration: '22:05', chapterLabel: 'BÀI 09 / 24 · CHƯƠNG 2' },
        ],
      },
      {
        id: 'ch3',
        number: '03',
        title: 'Tư duy thiết kế & tối ưu UI/UX',
        meta: '4 bài · 100 phút',
        previewable: false,
        lessons: [
          { id: 'co3027-l10', number: '10', title: 'Persona, Empathy Map và POV', duration: '24:20', chapterLabel: 'BÀI 10 / 24 · CHƯƠNG 3' },
          { id: 'co3027-l11', number: '11', title: 'Kiến trúc thông tin (Sitemap) & User Flow', duration: '26:40', chapterLabel: 'BÀI 11 / 24 · CHƯƠNG 3' },
          { id: 'co3027-l12', number: '12', title: 'Hệ thống thiết kế (Design System) & WCAG AA', duration: '25:15', chapterLabel: 'BÀI 12 / 24 · CHƯƠNG 3' },
          { id: 'co3027-l13', number: '13', title: 'Kiểm thử khả năng sử dụng (SUS & Usability Testing)', duration: '23:45', chapterLabel: 'BÀI 13 / 24 · CHƯƠNG 3' },
        ],
      },
    ],
    materials: [
      { id: 'm1', name: '01 · Slide tổng quan TMĐT.pdf', size: '2.4 MB', summary: 'Tóm tắt toàn bộ kiến thức Chương 1 CO3027: khái niệm, đặc trưng công nghệ TMĐT và hệ sinh thái số.' },
      { id: 'm2', name: '02 · Bài tập mô hình kinh doanh.pdf', size: '1.8 MB', summary: '15 bài tập phân tích mô hình B2B, B2C, C2C và tính toán chi phí mua nhóm kèm đáp án chi tiết.' },
      { id: 'm3', name: '03 · Đề cương CO3027.pdf', size: '940 KB', summary: 'Đề cương môn Thương mại điện tử HK261 — ĐH Bách Khoa TP.HCM và cấu trúc đề thi cuối kỳ.' },
    ],
    reviews: [
      { id: 'r1', author: 'Nguyễn Minh Quân', school: 'HCMUT · K23', rating: 5, date: '2 ngày trước', content: 'Bài giảng bám sát đúng đề cương CO3027 của trường. Mình mua nhóm 3 bạn chỉ tốn 350k/người, ôn thi giữa kỳ cực kỳ nhẹ đầu.' },
      { id: 'r2', author: 'Lê Hoàng Phúc', school: 'HCMUT · K22', rating: 5, date: '1 tuần trước', content: 'Tính năng Share ID học nhóm rất tiện khi cả nhóm ngồi thảo luận bài tập lớn cùng nhau mà không cần đưa mật khẩu.' },
      { id: 'r3', author: 'Trần Minh Anh', school: 'HCMUT · K23', rating: 4.8, date: '2 tuần trước', content: 'Slide tóm tắt ngắn gọn, thầy Nam giải thích rõ ràng các case study thực tế và có ngân hàng đề mẫu rất sát.' },
    ],
  },
  {
    id: 'co2003',
    code: 'CO2003',
    categoryLabel: 'DATA / ALGORITHMS',
    school: 'HCMUT',
    schoolFull: 'ĐH Bách Khoa TP.HCM',
    subtitleTag: 'ÔN TẬP CHUYÊN SÂU',
    bannerTheme: 'purple',
    title: 'Cấu trúc dữ liệu & Giải thuật',
    fullTitle: 'Cấu trúc dữ liệu & Giải thuật:\nChinh phục Lab & Thi cuối kỳ',
    instructor: 'Mentor Nguyễn Anh Tuấn',
    instructorBio:
      'Mentor Nguyễn Anh Tuấn · Top 1% Khoa Khoa học & Kỹ thuật Máy tính HCMUT. Chuyên hướng dẫn bài tập lớn C++ và thuật toán cây, đồ thị.',
    rating: 4.9,
    reviewCount: 128,
    studentCount: 980,
    lessonCount: 24,
    chapterCount: 6,
    totalHours: '14 giờ video',
    semester: 'HK261',
    individualPrice: 400000,
    groupPrice: 280000,
    groupSize: 3,
    discountPercent: 30,
    shareSlots: 5,
    shareDurationMinutes: 60,
    supportsPass: true,
    trailerDuration: '02:15',
    trailerTagline: 'Hiểu bản chất con trỏ, cây cân bằng và tối ưu độ phức tạp thuật toán.',
    overview: [
      'Tổng hợp đầy đủ Linked List, Stack, Queue, BST, AVL Tree, Heap và Graph.',
      'Giải chi tiết 100% dạng bài tập Lab và Assignment chuẩn C++ của CO2003.',
      'Mẹo debug nhanh lỗi memory leak và tối ưu thời gian chạy trên hệ thống chấm tự động.',
    ],
    chapters: [
      {
        id: 'c2-ch1',
        number: '01',
        title: 'Độ phức tạp thuật toán & Đệ quy',
        meta: '4 bài · 85 phút',
        previewable: true,
        lessons: [
          {
            id: 'co2003-l1',
            number: '01',
            title: 'Phân tích Big-O, Omega và Theta',
            duration: '20:15',
            chapterLabel: 'BÀI 01 / 24 · CHƯƠNG 1',
            slides: [
              {
                eyebrow: '01 / Đánh giá thuật toán',
                heading: 'Hiểu nhanh tốc độ tăng trưởng O(1), O(log n), O(n log n) và O(n²).',
                body: 'Áp dụng phương pháp Master Theorem để giải nhanh các câu hỏi trắc nghiệm giữa kỳ CO2003.',
              },
            ],
          },
          { id: 'co2003-l2', number: '02', title: 'Đệ quy & Quy hoạch động nhập môn', duration: '22:30', chapterLabel: 'BÀI 02 / 24 · CHƯƠNG 1' },
          { id: 'co2003-l3', number: '03', title: 'Danh sách liên kết đơn & đôi trong C++', duration: '24:45', chapterLabel: 'BÀI 03 / 24 · CHƯƠNG 1' },
        ],
      },
      {
        id: 'c2-ch2',
        number: '02',
        title: 'Cây nhị phân tìm kiếm & Cây AVL',
        meta: '5 bài · 130 phút',
        previewable: false,
        lessons: [
          { id: 'co2003-l4', number: '04', title: 'Thao tác thêm, xóa, duyệt cây BST', duration: '26:00', chapterLabel: 'BÀI 04 / 24 · CHƯƠNG 2' },
          { id: 'co2003-l5', number: '05', title: 'Phép xoay đơn và xoay kép trên cây AVL', duration: '28:15', chapterLabel: 'BÀI 05 / 24 · CHƯƠNG 2' },
        ],
      },
      {
        id: 'c2-ch3',
        number: '03',
        title: 'Bảng băm, Heap & Thuật toán Đồ thị',
        meta: '4 bài · 110 phút',
        previewable: false,
        lessons: [
          { id: 'co2003-l6', number: '06', title: 'BFS, DFS và thuật toán Dijkstra', duration: '27:40', chapterLabel: 'BÀI 06 / 24 · CHƯƠNG 3' },
        ],
      },
    ],
    materials: [
      { id: 'c2-m1', name: '01 · Slide Cấu trúc dữ liệu C++.pdf', size: '3.1 MB', summary: 'Tóm tắt trực quan các cấu trúc dữ liệu tuyến tính và phi tuyến.' },
      { id: 'c2-m2', name: '02 · Bộ 50 bài tập cây AVL & Heap.pdf', size: '1.6 MB', summary: 'Kèm hình vẽ từng bước cân bằng cây và mã nguồn mẫu.' },
      { id: 'c2-m3', name: '03 · Đề thi mẫu CO2003 (HK242-252).pdf', size: '2.0 MB', summary: 'Tuyển tập đề thi cuối kỳ kèm lời giải chi tiết.' },
    ],
    reviews: [
      { id: 'c2-r1', author: 'Đức Huy', school: 'HCMUT · K23', rating: 5, date: '4 ngày trước', content: 'Phần cây AVL và Splay Tree giải thích siêu dễ hiểu, pass môn ngon lành với 8.8 điểm!' },
    ],
  },
  {
    id: 'mt1003',
    code: 'MT1003',
    categoryLabel: 'CALCULUS 01',
    school: 'HCMUT',
    schoolFull: 'ĐH Bách Khoa TP.HCM',
    subtitleTag: 'ÔN TẬP CHUYÊN SÂU',
    bannerTheme: 'mint',
    title: 'Giải tích 1: Chinh phục cuối kỳ',
    fullTitle: 'Giải tích 1: Chinh phục cuối kỳ\n& Tổng ôn đề thi mẫu HCMUT',
    instructor: 'Mentor Lê Minh Anh',
    instructorBio:
      'Mentor Lê Minh Anh · 4 năm kinh nghiệm ôn thi Giải tích 1, Giải tích 2 và Đại số tuyến tính cho sinh viên năm nhất HCMUT.',
    rating: 4.9,
    reviewCount: 128,
    studentCount: 1560,
    lessonCount: 24,
    chapterCount: 5,
    totalHours: '10 giờ video',
    semester: 'HK261',
    individualPrice: 300000,
    groupPrice: 210000,
    groupSize: 3,
    discountPercent: 30,
    shareSlots: 5,
    shareDurationMinutes: 60,
    supportsPass: true,
    trailerDuration: '02:00',
    trailerTagline: 'Nắm trọn công thức giới hạn, đạo hàm, tích phân và phương trình vi phân.',
    overview: [
      'Hệ thống hóa 100% dạng bài xuất hiện trong đề thi trắc nghiệm và tự luận MT1003.',
      'Mẹo bấm máy tính Casio kiểm tra nhanh giới hạn, tích phân suy rộng và chuỗi số.',
      'Tặng bộ 10 đề thi thử sát chuẩn Bách Khoa có chấm điểm và video chữa chi tiết.',
    ],
    chapters: [
      {
        id: 'm1-ch1',
        number: '01',
        title: 'Giới hạn, Liên tục & Khai triển Taylor',
        meta: '5 bài · 95 phút',
        previewable: true,
        lessons: [
          {
            id: 'mt1003-l1',
            number: '01',
            title: 'Vô cùng bé tương đương & Quy tắc L’Hôpital',
            duration: '19:40',
            chapterLabel: 'BÀI 01 / 24 · CHƯƠNG 1',
            slides: [
              {
                eyebrow: '01 / Mẹo tính nhanh giới hạn',
                heading: 'Sử dụng bảng vô cùng bé tương đương để rút gọn biểu thức phức tạp trong 30 giây.',
                body: 'Lưu ý các điều kiện không được thay thế VCB trong phép cộng/trừ khi triệt tiêu bậc thấp.',
              },
            ],
          },
          { id: 'mt1003-l2', number: '02', title: 'Khai triển Taylor & Maclaurin ứng dụng', duration: '21:15', chapterLabel: 'BÀI 02 / 24 · CHƯƠNG 1' },
          { id: 'mt1003-l3', number: '03', title: 'Khảo sát hàm tham số và tọa độ cực', duration: '23:10', chapterLabel: 'BÀI 03 / 24 · CHƯƠNG 1' },
        ],
      },
      {
        id: 'm1-ch2',
        number: '02',
        title: 'Tích phân xác định & Tích phân suy rộng',
        meta: '5 bài · 110 phút',
        previewable: false,
        lessons: [
          { id: 'mt1003-l4', number: '04', title: 'Tiêu chuẩn hội tụ tích phân suy rộng loại 1 & 2', duration: '24:00', chapterLabel: 'BÀI 04 / 24 · CHƯƠNG 2' },
        ],
      },
      {
        id: 'm1-ch3',
        number: '03',
        title: 'Phương trình vi phân cấp 1 & cấp 2',
        meta: '4 bài · 90 phút',
        previewable: false,
        lessons: [
          { id: 'mt1003-l5', number: '05', title: 'Giải nhanh PTVP tuyến tính cấp 2 hệ số hằng', duration: '25:20', chapterLabel: 'BÀI 05 / 24 · CHƯƠNG 3' },
        ],
      },
    ],
    materials: [
      { id: 'm1-d1', name: '01 · Tờ công thức thần tốc MT1003.pdf', size: '1.2 MB', summary: 'Tóm tắt toàn bộ công thức đạo hàm, tích phân, khai triển và PTVP trên 4 trang A4.' },
      { id: 'm1-d2', name: '02 · Tuyển tập 10 đề thi cuối kỳ HCMUT.pdf', size: '2.9 MB', summary: 'Đầy đủ lời giải chi tiết từng câu tự luận và trắc nghiệm.' },
    ],
    reviews: [
      { id: 'm1-r1', author: 'Phạm Bảo Khang', school: 'HCMUT · K25', rating: 5, date: '5 ngày trước', content: 'Cứu cánh mùa thi cuối kỳ! Giá nhóm 210k quá ổn, học xong mình còn Pass lại được cho bạn khóa sau.' },
    ],
  },
  {
    id: 'it004',
    code: 'IT004',
    categoryLabel: 'DATABASES',
    school: 'UIT',
    schoolFull: 'ĐH Công nghệ Thông tin',
    subtitleTag: 'ÔN TẬP CHUYÊN SÂU',
    bannerTheme: 'amber',
    title: 'Cơ sở dữ liệu & SQL thực chiến',
    fullTitle: 'Cơ sở dữ liệu:\nMô hình ERD, Chuẩn hóa & Truy vấn SQL',
    instructor: 'ThS. Phạm Quốc Bảo',
    instructorBio:
      'ThS. Phạm Quốc Bảo · Giảng viên thỉnh giảng chuyên ngành Hệ thống thông tin. Bài giảng bám sát đề cương IT004 của UIT.',
    rating: 4.8,
    reviewCount: 94,
    studentCount: 620,
    lessonCount: 20,
    chapterCount: 5,
    totalHours: '9 giờ video',
    semester: 'HK261',
    individualPrice: 380000,
    groupPrice: 266000,
    groupSize: 3,
    discountPercent: 30,
    shareSlots: 5,
    shareDurationMinutes: 60,
    supportsPass: true,
    trailerDuration: '02:10',
    trailerTagline: 'Thành thạo đại số quan hệ, chuẩn hóa 3NF/BCNF và viết truy vấn SQL tối ưu.',
    overview: [
      'Bám sát đề cương IT004 tại ĐH Công nghệ Thông tin (UIT).',
      'Thực hành viết truy vấn SQL nâng cao, Trigger, Stored Procedure và bài tập chuẩn hóa.',
    ],
    chapters: [
      {
        id: 'it4-ch1',
        number: '01',
        title: 'Mô hình thực thể kết hợp (ERD) & Đại số quan hệ',
        meta: '4 bài · 80 phút',
        previewable: true,
        lessons: [
          {
            id: 'it004-l1',
            number: '01',
            title: 'Chuyển đổi ERD sang lược đồ quan hệ chuẩn',
            duration: '20:10',
            chapterLabel: 'BÀI 01 / 20 · CHƯƠNG 1',
            slides: [
              {
                eyebrow: '01 / Quy tắc ánh xạ ERD',
                heading: 'Xử lý thực thể yếu, quan hệ nhiều-nhiều và thuộc tính đa trị chính xác.',
                body: 'Áp dụng trực tiếp vào bài thực hành Lab 1-2 môn IT004 tại UIT.',
              },
            ],
          },
        ],
      },
    ],
    materials: [
      { id: 'it4-m1', name: '01 · Slide SQL & Đại số quan hệ.pdf', size: '2.1 MB', summary: 'Tổng hợp cú pháp SQL chuẩn SQL Server và bài tập mẫu UIT.' },
    ],
    reviews: [
      { id: 'it4-r1', author: 'Ngô Minh Thư', school: 'UIT · K19', rating: 4.8, date: '1 tuần trước', content: 'Học nhóm 3 đứa trước tuần thi thực hành cực kỳ hiệu quả.' },
    ],
  },
];

export const INITIAL_STATE = {
  user: {
    verified: false,
    email: 'minhquan@hcmut.edu.vn',
    shortName: 'Quân',
    fullName: 'Nguyễn Minh Quân',
    schoolCode: 'HCMUT',
    schoolName: 'ĐH Bách Khoa TP.HCM',
    plan: 'free', // 'free' | 'pro'
  },
  courses: INITIAL_COURSES,
  enrollments: {
    co3027: {
      courseId: 'co3027',
      status: 'active', // 'active' | 'passed'
      purchasedMode: 'group',
      orderId: 'ES-261027',
      completedLessonIds: [
        'co3027-l2',
        'co3027-l3',
        'co3027-l4',
        'co3027-l5',
        'co3027-l6',
        'co3027-l7',
        'co3027-l8',
        'co3027-l9',
      ],
      shareSession: {
        code: 'EDU8X2K9',
        status: 'active', // 'idle' | 'active' | 'revoked' | 'expired'
        remainingSeconds: 59 * 60 + 42,
        totalMinutes: 60,
        activePeers: ['Minh Anh', 'Đức Huy', 'Hoàng Phúc'],
      },
      passCode: null,
    },
  },
  shareCodes: {
    EDU8X2K9: {
      code: 'EDU8X2K9',
      courseId: 'co3027',
      hostName: 'Nguyễn Minh Quân',
      usedSlots: 3,
      maxSlots: 5,
      remainingSeconds: 59 * 60 + 42,
      totalMinutes: 60,
      status: 'active',
    },
  },
  passCodes: {
    PASS7K2M: {
      code: 'PASS7K2M',
      courseId: 'co3027',
      fromUser: 'Nguyễn Minh Quân',
      used: false,
    },
  },
  activeTempShare: null, // { code, courseId, hostName, remainingSeconds, totalMinutes }
  orderCounter: 261027,
  studio: {
    monthlyRevenue: 24850000,
    revenueGrowth: '18,6%',
    totalPurchases: 128,
    newPurchases: 24,
    shareActivations: 346,
    passTransfers: 42,
    weeklyRevenue: [
      { label: 'Tuần 1', value: 4.2 },
      { label: 'Tuần 2', value: 5.8 },
      { label: 'Tuần 3', value: 6.6 },
      { label: 'Tuần 4', value: 8.25 },
    ],
    courses: [
      {
        id: 'st-co3027',
        courseId: 'co3027',
        name: 'CO3027 · Thương mại điện tử',
        price: 500000,
        purchases: 128,
        shares: 346,
        passes: 42,
        status: 'Đang phát hành',
      },
      {
        id: 'st-co2003',
        courseId: 'co2003',
        name: 'CO2003 · Cấu trúc dữ liệu',
        price: 400000,
        purchases: 86,
        shares: 218,
        passes: 24,
        status: 'Đang phát hành',
      },
      {
        id: 'st-draft-1',
        courseId: null,
        name: 'Ôn tập CO3027 · HK261',
        price: 250000,
        purchases: null,
        shares: null,
        passes: null,
        status: 'Bản nháp',
      },
    ],
  },
};
