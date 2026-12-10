/**
 * @name generate-graduation-invites.ts
 * @description Reads a CSV guest list (Zalo + Messenger), generates personalized /graduation?to=... links,
 *              tailored Vietnamese invitation messages by tone (ban | sep | giadinh), deep chat links
 *              (zalo.me / m.me), and outputs a 1-click Dispatch Dashboard HTML (safe, zero ban risk).
 *
 * Usage:
 *   npm run grad:invites                          # uses data/graduation-invites.csv (falls back to .example.csv)
 *   npm run grad:invites -- data/my-list.csv      # custom CSV path
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SITE_BASE = process.env.GRADUATION_SITE_URL || "https://trihuynh.omnimer.io.vn";

export type Channel = "zalo" | "messenger";
export type Tone = "ban" | "sep" | "giadinh" | "nguoiyeu";

export interface InviteRow {
  name: string;
  xung_ho: string;
  channel: Channel;
  handle: string;
  tone: Tone;
}

interface GeneratedInvite extends InviteRow {
  id: string;
  inviteUrl: string;
  chatUrl: string;
  message: string;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function loadCsv(filePath: string): InviteRow[] {
  const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));

  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (key: string) => headers.indexOf(key);

  const rows: InviteRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const name = cols[idx("name")] || "";
    if (!name) continue;
    const xung_ho = cols[idx("xung_ho")] || "bạn";
    const rawChannel = (cols[idx("channel")] || "zalo").toLowerCase();
    const channel: Channel = rawChannel.includes("mess") || rawChannel === "fb" ? "messenger" : "zalo";
    const handle = (cols[idx("handle")] || "").replace(/\s+/g, "");
    const rawTone = (cols[idx("tone")] || "ban").toLowerCase();
    const tone: Tone =
      rawTone === "sep" || rawTone === "lead"
        ? "sep"
        : rawTone === "giadinh" || rawTone === "family"
        ? "giadinh"
        : rawTone === "nguoiyeu" || rawTone === "ny"
        ? "nguoiyeu"
        : "ban";

    rows.push({ name, xung_ho, channel, handle, tone });
  }
  return rows;
}

export function isDirectHandle(channel: Channel, handle: string): boolean {
  if (!handle) return false;
  if (/^https?:\/\//i.test(handle)) return true;
  if (channel === "zalo") {
    return /^(\+?84|0)\d{8,10}$/.test(handle.replace(/[\s.-]/g, ""));
  }
  // Messenger username/ID has no spaces and only ASCII word/dot chars
  return /^[a-zA-Z0-9._-]{3,}$/.test(handle.replace(/^@/, ""));
}

export function buildChatUrl(channel: Channel, handle: string): string {
  if (!handle) {
    return channel === "zalo" ? "https://chat.zalo.me/" : "https://web.facebook.com/messages";
  }
  if (channel === "messenger") {
    const fbMatch = handle.match(/^https?:\/\/(?:web\.|www\.|m\.)?facebook\.com\/([^/?#]+)/i);
    if (fbMatch && fbMatch[1] && fbMatch[1] !== "profile.php") {
      return `https://web.facebook.com/messages/t/${fbMatch[1]}`;
    }
    if (/^https?:\/\//i.test(handle)) return handle;
    if (isDirectHandle("messenger", handle)) {
      return `https://web.facebook.com/messages/t/${handle.replace(/^@/, "")}`;
    }
    return "https://web.facebook.com/messages";
  }
  if (/^https?:\/\//i.test(handle)) return handle;
  if (isDirectHandle("zalo", handle)) {
    const digits = handle.replace(/[^\d+]/g, "");
    return `https://zalo.me/${digits}`;
  }
  return "https://chat.zalo.me/";
}

export function buildMessage(row: InviteRow, inviteUrl: string): string {
  const { name, xung_ho, tone } = row;
  if (tone === "nguoiyeu") {
    return (
      `${name} ơi!\n` +
      `Sắp tới anh chính thức tốt nghiệp đại học rồi (07:30 Thứ Sáu, 15/01/2027 tại Hội trường E3.05-01, HUTECH Khu E Thủ Đức).\n` +
      `Anh làm riêng cho ${xung_ho} 1 tấm Vé Khởi Hành ở đây, ${xung_ho} bấm vô xé vé xem lại hành trình 4 năm của anh rồi check-in đi chung vui với anh nha:\n` +
      `${inviteUrl}`
    );
  }
  if (tone === "sep") {
    return (
      `Em chào ${name} ạ!\n` +
      `Sắp tới em chính thức tốt nghiệp đại học vào 07:30 Thứ Sáu, 15/01/2027 tại Hội trường E3.05-01 (HUTECH Khu E Thủ Đức).\n` +
      `Em có làm một tấm vé mời nhỏ gửi riêng ${xung_ho} (có cả nút đặc biệt dành cho sếp/lead nữa ạ). Nếu ${xung_ho} sắp xếp được thời gian ghé chụp cùng em tấm hình thì em vui lắm ạ!\n` +
      `Vé của ${xung_ho} ở đây ạ: ${inviteUrl}`
    );
  }
  if (tone === "giadinh") {
    return (
      `Con chào ${name}!\n` +
      `Ngày 15/01/2027 (07:30 Thứ Sáu) con làm lễ tốt nghiệp tại Hội trường E3.05-01 (HUTECH Thủ Đức). ` +
      `Con gửi ${xung_ho} thiệp mời online ở đây để xem lịch và bản đồ nha:\n` +
      `${inviteUrl}`
    );
  }
  return (
    `Ê ${name} ơi!\n` +
    `Sắp tới tui chính thức tốt nghiệp rồi (07:30 Thứ Sáu, 15/01/2027 ở Hội trường E3.05-01, HUTECH Khu E Thủ Đức).\n` +
    `Tui làm riêng cho ${xung_ho} 1 tấm Vé Khởi Hành ở đây, bấm vô xé vé coi hành trình rồi check-in đi chung vui với tui nha:\n` +
    `${inviteUrl}`
  );
}

function escapeCsvCell(val: string): string {
  if (/[",\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function buildDispatchHtml(items: GeneratedInvite[]): string {
  const jsonPayload = JSON.stringify(items).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Trạm Gửi Thiệp Tốt Nghiệp (Zalo & Messenger) — Flight GRAD-27</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #FAF4E8; color: #14274E; }
    .wrap { max-width: 980px; margin: 0 auto; padding: 28px 16px 64px; }
    .header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 12px; border-bottom: 2px solid #14274E; padding-bottom: 14px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 24px; }
    .sub { font-size: 13px; opacity: 0.75; margin-top: 4px; }
    .stats { display: flex; gap: 8px; flex-wrap: wrap; }
    .pill { background: #EFE6D5; padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .pill.red { background: #D93226; color: #FAF4E8; }
    .pill.navy { background: #14274E; color: #FAF4E8; }
    .toolbar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; align-items: center; }
    .tab { border: 2px solid #14274E; background: #FAF4E8; color: #14274E; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .tab.active { background: #14274E; color: #FAF4E8; }
    .list { display: grid; gap: 14px; }
    .card { background: #FAF4E8; border: 2px solid #14274E; border-radius: 16px; padding: 16px; box-shadow: 4px 4px 0 #14274E; display: grid; gap: 10px; }
    .card.sent { opacity: 0.58; box-shadow: none; background: #EFE6D5; }
    .row-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; align-items: center; }
    .name { font-size: 17px; font-weight: 800; }
    .badge { font-size: 11px; font-weight: 800; text-transform: uppercase; padding: 3px 9px; border-radius: 999px; }
    .badge.zalo { background: #14274E; color: #FAF4E8; }
    .badge.messenger { background: #D93226; color: #FAF4E8; }
    .msg { width: 100%; font-family: inherit; font-size: 13px; line-height: 1.5; background: #EFE6D5; border: 1px solid rgba(20,39,78,0.2); border-radius: 10px; padding: 10px; color: #14274E; resize: vertical; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .btn { border: none; border-radius: 10px; padding: 9px 14px; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
    .btn-primary { background: #D93226; color: #FAF4E8; }
    .btn-navy { background: #14274E; color: #FAF4E8; }
    .btn-ghost { background: #EFE6D5; color: #14274E; border: 1px solid rgba(20,39,78,0.25); }
    .toast { position: fixed; bottom: 20px; right: 20px; background: #14274E; color: #FAF4E8; padding: 10px 16px; border-radius: 12px; font-size: 13px; font-weight: 700; display: none; box-shadow: 0 8px 24px rgba(0,0,0,0.2); }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <div>
        <h1>Trạm Gửi Thiệp Tốt Nghiệp (1-Chạm)</h1>
        <div class="sub">Bấm "Copy &amp; Mở Chat" → trình duyệt tự copy lời mời cá nhân hóa + mở thẳng Zalo / Messenger → chỉ cần dán (Cmd+V) và Enter.</div>
      </div>
      <div class="stats" id="stats"></div>
    </div>

    <div class="toolbar" id="toolbar">
      <button class="tab active" data-filter="pending">Chưa gửi</button>
      <button class="tab" data-filter="all">Tất cả</button>
      <button class="tab" data-filter="zalo">Zalo</button>
      <button class="tab" data-filter="messenger">Messenger</button>
      <button class="tab" data-filter="sent">Đã gửi</button>
      <button class="btn btn-ghost" id="resetBtn" style="margin-left:auto;font-size:12px;">Reset trạng thái đã gửi</button>
    </div>

    <div class="list" id="list"></div>
  </div>
  <div class="toast" id="toast"></div>

  <script>
    const ITEMS = ${jsonPayload};
    const STORAGE_KEY = "tri-grad-dispatch-sent-v1";
    let sentMap = {};
    try { sentMap = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch {}
    let currentFilter = "pending";

    function saveSent() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sentMap)); } catch {}
    }

    function showToast(text) {
      const el = document.getElementById("toast");
      el.textContent = text;
      el.style.display = "block";
      clearTimeout(window.__toastT);
      window.__toastT = setTimeout(() => { el.style.display = "none"; }, 2400);
    }

    function render() {
      const total = ITEMS.length;
      const sentCount = ITEMS.filter(i => sentMap[i.id]).length;
      const zaloCount = ITEMS.filter(i => i.channel === "zalo").length;
      const messCount = ITEMS.filter(i => i.channel === "messenger").length;

      document.getElementById("stats").innerHTML =
        '<span class="pill navy">Tổng: ' + total + '</span>' +
        '<span class="pill red">Đã gửi: ' + sentCount + '/' + total + '</span>' +
        '<span class="pill">Zalo: ' + zaloCount + '</span>' +
        '<span class="pill">Mess: ' + messCount + '</span>';

      const visible = ITEMS.filter(i => {
        const isSent = Boolean(sentMap[i.id]);
        if (currentFilter === "pending") return !isSent;
        if (currentFilter === "sent") return isSent;
        if (currentFilter === "zalo") return i.channel === "zalo";
        if (currentFilter === "messenger") return i.channel === "messenger";
        return true;
      });

      const listEl = document.getElementById("list");
      if (visible.length === 0) {
        listEl.innerHTML = '<div class="card" style="text-align:center;padding:32px;"><strong>Không còn ai trong mục này!</strong></div>';
        return;
      }

      listEl.innerHTML = "";
      visible.forEach(item => {
        const isSent = Boolean(sentMap[item.id]);
        const card = document.createElement("div");
        card.className = "card" + (isSent ? " sent" : "");
        card.innerHTML =
          '<div class="row-top">' +
            '<div><span class="name">' + item.name + '</span> <span style="font-size:12px;opacity:.65;">(' + (item.handle || "chưa có handle") + ')</span></div>' +
            '<div style="display:flex;gap:6px;align-items:center;">' +
              '<span class="badge ' + item.channel + '">' + item.channel + '</span>' +
              '<span class="pill" style="padding:3px 9px;font-size:11px;">tone: ' + item.tone + '</span>' +
            '</div>' +
          '</div>' +
          '<textarea class="msg" rows="4">' + item.message.replace(/</g, "&lt;") + '</textarea>' +
          '<div class="actions">' +
            '<button class="btn btn-primary" data-send>Copy &amp; Mở ' + (item.channel === "zalo" ? "Zalo" : "Messenger") + '</button>' +
            '<button class="btn btn-navy" data-copy>Chỉ Copy lời mời</button>' +
            '<button class="btn btn-ghost" data-toggle>' + (isSent ? "Đánh dấu Chưa gửi" : "Đánh dấu Đã gửi") + '</button>' +
          '</div>';

        const textarea = card.querySelector("textarea");
        card.querySelector("[data-send]").addEventListener("click", async () => {
          await navigator.clipboard.writeText(textarea.value);
          sentMap[item.id] = true;
          saveSent();
          window.open(item.chatUrl, "_blank", "noopener");
          showToast("Đã copy lời mời cho " + item.name + " & mở " + item.channel.toUpperCase() + "!");
          render();
        });
        card.querySelector("[data-copy]").addEventListener("click", async () => {
          await navigator.clipboard.writeText(textarea.value);
          showToast("Đã copy lời mời cho " + item.name + "!");
        });
        card.querySelector("[data-toggle]").addEventListener("click", () => {
          sentMap[item.id] = !sentMap[item.id];
          saveSent();
          render();
        });
        listEl.appendChild(card);
      });
    }

    document.querySelectorAll("#toolbar .tab").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#toolbar .tab").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = btn.dataset.filter;
        render();
      });
    });

    document.getElementById("resetBtn").addEventListener("click", () => {
      if (confirm("Reset toàn bộ trạng thái đã gửi?")) {
        sentMap = {};
        saveSent();
        render();
      }
    });

    render();
  </script>
</body>
</html>`;
}

function main() {
  const customArg = process.argv[2];
  const defaultCsv = path.resolve(process.cwd(), "data/graduation-invites.csv");
  const exampleCsv = path.resolve(process.cwd(), "data/graduation-invites.example.csv");
  const inputPath = customArg
    ? path.resolve(process.cwd(), customArg)
    : fs.existsSync(defaultCsv)
    ? defaultCsv
    : exampleCsv;

  if (!fs.existsSync(inputPath)) {
    console.error(`Không tìm thấy file CSV: ${inputPath}`);
    process.exit(1);
  }

  const rows = loadCsv(inputPath);
  const generated: GeneratedInvite[] = rows.map((row, index) => {
    const inviteUrl = `${SITE_BASE}/graduation?to=${encodeURIComponent(row.name)}`;
    const chatUrl = buildChatUrl(row.channel, row.handle);
    const message = buildMessage(row, inviteUrl);
    return {
      ...row,
      id: `${index + 1}-${row.channel}-${row.name}`,
      inviteUrl,
      chatUrl,
      message,
    };
  });

  const outDir = path.resolve(process.cwd(), "tmp");
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Export enriched CSV
  const csvOutPath = path.join(outDir, "graduation-invites-ready.csv");
  const csvLines = [
    "name,channel,handle,tone,invite_url,chat_url,message",
    ...generated.map((g) =>
      [g.name, g.channel, g.handle, g.tone, g.inviteUrl, g.chatUrl, g.message]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];
  fs.writeFileSync(csvOutPath, "\uFEFF" + csvLines.join("\n"), "utf8");

  // 2. Export 1-Click Dispatch HTML Dashboard
  const htmlOutPath = path.join(outDir, "graduation-dispatch.html");
  fs.writeFileSync(htmlOutPath, buildDispatchHtml(generated), "utf8");

  console.log(`✅ Đã xử lý ${generated.length} khách mời từ: ${path.relative(process.cwd(), inputPath)}`);
  console.log(`   - File CSV đã ghép link & lời mời: ${path.relative(process.cwd(), csvOutPath)}`);
  console.log(`   - Trạm gửi tin 1-chạm (Zalo & Messenger): ${path.relative(process.cwd(), htmlOutPath)}`);
  console.log(`\n👉 Mở nhanh trên macOS bằng lệnh:\n   open ${path.relative(process.cwd(), htmlOutPath)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
