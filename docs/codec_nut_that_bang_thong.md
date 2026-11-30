# Tài liệu Kỹ thuật: Giao thức Thoại, Codec và Nút thắt Băng thông 8 kHz giữa Nhà mạng và Tổng đài Doanh nghiệp

## 1. Kiến trúc và giao thức truyền thoại theo từng chặng

Một cuộc gọi từ thiết bị di động (UE) đến tổng đài doanh nghiệp (IP-PBX / Contact Center / AI Voicebot) đi qua hai chặng độc lập. Ở mỗi chặng, hệ thống tách biệt hai mặt phẳng: **Báo hiệu (Signaling)** để thiết lập, định tuyến, ngắt cuộc gọi và **Thoại (Media)** để truyền tải dữ liệu âm thanh.

### Chặng 1: Từ điện thoại tới nhà mạng (UE → Carrier Core)

* **Mạng 4G/5G (VoLTE / VoNR):**
* **Báo hiệu:** Dùng **SIP (Session Initiation Protocol)** chạy trên kiến trúc lõi **IMS (IP Multimedia Subsystem)** theo chuẩn **3GPP TS 24.229**, kết hợp **SDP (Session Description Protocol)** để thương lượng thông số phiên âm thanh.
* **Thoại:** Âm thanh được đóng gói thành gói tin IP qua giao thức **RTP (Real-time Transport Protocol)** theo chuẩn **IETF RFC 3550**.


* **Mạng 2G/3G (Chuyển mạch kênh — Circuit Switched):**
* **Báo hiệu truy nhập:** Điện thoại giao tiếp với tổng đài di động (MSC) qua biến thể của **ITU-T Q.931** (truyền tải qua DTAP).
* **Báo hiệu lõi liên mạng:** Định tuyến giữa các tổng đài PSTN bằng bộ giao thức **SS7 (ITU-T Q.700)**, cụ thể là phân lớp **ISUP (ITU-T Q.76x)** hoặc đóng gói trên IP qua **SIGTRAN (SCTP)**.



### Chặng 2: Từ nhà mạng tới tổng đài doanh nghiệp (Carrier → PBX)

* **SIP Trunking (Chuẩn IP phổ biến nhất):**
* **Báo hiệu:** **SIP (IETF RFC 3261)** chạy trên UDP, TCP hoặc TLS (thường tuân theo khuyến nghị **SIPconnect 2.0**).
* **Thoại và phím bấm:** **RTP / SRTP (RFC 3550)**, phổ biến nhất là codec **G.711**. Tín hiệu bấm phím (DTMF) truyền dưới dạng sự kiện RTP theo **RFC 4733**.
* **Thiết bị biên:** Kết nối đi qua **SBC (Session Border Controller — RFC 5853)** để bảo mật, ẩn cấu trúc mạng và chuyển đổi codec.


* **ISDN PRI / E1 (Chuẩn kênh số truyền thống):**
* **Báo hiệu:** **ITU-T Q.931** chạy trên kênh D (D-channel).
* **Thoại:** Đường truyền vật lý **E1** (2,048 Mbit/s) chia thành 30 kênh thoại B-channel (64 kbit/s/kênh) và 1 kênh báo hiệu D-channel.



| Chặng kết nối | Công nghệ | Báo hiệu (Signaling) | Thoại (Media) | Tiêu chuẩn tham chiếu |
| --- | --- | --- | --- | --- |
| **UE → Nhà mạng** | 4G/5G (VoLTE/VoNR) | SIP / SDP (trên IMS) | RTP | 3GPP TS 24.229, RFC 3550 |
| **UE → Nhà mạng** | 2G/3G (CS) | Q.931 (DTAP) | Kênh thoại chuyển mạch | ITU-T Q.931 |
| **Lõi nhà mạng** | PSTN / Core | SS7 ISUP / SIGTRAN | Mạch thoại TDM / RTP | ITU-T Q.700, Q.76x |
| **Nhà mạng → Tổng đài** | SIP Trunking | SIP (UDP/TCP/TLS) | RTP / SRTP (G.711, RFC 4733) | RFC 3261, RFC 3550, RFC 5853 |
| **Nhà mạng → Tổng đài** | ISDN PRI (E1) | Q.931 (Kênh D) | 30 kênh B (64 kbit/s/kênh) | ITU-T Q.931 |

---

## 2. Vị trí của VoIP trong hệ thống: RAN hay SBC?

**VoIP (Voice over Internet Protocol)** là phương thức truyền thoại trên nền gói tin IP, không phải một thiết bị đơn lẻ. Phạm vi miền VoIP phụ thuộc vào thế hệ mạng di động:

* **Tại SBC (Session Border Controller):** Luôn nằm trong miền VoIP. Theo **RFC 5853**, SBC được thiết kế chuyên biệt cho hạ tầng VoIP để kiểm soát lưu lượng SIP/RTP ở vùng biên giữa nhà mạng và tổng đài doanh nghiệp.
* **Tại RAN (Radio Access Network — Trạm phát sóng):**
* **Mạng 4G/5G:** Có chạy VoIP. Vì 4G LTE và 5G là mạng chuyển mạch gói hoàn toàn (All-IP theo **3GPP TS 23.228** và **GSMA IR.92**), cuộc gọi được đóng gói thành SIP/RTP ngay từ điện thoại, đi qua RAN vào lõi IMS rồi qua SBC đến tổng đài.
* **Mạng 2G/3G:** Không phải VoIP. Âm thanh đi qua RAN bằng chuyển mạch kênh. VoIP chỉ bắt đầu từ **Media Gateway (MGW)** của nhà mạng trước khi đẩy qua SBC vào tổng đài doanh nghiệp.



---

## 3. Codec và tần số lấy mẫu trên mạng 4G/5G

### Phân biệt tầng giao thức và tầng Codec

Hai tiêu chuẩn **3GPP TS 24.229** và **IETF RFC 3550** **không** quy định cố định tần số lấy mẫu là 16 kHz:

* **3GPP TS 24.229** chỉ quy định quy trình báo hiệu SIP/SDP để hai đầu thương lượng.
* **IETF RFC 3550** quy định cấu trúc gói tin vận chuyển RTP và độc lập với codec (*codec-agnostic*). Tần số lấy mẫu phụ thuộc hoàn toàn vào **Codec** được chọn trong bản tin SDP (ví dụ: 8 kHz cho G.711/AMR-NB, 16 kHz cho AMR-WB, 48 kHz cho Opus).

### Các Codec chuẩn trên 4G (VoLTE) và 5G (VoNR)

Theo hồ sơ **GSMA IR.92** (4G), **GSMA NG.114** (5G) và **3GPP TS 26.114**:

| Codec | Tiêu chuẩn | Tần số lấy mẫu (Băng thông) | Tốc độ bit | Vai trò triển khai |
| --- | --- | --- | --- | --- |
| **AMR-NB** | 3GPP TS 26.071 / 26.090 | 8 kHz (Narrowband) | 4,75 – 12,2 kbit/s | Bắt buộc trên 4G để tương thích ngược với 2G/3G và PSTN. |
| **AMR-WB** | 3GPP TS 26.190 / G.722.2 | 16 kHz (Wideband — HD Voice) | 6,60 – 23,85 kbit/s | Bắt buộc trên 4G VoLTE; duy trì trên 5G để tương thích với 4G. |
| **EVS** | 3GPP TS 26.441 / 26.445 | Lên tới 48 kHz (Fullband) | 5,9 – 128 kbit/s | Tùy chọn nâng cao trên 4G và là codec chủ lực trên 5G VoNR. |

---

## 4. Khả năng hỗ trợ tần số cao của tổng đài doanh nghiệp

Các hệ thống tổng đài phổ biến hiện nay (**Cisco, 3CX, Asterisk**) **không** bị giới hạn ở 8 kHz. Cả ba đều hỗ trợ băng rộng (16 kHz) và toàn băng (48 kHz):

| Tổng đài | Codec băng rộng / toàn băng hỗ trợ | Tần số lấy mẫu | Điểm cần lưu ý khi cấu hình |
| --- | --- | --- | --- |
| **Cisco (CUCM / CUBE)** | G.722, AMR-WB, Opus | 16 kHz – 48 kHz | Khai báo `voice class codec` theo thứ tự ưu tiên trên CUBE và gắn vào cả dial-peer Inbound/Outbound. |
| **3CX** | G.722, Opus | 16 kHz – 48 kHz | Hỗ trợ G.722 cho máy nhánh và SIP Trunk; Opus cho Web Client, App và một số IP Phone. |
| **Asterisk (PJSIP)** | G.722, Opus, Speex | 16 kHz – 48 kHz | Cài thêm module `codec_opus.so`; cấu hình thứ tự `allow=opus,g722,alaw,ulaw` trong `pjsip.conf`. |

> **Lưu ý kỹ thuật về G.722:** Theo quy ước tương thích lịch sử tại **IETF RFC 3551**, codec G.722 lấy mẫu âm thanh ở **16 kHz** nhưng trong bản tin SDP vẫn ghi clock rate là `8000` (`a=rtpmap:9 G722/8000`).

### Cách kiểm tra đàm phán SDP thực tế

* **Asterisk:** Bật `pjsip set logger host <IP>` để đối chiếu danh sách Payload Type ở dòng `m=audio` trong `INVITE` (Offer) và `200 OK` (Answer).
* **Cisco CUBE:** Dùng `debug ccsip messages` để xem SDP thô và `show call active voice compact` để kiểm tra codec đang chạy thực tế trên từng leg cuộc gọi.

---

## 5. Tại sao thực tế vẫn dùng 8 kHz dù cả hai đầu hỗ trợ Fullband?

Mặc dù cả nhà mạng 4G/5G và tổng đài IP-PBX đều có khả năng cấu hình lên đến Fullband (48 kHz), luồng thoại qua SIP Trunk thực tế vẫn thường bị hạ về **G.711 (8 kHz)** vì ba nguyên nhân cốt lõi:

1. **Lệch chuẩn hệ sinh thái giữa nhà mạng và tổng đài:**
* Nhà mạng di động chuẩn hóa Fullband theo hệ sinh thái **3GPP** với codec **EVS**.
* Tổng đài IP-PBX và ứng dụng web chuẩn hóa Fullband theo **IETF** với codec **Opus (RFC 6716)**.
* Vì không dùng chung codec Fullband, hai hệ thống không thể truyền thẳng (*pass-through*) 48 kHz xuyên suốt mà không qua chuyển mã.


2. **Mẫu số chung tương thích ngược (PSTN / Liên mạng):**
* **G.711 (ITU-T)** là codec duy nhất mà mọi hạ tầng viễn thông — từ mạng 2G/3G, điện thoại cố định PSTN, kết nối liên mạng giữa các nhà mạng cho đến mọi tổng đài doanh nghiệp — đều bắt buộc hỗ trợ.


3. **Chi phí tài nguyên chuyển mã (Transcoding) tại SBC:**
* Việc chuyển mã thời gian thực từ EVS/AMR-WB sang Opus hoặc G.722 tiêu tốn lớn tài nguyên phần cứng (CPU/DSP) trên SBC và Media Gateway của nhà mạng. Do đó, nhà mạng mặc định chốt **G.711 (8 kHz)** trên đường SIP Trunk thương mại để tối ưu chi phí và đảm bảo tỷ lệ kết nối thành công cao nhất.



---

## 6. Giải pháp nâng chất lượng thoại vượt mức 8 kHz

Tùy vào kiến trúc hệ thống, doanh nghiệp có 3 hướng xử lý mà không cần thay đổi tổng đài:

1. **Cuộc gọi nội bộ / SIP-to-SIP:** Đưa **Opus** hoặc **G.722** lên đầu danh sách ưu tiên trên tổng đài và thiết bị đầu cuối (Softphone/IP Phone) vì lưu lượng không đi qua mạng PSTN.
2. **Đàm phán SIP Trunk với nhà mạng:** Yêu cầu nhà mạng mở hỗ trợ **G.722** hoặc **AMR-WB** trên kênh SIP Trunk chuyên biệt (phụ thuộc vào chính sách và hạ tầng SBC của từng nhà mạng).
3. **Bỏ qua PSTN bằng WebRTC (Tối ưu cho AI Voicebot / App):** Tích hợp nút gọi trực tiếp trên Website hoặc Mobile App qua giao thức **WebRTC**. Luồng âm thanh sử dụng mặc định codec **Opus (lên tới 48 kHz)** đi thẳng vào tổng đài hoặc hệ thống Voicebot, loại bỏ hoàn toàn điểm nghẽn 8 kHz của mạng viễn thông truyền thống.

---

## 7. Tài liệu tham khảo

* **3GPP TS 24.229:** *IP multimedia call control protocol based on Session Initiation Protocol (SIP) and Session Description Protocol (SDP).*
* **3GPP TS 23.228:** *IP Multimedia Subsystem (IMS); Stage 2.*
* **3GPP TS 26.114 / TS 26.190 / TS 26.441:** *Multimedia Telephony; AMR-WB and EVS Speech Codec specifications.*
* **GSMA IR.92 & NG.114:** *IMS Profile for Voice and SMS (VoLTE / VoNR).*
* **IETF RFC 3261:** *SIP: Session Initiation Protocol.*
* **IETF RFC 3550 & RFC 3551:** *RTP: A Transport Protocol for Real-Time Applications & RTP Profile for Audio and Video Conferences.*
* **IETF RFC 4733:** *RTP Payload for DTMF Digits, Telephony Tones, and Telephony Signals.*
* **IETF RFC 5853:** *Requirements from SIP Session Border Control (SBC) Deployments.*
* **IETF RFC 6716 & RFC 7587:** *Definition of the Opus Audio Codec & RTP Payload Format for the Opus Speech and Audio Codec.*
* **ITU-T G.711, G.722, Q.931, Q.700 / Q.76x:** *Pulse Code Modulation, 7 kHz Audio-Coding, ISDN User-Network Interface, and Signaling System No. 7 (SS7).*