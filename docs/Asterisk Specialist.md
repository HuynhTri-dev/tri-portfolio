Bộ tài liệu học tập dưới đây hệ thống hóa đầy đủ 4 trụ cột kiến thức cho lộ trình **Asterisk Specialist**, đi sâu vào từng mảng trọng tâm gồm **PJSIP & SIP Trunk, Dialplan, IVR, Queue & Call Center, AMI/ARI và Bảo mật VoIP**.

## 1. Nền tảng Linux và Giao thức mạng VoIP

### Quản trị Linux cho hệ thống thời gian thực

* **Chi tiết cần học:** Biên dịch Asterisk từ mã nguồn trên Ubuntu hoặc AlmaLinux (`./configure`, `make menuselect`, `make install`, `make config`, `make install-logrotate`); quản lý dịch vụ bằng `systemd`; cấu hình giới hạn hệ thống (`ulimit -n` cho số file descriptor, bộ đệm nhận/gửi UDP của kernel); đọc và xoay vòng log (`/var/log/asterisk/full`).
* **Tại sao cần học:** Cài từ mã nguồn giúp bạn chọn đúng module cần thiết, giảm bề mặt tấn công và tránh xung đột thư viện khi chạy tải cao. Nếu không tối ưu `ulimit` và bộ đệm UDP, tổng đài sẽ tự rớt cuộc gọi hoặc méo tiếng khi số kênh đồng thời tăng đột biến.
* **Tài liệu tham khảo:** [Installing Asterisk From Source](https://docs.asterisk.org/Getting-Started/Installing-Asterisk/Installing-Asterisk-From-Source/), [Building and Installing Asterisk](https://docs.asterisk.org/Getting-Started/Installing-Asterisk/Installing-Asterisk-From-Source/Building-and-Installing-Asterisk/), [Installing Initialization Scripts](https://docs.asterisk.org/Getting-Started/Installing-Asterisk/Installing-Asterisk-From-Source/Installing-Initialization-Scripts/).

### Giao thức SIP, SDP, RTP/RTCP, Codec và DTMF

* **Chi tiết cần học:** Luồng bản tin SIP chuẩn (`INVITE`, `100 Trying`, `180 Ringing`, `183 Session Progress`, `200 OK`, `ACK`, `BYE`, `CANCEL`, `REGISTER`, `OPTIONS`) và nhóm mã lỗi (`4xx`, `5xx`, `6xx`); cấu trúc gói SDP (IP media, cổng RTP, danh sách codec); cách chọn codec (G.711 a-law/u-law, Opus, G.729) và chi phí CPU khi chuyển mã (transcoding); 3 chuẩn truyền phím bấm DTMF (RFC 4733/2833, SIP INFO, Inband).
* **Tại sao cần học:** Asterisk vận hành như một B2BUA nên mọi lỗi kết nối nhà mạng, không bấm được phím IVR hay méo tiếng đều bắt nguồn từ sai lệch bản tin SIP/SDP hoặc codec không khớp.
* **Tài liệu tham khảo:** [SIP Introduction (Kamailio PDF)](https://www.kamailio.org/pub/ser/ser-releases/0.8.14/doc/sip_introduction/sip_introduction.pdf), [IETF RFC Index (tra cứu RFC 3261, RFC 3550, RFC 4733)](https://datatracker.ietf.org/doc/all).

### Mạng, NAT Traversal và Tường lửa

* **Chi tiết cần học:** Phân biệt cấu hình khi Asterisk nằm sau NAT (mở port forward SIP 5060/5061 và dải RTP UDP 10000–20000, khai báo `local_net`, `external_signaling_address`, `external_media_address`) và khi máy nhánh nằm sau NAT (`rtp_symmetric`, `force_rport`, `rewrite_contact`, `direct_media=no`); mở cổng chọn lọc với `iptables`/`nftables`; gán nhãn QoS (DSCP) ưu tiên gói thoại.
* **Tại sao cần học:** Trên 70% sự cố mất tiếng một chiều (one-way audio) hoặc tự ngắt cuộc gọi sau đúng 30 giây đều do khai báo sai địa chỉ NAT hoặc router chặn luồng RTP trả về.
* **Tài liệu tham khảo:** [Configuring res_pjsip to work through NAT](https://docs.asterisk.org/Configuration/Channel-Drivers/SIP/Configuring-res_pjsip/Configuring-res_pjsip-to-work-through-NAT/).

## 2. Kiến trúc Asterisk lõi: PJSIP & SIP Trunk, Dialplan, IVR và Queue

### PJSIP và Đấu nối SIP Trunk (`pjsip.conf`)

* **Chi tiết cần học:** Hiểu quan hệ giữa 5 đối tượng cốt lõi trong `pjsip.conf`: `transport` (giao thức UDP/TCP/TLS, cổng lắng nghe), `endpoint` (hồ sơ thiết bị/trunk, codec, context), `aor` (địa chỉ liên hệ, `max_contacts`), `auth` (xác thực `auth=` cho máy nhánh gọi vào và `outbound_auth=` cho trunk gọi ra) và `identify` (nhận diện SIP Trunk theo IP tĩnh). Biết cấu hình cả hai kiểu SIP Trunk phổ biến: xác thực bằng tài khoản (`type=registration`) và xác thực theo IP (IP-based trunking).
* **Tại sao cần học:** Driver `chan_sip` cũ đã bị loại bỏ khỏi các bản Asterisk mới; `res_pjsip` là chuẩn bắt buộc duy nhất để triển khai máy nhánh, SIP Trunk nhà mạng và WebRTC trên **Asterisk 22 LTS** và **Asterisk 24 LTS**.
* **Tài liệu tham khảo:** [PJSIP Configuration Sections and Relationships](https://docs.asterisk.org/Configuration/Channel-Drivers/SIP/Configuring-res_pjsip/PJSIP-Configuration-Sections-and-Relationships/), [res_pjsip Configuration Examples](https://docs.asterisk.org/Configuration/Channel-Drivers/SIP/Configuring-res_pjsip/res_pjsip-Configuration-Examples/), [Asterisk Versions & LTS Lifecycle](https://docs.asterisk.org/About-the-Project/Asterisk-Versions/).

### Dialplan và Xây dựng IVR (`extensions.conf`)

* **Chi tiết cần học:** Cấu trúc `Context`, `Extension`, `Priority`, `Pattern Matching` (`_0XXXXXXXXX`), biến kênh và biến kế thừa (`_VAR`, `__VAR`), rẽ nhánh bằng `GotoIf`, tách logic tái sử dụng bằng `Gosub`. Với **IVR**, nắm vững bộ lệnh `Answer()`, `Background()` (phát lời chào cho phép ngắt giữa chừng khi khách bấm phím), `WaitExten()`, `Read()`, xử lý nhánh mặc định (`s`, `i` khi bấm sai, `t` khi hết giờ, `h` khi gác máy) và cơ chế Early Media. Ngoài `extensions.conf`, tìm hiểu thêm Dialplan viết bằng Lua (`extensions.lua`) cho kịch bản phức tạp.
* **Tại sao cần học:** Dialplan là bộ não định tuyến mọi cuộc gọi vào/ra, kiểm soát quyền gọi quốc tế, chuyển hướng theo khung giờ làm việc và quyết định trực tiếp trải nghiệm khách hàng qua hệ thống IVR.
* **Tài liệu tham khảo:** [Asterisk Dialplan Configuration](https://docs.asterisk.org/Configuration/Dialplan/), [PBX Lua Basics](https://docs.asterisk.org/Configuration/Dialplan/Lua-Dialplan-Configuration/).

### Queue, Call Center, ConfBridge và Cơ sở dữ liệu

* **Chi tiết cần học:** Cấu hình hàng đợi trong `queues.conf` gồm chiến lược phân bổ cuộc gọi (`ringall`, `rrmemory`, `leastrecent`, `fewestcalls`), cơ chế thành viên động (`AddQueueMember`/`RemoveQueueMember`), tạm nghỉ (`PauseQueueMember`), mức ưu tiên (`penalty`), `ringinuse=no`, `wrapuptime`, nhạc chờ (`musiconhold.conf`) và tính SLA. Cấu hình phòng họp thoại bằng `confbridge.conf` (3 phần `bridge`, `user`, `menu`), ghi âm bằng `MixMonitor`, và kết nối PostgreSQL/MySQL qua **ODBC** để lưu lịch sử cuộc gọi (CDR/CEL) cũng như nạp cấu hình động bằng **Asterisk Realtime Architecture (ARA)**.
* **Tại sao cần học:** Đây là lõi nghiệp vụ của mọi hệ thống Contact Center. Nắm chắc Queue và ARA giúp bạn vận hành hàng trăm điện thoại viên, tự động ghi nhận báo cáo năng suất và thay đổi cấu hình mà không cần reload thủ công.
* **Tài liệu tham khảo:** [Building Queues](https://docs.asterisk.org/Configuration/Applications/Asterisk-Queues/Building-Queues/), [Assigning Agents to Queues](https://docs.asterisk.org/Configuration/Applications/Asterisk-Queues/Configuring-Call-Queues-with-AEL/Assigning-Agents-to-Queues/), [ConfBridge Configuration](https://docs.asterisk.org/Configuration/Applications/Conferencing-Applications/ConfBridge/ConfBridge-Configuration/), [Realtime Database Configuration](https://docs.asterisk.org/Fundamentals/Asterisk-Configuration/Database-Support-Configuration/Realtime-Database-Configuration/).

## 3. Lập trình tích hợp: AGI, AMI, ARI và Streaming âm thanh

### AGI và AMI (Tích hợp CRM & Điều khiển tổng đài)

* **Chi tiết cần học:**
* **AGI (Asterisk Gateway Interface):** Cơ chế đồng bộ gọi script ngoài (Python, PHP, Go) trực tiếp từ Dialplan để truy vấn database, gọi API CRM và trả biến về cho cuộc gọi.
* **AMI (Asterisk Manager Interface):** Giao thức TCP bất đồng bộ theo sự kiện dùng để lắng nghe trạng thái cuộc gọi (`Newchannel`, `DialBegin`, `AgentConnect`, `Hangup`) và gửi lệnh điều khiển (`Originate`, `Redirect`, `QueuePause`).


* **Tại sao cần học:** Mọi tính năng màn hình bật thông tin khách hàng (CRM popup), gọi ra tự động (Auto-dialer/Click-to-call) và bảng giám sát Call Center thời gian thực (Wallboard) đều dựa trên AMI kết hợp AGI.
* **Tài liệu tham khảo:** [Asterisk Gateway Interface (AGI)](https://docs.asterisk.org/Configuration/Interfaces/Asterisk-Gateway-Interface-AGI/), [Asterisk Manager Interface (AMI)](https://docs.asterisk.org/Configuration/Interfaces/Asterisk-Manager-Interface-AMI/).

### ARI và Streaming âm thanh thời gian thực (Voicebot & AI)

* **Chi tiết cần học:**
* **ARI (Asterisk REST Interface):** Gồm 3 mảnh ghép là REST API (điều khiển channel, bridge, playback), WebSocket (nhận sự kiện JSON) và ứng dụng `Stasis()` trong Dialplan để giao toàn quyền kiểm soát kênh thoại cho ứng dụng bên ngoài.
* **ExternalMedia, AudioSocket và `chan_websocket`:** Biết cách đẩy luồng âm thanh 2 chiều ra ngoài qua endpoint `/channels/externalMedia` của ARI, qua giao thức TCP tối giản **AudioSocket** (header 3 byte + payload audio/DTMF), hoặc qua kênh **`chan_websocket`** mới (hỗ trợ khung binary/text, tự chia frame, chế độ unbuffered và tham số `write_timeout` trên Asterisk 24 LTS).


* **Tại sao cần học:** AGI bị khóa luồng đồng bộ và bị giới hạn trong Dialplan, còn ARI + WebSocket/AudioSocket cho phép bạn xây dựng ứng dụng thoại hiện đại, đặc biệt là kết nối độ trễ thấp với STT/TTS và AI Voicebot.
* **Tài liệu tham khảo:** [Asterisk REST Interface (ARI) Overview](https://docs.asterisk.org/Configuration/Interfaces/Asterisk-REST-Interface-ARI/), [External Media and ARI](https://docs.asterisk.org/Development/Reference-Information/Asterisk-Framework-and-API-Examples/External-Media-and-ARI/), [AudioSocket Channel Driver](https://docs.asterisk.org/Configuration/Channel-Drivers/AudioSocket/), [WebSocket Channel Driver (chan_websocket)](https://docs.asterisk.org/Configuration/Channel-Drivers/WebSocket/).

## 4. Bảo mật VoIP, Gỡ lỗi và Mở rộng hệ thống

### Bảo mật tổng đài VoIP (SIP Security, TLS/SRTP)

* **Chi tiết cần học:** Tách bạch Context nội bộ với Context công cộng (không bao giờ cho cuộc gọi chưa xác thực chạm vào nhánh gọi ra ngoài); áp dụng ACL (`permit`/`deny`) cho PJSIP và khóa cổng AMI (`manager.conf`) chỉ cho phép nội bộ hoặc qua VPN/SSH; triển khai **Fail2ban** quét log chặn dò mật khẩu SIP; tạo chứng chỉ và bật mã hóa tín hiệu **TLS** (cổng 5061) đi kèm mã hóa âm thanh **SRTP** (`libsrtp`).
* **Tại sao cần học:** Máy chủ VoIP mở ra Internet thường bị bot quét trong vài phút. Chỉ một lỗ hổng phân quyền Dialplan hoặc mật khẩu yếu có thể dẫn đến chiếm quyền gọi quốc tế (toll fraud) gây thiệt hại tài chính nghiêm trọng trong vài giờ.
* **Tài liệu tham khảo:** [Important Security Considerations](https://docs.asterisk.org/Deployment/Important-Security-Considerations/), [Network Security](https://docs.asterisk.org/Deployment/Important-Security-Considerations/Network-Security/), [Secure Calling Tutorial (TLS & SRTP)](https://docs.asterisk.org/Deployment/Secure-Calling/Secure-Calling-Tutorial/).

### Gỡ lỗi thực chiến, Giám sát và Mở rộng (Scaling)

* **Chi tiết cần học:** Gỡ lỗi qua Asterisk CLI (`pjsip set logger on`, `core show channels`, `module show`); dùng **sngrep** xem sơ đồ luồng SIP trực tiếp trên terminal; bắt gói bằng `tcpdump` và phân tích độ trễ, mất gói, Jitter trên **Wireshark**. Bật module `res_prometheus` (`prometheus.conf`) kết hợp Basic Auth để xuất chỉ số sang Prometheus/Grafana. Tìm hiểu kiến trúc mở rộng cụm nhiều node Asterisk đứng sau **Kamailio** (SIP Proxy/Load Balancer) và **RTPEngine** (Media Proxy).
* **Tại sao cần học:** Khi tổng đài vượt ngưỡng vài trăm cuộc gọi đồng thời hoặc chạy đa máy chủ, Asterisk cần lớp Proxy phía trước để chia tải và chịu lỗi, đồng thời kỹ sư phải chẩn đoán được lỗi từ gói tin gốc trong vài phút thay vì đoán mò.
* **Tài liệu tham khảo:** [Troubleshooting Asterisk Module Loading](https://docs.asterisk.org/Deployment/Troubleshooting/Troubleshooting-Asterisk-Module-Loading/), [res_prometheus Configuration](https://docs.asterisk.org/Latest_API/API_Documentation/Module_Configuration/res_prometheus/), [Irontec GitHub (sngrep, Kamailio, RTPEngine)](https://github.com/irontec), [Sangoma Asterisk Training & Certifications (SCAA/SCAP)](https://www.asterisk.org/products/training/).