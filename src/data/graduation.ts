/**
 * @name graduation.ts
 * @description Event details, 2022-2026 journey milestones, thank-you note, and calendar helpers for /graduation.
 */

export interface JourneyMilestone {
  year: string;
  flightLeg: string;
  altitude: string;
  title: string;
  subtitle: string;
  story: string;
  highlight?: string;
  badges: string[];
  illustrationKey: "2022" | "2023" | "2024" | "2025" | "2026";
}

export const GRADUATION_EVENT = {
  hostName: "Huỳnh Minh Trí",
  flightNo: "GRAD-27",
  routeFrom: "UNI",
  routeTo: "WORLD",
  dateDisplay: "Thứ Sáu, ngày 15 tháng 01 năm 2027",
  shortDate: "15 / 01 / 2027",
  timeDisplay: "07:30",
  eventIso: "2027-01-15T07:30:00+07:00",
  phoneDisplay: "0982 294 937",
  telHref: "tel:+84982294937",
  zaloHref: "https://zalo.me/0982294937",
  venueRoom: "Hội trường E3.05-01",
  campusName: "HUTECH — Thu Duc Campus (Khu E)",
  fullAddress:
    "Khu Công Nghệ Cao (SHTP), Xa lộ Hà Nội, Phường Hiệp Phú, TP. Thủ Đức, TP. Hồ Chí Minh",
  // Google Maps embed & direct link for HUTECH Khu E (Thu Duc Campus)
  mapsEmbedUrl:
    "https://maps.google.com/maps?q=HUTECH%20Thu%20Duc%20Campus%20Khu%20E%20Ho%20Chi%20Minh&t=&z=16&ie=UTF8&iwloc=&output=embed",
  mapsDirectUrl:
    "https://www.google.com/maps/search/?api=1&query=HUTECH+Thu+Duc+Campus+Khu+E+Xa+Lo+Ha+Noi+Thu+Duc",
  // Google Calendar link (2027-01-15 07:30 -> 11:30 Asia/Ho_Chi_Minh = 00:30 -> 04:30 UTC)
  googleCalendarUrl:
    "https://calendar.google.com/calendar/render?action=TEMPLATE&text=L%E1%BB%85+T%E1%BB%91t+Nghi%E1%BB%87p+Hu%E1%BB%B3nh+Minh+Tr%C3%AD+(UNI+%E2%86%92+WORLD)&dates=20270115T003000Z/20270115T043000Z&details=Chuy%E1%BA%BFn+bay+GRAD-27+c%E1%BA%A5t+c%C3%A1nh+kh%E1%BB%8Fi+gi%E1%BA%A3ng+%C4%91%C6%B0%E1%BB%9Dng!+H%E1%BA%B9n+g%E1%BA%B7p+b%E1%BA%A1n+t%E1%BA%A1i+H%E1%BB%99i+tr%C6%B0%E1%BB%9Dng+E3.05-01.&location=H%E1%BB%99i+tr%C6%B0%E1%BB%9Dng+E3.05-01%2C+HUTECH+Thu+Duc+Campus+(Khu+E)%2C+Xa+l%E1%BB%99+H%C3%A0+N%E1%BB%99i%2C+TP.+Th%E1%BB%A7+%C4%90%E1%BB%A9c",
};

export function buildGraduationIcsContent(): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Huynh Minh Tri//Graduation Boarding Pass//VI",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:graduation-huynh-minh-tri-20270115@trihuynh.omnimer.io.vn",
    "DTSTAMP:20261210T000000Z",
    "DTSTART:20270115T003000Z",
    "DTEND:20270115T043000Z",
    "SUMMARY:Lễ Tốt Nghiệp Huỳnh Minh Trí (UNI → WORLD)",
    "DESCRIPTION:Hội trường E3.05-01 (HUTECH Thu Duc Campus). Cảm ơn bạn đã đến chung vui cùng mình trong ngày cất cánh khỏi giảng đường!",
    "LOCATION:Hội trường E3.05-01, HUTECH Thu Duc Campus (Khu E), Xa lộ Hà Nội, TP. Thủ Đức, TP.HCM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export const JOURNEY_MILESTONES: JourneyMilestone[] = [
  {
    year: "2022",
    flightLeg: "CHẶNG 01 · KHỞI HÀNH",
    altitude: "0 KM",
    title: "Khởi hành không như mơ",
    subtitle: "Và bài học đầu tiên về giá trị bản thân",
    story:
      "Bước chân vào giảng đường với đủ cung bậc cảm xúc — có những ngày rất vui, nhưng cũng không ít lúc tủi thân vì cảm giác mình đã chọn nhầm nơi bắt đầu. Nhưng chính năm đó dạy mình một điều:",
    highlight:
      "Nếu để ngôi trường định nghĩa mình là ai, thì bản thân mình còn lại gì? Giá trị của mình chưa bao giờ nằm trên tấm bảng tên trường — chỉ có chính mình mới là người quyết định mình sẽ trở thành ai.",
    badges: ["Tân sinh viên", "Định vị bản thân"],
    illustrationKey: "2022",
  },
  {
    year: "2023",
    flightLeg: "CHẶNG 02 · TĂNG TỐC",
    altitude: "3,200 M",
    title: "Học cách đứng vững",
    subtitle: "Giảng đường, McDonald's & những phiên gồng lỗ",
    story:
      "Bắt đầu siết lại kỷ luật học tập, đi làm thêm tại McDonald's và tập tành bước vào thị trường chứng khoán. Có những phiên xanh mướt, cũng có những cú gồng lỗ thót tim — nhưng tất cả đã rèn cho mình bản lĩnh chịu áp lực và sự bình tĩnh khi phải tự đưa ra quyết định.",
    badges: ["McDonald's Crew", "Chứng khoán", "Chịu áp lực"],
    illustrationKey: "2023",
  },
  {
    year: "2024",
    flightLeg: "CHẶNG 03 · XUYÊN MÂY",
    altitude: "6,800 M",
    title: "Vượt ải & Nâng cấp",
    subtitle: "Những môn 'ố dồi ô' và chuỗi ngày tự cày kỹ năng",
    story:
      "Đi qua hàng loạt bài tập và những môn kiểm tra 'ố dồi ô' mà không hiểu sao vẫn sống sót. Song song đó là chuỗi ngày cày khóa học online để nâng cấp toàn diện bộ kỹ năng từ Frontend, Backend cho tới Infrastructure.",
    badges: ["Frontend", "Backend", "Infra", "Vẫn sống sót"],
    illustrationKey: "2024",
  },
  {
    year: "2025",
    flightLeg: "CHẶNG 04 · ĐỘ CAO CỰC ĐẠI",
    altitude: "10,500 M",
    title: "Đêm trắng & Quả ngọt",
    subtitle: "Năm tháng mệt mỏi nhất — cũng là lúc gặt hái nhiều nhất",
    story:
      "Bắt đầu lao vào các đồ án chuyên môn nhức đầu và những đêm dài thức trắng ngồi bấm code. Tham gia các cuộc thi học thuật — mang về Giải Nhất CJ và Giải Khuyến Khích OLP — học cách phân tích và xử lý vấn đề đến tận gốc.",
    highlight: "Năm tháng mệt mỏi nhất, nhưng cũng là lúc gặt hái nhiều thành công nhất.",
    badges: ["Giải Nhất CJ", "Giải KK OLP", "Code xuyên đêm"],
    illustrationKey: "2025",
  },
  {
    year: "2026",
    flightLeg: "CHẶNG 05 · CẤT CÁNH",
    altitude: "UNI → WORLD",
    title: "OmniMer Health & Chương mới",
    subtitle: "Bảo vệ đồ án, đi làm và vẫn máu lửa",
    story:
      "Thực hiện bảo vệ đồ án tốt nghiệp với đề tài OmniMer Health — một trong những đề tài phần mềm giàu tham vọng nhất mình từng làm. Bước vào kỳ thực tập rồi đến công việc chính thức hiện tại. Vẫn luôn năng nổ làm nhiều dự án cá nhân và nghiên cứu cùng bạn bè... miễn là còn sức chứ giờ đuối quá :)))))",
    badges: ["OmniMer Health", "Thực tập & Full-time", "Còn sức là còn build"],
    illustrationKey: "2026",
  },
];

export const THANK_YOU_NOTE = {
  eyebrow: "LỜI CẢM ƠN TỪ BUỒNG LÁI",
  title: "Hành trình này không bao giờ chỉ có một mình mình",
  body: "Câu chuyện của mình không chỉ đến từ nỗ lực cá nhân, mà còn được viết nên bởi những người luôn ở xung quanh. Cảm ơn những người bạn đã luôn bên cạnh, chịu đựng dù mình có quậy và xàm tới đâu. Cảm ơn các anh chị sếp, team lead đã luôn kiên nhẫn nâng đỡ — và lo sốt vó mỗi khi mình lỡ tay phá production.",
};

export interface GraduationPhoto {
  id: string;
  src: string;
  year: string;
  caption: string;
  tapeColor?: "red" | "navy";
  tiltDeg?: number;
  fit?: "cover" | "contain";
}

export const HOST_AVATAR: GraduationPhoto = {
  id: "host-avatar",
  src: "/images/avatar.webp",
  year: "2026",
  caption: "Huỳnh Minh Trí — Captain chuyến bay GRAD-27 (UNI → WORLD)",
  tapeColor: "red",
  tiltDeg: -3,
  fit: "cover",
};

export const HERO_FLOATING_PHOTOS: GraduationPhoto[] = [
  {
    id: "hero-cj",
    src: "/images/cj-group.webp",
    year: "2025",
    caption: "Thuyết trình & đạt Giải Nhất CJ Group",
    tapeColor: "red",
    tiltDeg: -5,
    fit: "cover",
  },
  {
    id: "hero-olp",
    src: "/images/olp.webp",
    year: "2025",
    caption: "Nhận Giải KK Olympic Tin học 2025",
    tapeColor: "navy",
    tiltDeg: 5,
    fit: "cover",
  },
  {
    id: "hero-omnimer",
    src: "/projects/omnimerhealth_preview.webp",
    year: "2026",
    caption: "Đồ án tốt nghiệp OmniMer Health",
    tapeColor: "red",
    tiltDeg: -4,
    fit: "cover",
  },
];

export const MILESTONE_PHOTOS: Partial<Record<"2022" | "2023" | "2024" | "2025" | "2026", GraduationPhoto>> = {
  "2022": {
    id: "m-2022",
    src: "/images/hutech-logo.png",
    year: "2022",
    caption: "Điểm xuất phát tại HUTECH (2022)",
    tapeColor: "navy",
    tiltDeg: 4,
    fit: "contain",
  },
  "2025": {
    id: "m-2025",
    src: "/images/cj-group.webp",
    year: "2025",
    caption: "Giải Nhất CJ Group 2025",
    tapeColor: "red",
    tiltDeg: 5,
    fit: "cover",
  },
  "2026": {
    id: "m-2026",
    src: "/projects/omnimerhealth_preview.webp",
    year: "2026",
    caption: "Đồ án tốt nghiệp OmniMer Health",
    tapeColor: "navy",
    tiltDeg: -4,
    fit: "cover",
  },
};

export const MEMORY_GALLERY: GraduationPhoto[] = [
  {
    id: "mem-avatar",
    src: "/images/avatar.webp",
    year: "2026",
    caption: "Cơ trưởng Huỳnh Minh Trí — GRAD-27",
    tapeColor: "red",
    tiltDeg: -3,
    fit: "cover",
  },
  {
    id: "mem-cj",
    src: "/images/cj-group.webp",
    year: "2025",
    caption: "Thuyết trình tại tập đoàn CJ — Giải Nhất",
    tapeColor: "navy",
    tiltDeg: 3,
    fit: "cover",
  },
  {
    id: "mem-olp",
    src: "/images/olp.webp",
    year: "2025",
    caption: "Team GreenWave nhận giải OLP 2025",
    tapeColor: "red",
    tiltDeg: -3,
    fit: "cover",
  },
  {
    id: "mem-omnimer",
    src: "/projects/omnimerhealth_preview.webp",
    year: "2026",
    caption: "Đồ án tốt nghiệp OmniMer Health",
    tapeColor: "navy",
    tiltDeg: 4,
    fit: "cover",
  },
  {
    id: "mem-between-us",
    src: "/projects/between-us/preview.webp",
    year: "2025–2026",
    caption: "Between Us — build cùng anh em bạn bè",
    tapeColor: "red",
    tiltDeg: -2,
    fit: "cover",
  },
];
