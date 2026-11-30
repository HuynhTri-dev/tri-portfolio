# Phụ lục Bổ sung: Phân tích Rào cản Công nghệ, Bài toán Kinh phí và Các Đánh đổi (Trade-offs) của Chuẩn Thoại 8 kHz

Tài liệu này bổ sung cho báo cáo kỹ thuật về giao thức thoại, làm rõ nguyên nhân thực tế khiến hạ tầng tổng đài doanh nghiệp vẫn duy trì chuẩn **G.711 (8 kHz)** dù cả nhà mạng và tổng đài đều có năng lực kỹ thuật để chạy băng rộng (16 kHz) hoặc toàn băng (48 kHz).

---

## 1. Rào cản về Công nghệ (Technological Barriers)

Việc không thể chạy băng rộng/toàn băng xuyên suốt (end-to-end) từ điện thoại đến Voicebot xuất phát từ 3 rào cản kỹ thuật cốt lõi:

* **Lệch chuẩn hệ sinh thái giữa viễn thông di động và tổng đài IP:**
* Nhà mạng 4G/5G chuẩn hóa thoại chất lượng cao theo hệ sinh thái **3GPP** với codec **AMR-WB** (16 kHz, 3GPP TS 26.190) và **EVS** (lên tới 48 kHz, 3GPP TS 26.441).
* Tổng đài doanh nghiệp (Cisco, 3CX, Asterisk) và ứng dụng web chuẩn hóa theo hệ sinh thái **IETF** với codec **G.722** (16 kHz) và **Opus** (lên tới 48 kHz, IETF RFC 6716).
* Do không dùng chung codec toàn băng, hai hệ thống không thể truyền thẳng (*pass-through*) mà bắt buộc phải qua bước **chuyển mã (Transcoding)** ở thiết bị biên.


* **Áp lực tương thích ngược trên mạng PSTN:**
* Dù cơ chế **SDP Offer/Answer (IETF RFC 3264)** cho phép đàm phán codec riêng cho từng cuộc gọi, luồng cuộc gọi đi vào đầu số doanh nghiệp (1800/1900/số cố định) đến từ rất nhiều nguồn: mạng 2G/3G, điện thoại bàn cố định, và cuộc gọi liên mạng giữa các nhà mạng khác nhau. **ITU-T G.711 (8 kHz)** là mẫu số chung duy nhất đảm bảo 100% cuộc gọi kết nối thành công mà không bị lỗi rớt cuộc gọi do lệch codec.


* **Hao hụt chất lượng và độ trễ do chuyển mã (Tandem Coding):**
* Nếu ép chuyển mã thời gian thực qua lại giữa các codec nén khác nhau (ví dụ: EVS → G.722 → Opus) tại **SBC (RFC 5853)**, mỗi lần giải nén và nén lại đều làm tăng độ trễ (latency) và phát sinh nhiễu lượng tử hóa, gây ảnh hưởng xấu đến trải nghiệm đàm thoại thời gian thực của AI Voicebot.



---

## 2. Bài toán Kinh phí và Chi phí Vận hành (Cost & Budget Factors)

Yếu tố quyết định khiến nhà mạng và nhiều doanh nghiệp "khóa" SIP Trunk ở mức 8 kHz nằm ở hiệu quả chi phí (ROI):

* **Chi phí phần cứng và bản quyền (License) cho Transcoding trên SBC:**
* Ở chế độ truyền thẳng (*pass-through* G.711), SBC chỉ định tuyến gói tin RTP nên tiêu tốn rất ít CPU.
* Khi bật chuyển mã thời gian thực (ví dụ từ AMR-WB/EVS sang G.722 hoặc Opus) cho hàng trăm đến hàng nghìn kênh thoại đồng thời, SBC phải dùng các mô-đun xử lý tín hiệu số chuyên dụng (**DSP — Digital Signal Processor**) hoặc tài nguyên CPU rất lớn. Các hãng SBC thương mại (Cisco, Oracle, AudioCodes...) thường tính phí bản quyền riêng theo từng phiên chuyển mã đồng thời, làm đội chi phí đầu tư hạ tầng (CAPEX) lên đáng kể.


* **Chi phí đàm phán và duy trì kênh SIP Trunk chuyên biệt:**
* Các gói SIP Trunk thương mại tiêu chuẩn của nhà mạng được cấu hình mặc định G.711 để tối ưu chi phí vận hành chung. Yêu cầu nhà mạng cấu hình riêng tuyến trung kế hỗ trợ HD Voice (AMR-WB / G.722) thường đi kèm chi phí thuê kênh cao hơn, thời gian triển khai lâu và không phải nhà mạng nào cũng cam kết hỗ trợ đồng nhất cho mọi hướng gọi liên mạng.


* **Chi phí nâng cấp toàn chuỗi xử lý:**
* Đẩy tần số lấy mẫu lên 16 kHz hoặc 48 kHz đồng nghĩa với việc lưu lượng dữ liệu ghi âm (storage), băng thông truyền tải nội bộ và chi phí xử lý đầu vào của hệ thống ghi âm/Voicebot cũng tăng tương ứng.



---

## 3. Ma trận Đánh đổi (Trade-offs) giữa các Phương án

Để ra quyết định đầu tư phù hợp, cần đặt 3 phương án kiến trúc lên bàn cân đánh đổi:

| Tiêu chí đánh giá | Phương án 1: Giữ SIP Trunk G.711 (8 kHz) + Tối ưu AI | Phương án 2: Nâng cấp SIP Trunk Băng rộng (16 kHz) | Phương án 3: Chuyển dịch sang WebRTC (Opus 48 kHz) |
| --- | --- | --- | --- |
| **Chất lượng âm thanh** | Thấp (cắt dải trên 3,4 kHz, nén 8-bit). | Khá tốt (giữ dải tần đến 7 kHz, cải thiện phụ âm gió). | Rất cao (Fullband đến 20 kHz, giữ trọn đặc trưng âm học). |
| **Độ chính xác STT** | Trung bình – Khá (dễ nhầm từ đồng âm nếu thiếu tối ưu ngữ cảnh). | Tốt (giảm rõ rệt lỗi nhầm phụ âm *s, x, ph, th*). | Rất tốt (tối ưu nhất cho các mô hình STT hiện đại). |
| **Chi phí hạ tầng & Vận hành** | **Thấp nhất** (tận dụng hạ tầng sẵn có, không tốn license transcoding). | **Cao** (tốn phí DSP/license SBC và đàm phán kênh riêng với nhà mạng). | **Trung bình** (không tốn cước viễn thông PSTN, tốn chi phí phát triển tích hợp App/Web). |
| **Độ tương thích khách hàng** | **100%** (mọi loại điện thoại, không cần Internet). | Không đồng đều (chỉ có tác dụng khi khách gọi từ 4G/5G cùng tuyến hỗ trợ). | Giới hạn (yêu cầu khách hàng có Internet và gọi qua App/Website). |
| **Độ phức tạp triển khai** | Thấp (tập trung tinh chỉnh phần mềm ở lớp STT/Voicebot). | Cao (phụ thuộc nhiều vào chính sách kỹ thuật của nhà mạng). | Trung bình – Cao (cần triển khai hạ tầng WebRTC và thay đổi thói quen người dùng). |

---

## 4. Khuyến nghị Chiến lược cho Doanh nghiệp

Thay vì đầu tư lớn để cố gắng thay đổi chuẩn 8 kHz trên toàn bộ mạng viễn thông truyền thống, doanh nghiệp nên áp dụng chiến lược hai tầng để cân bằng chi phí và hiệu quả:

1. **Ngắn hạn (Tối ưu trên nền G.711 8 kHz):** Giữ nguyên SIP Trunk G.711 để đảm bảo chi phí tối ưu và độ phủ 100% khách hàng. Bù đắp suy hao âm học bằng giải pháp phần mềm: sử dụng các mô hình STT có nhánh huấn luyện riêng cho dữ liệu điện thoại 8 kHz (*telephony model*), bổ sung từ điển ngữ cảnh (*phrase hints*) cho các từ dễ nhầm lẫn theo nghiệp vụ, và thiết kế luồng hội thoại xác nhận lại khi độ tin cậy (confidence score) thấp.
2. **Trung và dài hạn (Tách luồng bằng WebRTC):** Tích hợp nút gọi trực tuyến (In-app Call / Web Call) sử dụng **WebRTC (Opus 48 kHz)** trên ứng dụng di động và website của doanh nghiệp. Cách này vừa loại bỏ hoàn toàn nút thắt 8 kHz cho nhóm khách hàng số (nâng tối đa độ chính xác của Voicebot), vừa giúp doanh nghiệp tiết kiệm cước viễn thông SIP Trunk về lâu dài.