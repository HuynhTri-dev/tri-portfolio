/**
 * @name auto-send-graduation.ts
 * @description Playwright automation to send personalized graduation invitations via Facebook Messenger & Zalo Web.
 *              Supports BOTH direct links/phone numbers AND searching by display name (no need to copy links!).
 *
 * Usage:
 *   npm run grad:auto-send                     # Review mode (default): opens chat, fills message, waits for Enter
 *   npm run grad:auto-send -- --auto           # Auto mode: sends automatically with random 6-12s delay
 *   npm run grad:auto-send -- --dry-run        # Dry-run: opens & fills message without sending
 *   npm run grad:auto-send -- --reset-log      # Clear sent log before running
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { chromium, type Page } from "playwright";
import {
  buildChatUrl,
  buildMessage,
  isDirectHandle,
  loadCsv,
  type InviteRow,
} from "./generate-graduation-invites";

const SITE_BASE = process.env.GRADUATION_SITE_URL || "https://trihuynh.omnimer.io.vn";
const PROFILE_DIR = path.resolve(process.cwd(), "tmp/pw-graduation-profile");
const SENT_LOG_PATH = path.resolve(process.cwd(), "tmp/graduation-sent-log.json");

type SendMode = "review" | "auto" | "dry-run";

function randomDelay(minMs: number, maxMs: number): Promise<void> {
  const ms = Math.floor(minMs + Math.random() * (maxMs - minMs));
  return new Promise((r) => setTimeout(r, ms));
}

function loadSentLog(): Record<string, { sentAt: string; channel: string; name: string }> {
  try {
    if (fs.existsSync(SENT_LOG_PATH)) {
      return JSON.parse(fs.readFileSync(SENT_LOG_PATH, "utf8"));
    }
  } catch {
    // Ignore parse error
  }
  return {};
}

function saveSentLog(log: Record<string, { sentAt: string; channel: string; name: string }>) {
  fs.mkdirSync(path.dirname(SENT_LOG_PATH), { recursive: true });
  fs.writeFileSync(SENT_LOG_PATH, JSON.stringify(log, null, 2), "utf8");
}

async function typeMultiline(page: Page, message: string) {
  const lines = message.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length > 0) {
      await page.keyboard.type(lines[i], { delay: 12 });
    }
    if (i < lines.length - 1) {
      await page.keyboard.press("Shift+Enter");
    }
  }
}

async function openMessengerConversation(page: Page, row: InviteRow): Promise<boolean> {
  const direct = isDirectHandle("messenger", row.handle);
  if (direct) {
    const url = buildChatUrl("messenger", row.handle);
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);
  } else {
    const searchQuery = (row.handle || row.name).trim();
    await page.goto("https://web.facebook.com/messages", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);

    // Locate Messenger search input (Vietnamese & English labels)
    const searchInput = page
      .locator(
        'input[aria-label*="Tìm kiếm trên Messenger"], input[placeholder*="Tìm kiếm trên Messenger"], input[aria-label*="Search Messenger"], input[placeholder*="Search Messenger"]'
      )
      .first();

    await searchInput.waitFor({ state: "visible", timeout: 15000 });
    await searchInput.click();
    await searchInput.fill("");
    await searchInput.type(searchQuery, { delay: 40 });
    await page.waitForTimeout(1800);

    // Click first matching conversation result in dropdown
    const firstResult = page
      .locator('[role="listbox"] [role="option"], [role="grid"] [role="row"] a, ul[role="listbox"] li')
      .first();
    if (await firstResult.isVisible().catch(() => false)) {
      await firstResult.click();
      await page.waitForTimeout(1800);
    } else {
      console.warn(`⚠️  Không thấy kết quả tự động cho "${searchQuery}" trên Messenger.`);
      return false;
    }
  }

  // Focus message composer
  const composer = page
    .locator(
      'div[role="textbox"][aria-label*="Tin nhắn"], div[role="textbox"][aria-label*="Message"], div[role="textbox"][contenteditable="true"]'
    )
    .last();
  await composer.waitFor({ state: "visible", timeout: 15000 });
  await composer.click();
  return true;
}

async function openZaloConversation(page: Page, row: InviteRow): Promise<boolean> {
  const searchQuery = (row.handle || row.name).trim();
  await page.goto("https://chat.zalo.me/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);

  const searchInput = page
    .locator('#contact-search-input, input[placeholder*="Tìm kiếm"], input[data-id="txt_Main_Search"]')
    .first();
  await searchInput.waitFor({ state: "visible", timeout: 15000 });
  await searchInput.click();
  await searchInput.fill("");
  await searchInput.type(searchQuery, { delay: 40 });
  await page.waitForTimeout(1800);

  const firstItem = page
    .locator('.conv-item, [id^="friend-item-"], [data-id^="div_Main_SearchResult"]')
    .first();
  if (await firstItem.isVisible().catch(() => false)) {
    await firstItem.click();
    await page.waitForTimeout(1500);
  } else {
    console.warn(`⚠️  Không thấy kết quả tự động cho "${searchQuery}" trên Zalo.`);
    return false;
  }

  const composer = page
    .locator('#richInput, div[id="input_line_0"], div[contenteditable="true"].rich-input')
    .last();
  await composer.waitFor({ state: "visible", timeout: 15000 });
  await composer.click();
  return true;
}

async function main() {
  const args = process.argv.slice(2);
  const mode: SendMode = args.includes("--auto")
    ? "auto"
    : args.includes("--dry-run")
    ? "dry-run"
    : "review";

  if (args.includes("--reset-log") && fs.existsSync(SENT_LOG_PATH)) {
    fs.unlinkSync(SENT_LOG_PATH);
    console.log("🧹 Đã xóa log gửi cũ.");
  }

  const csvArg = args.find((a) => !a.startsWith("--"));
  const csvPath = csvArg
    ? path.resolve(process.cwd(), csvArg)
    : path.resolve(process.cwd(), "data/graduation-invites.csv");

  if (!fs.existsSync(csvPath)) {
    console.error(`❌ Không tìm thấy file CSV: ${csvPath}`);
    process.exit(1);
  }

  const rows = loadCsv(csvPath);
  if (rows.length === 0) {
    console.log("Danh sách CSV trống.");
    return;
  }

  const sentLog = loadSentLog();
  const pending = rows.filter((r) => !sentLog[`${r.channel}:${r.name}:${r.handle}`]);

  console.log(`\n🚀 Chế độ: ${mode.toUpperCase()} | Tổng CSV: ${rows.length} | Chưa gửi: ${pending.length}`);
  if (pending.length === 0) {
    console.log("✅ Tất cả khách mời trong danh sách đã được gửi trước đó! (Dùng --reset-log nếu muốn gửi lại)");
    return;
  }

  let context: Awaited<ReturnType<typeof chromium.launchPersistentContext>>;
  let isCdpAttached = false;

  try {
    const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
    context = browser.contexts()[0];
    isCdpAttached = true;
    console.log("🔗 Đã kết nối trực tiếp vào Chrome đang chạy của bạn (port 9222)!");
  } catch {
    console.log("ℹ️  Chưa thấy Chrome debug port 9222 — mở profile riêng tại tmp/pw-graduation-profile.");
    console.log("   (Mẹo: muốn dùng Chrome chính sẵn nick FB/Zalo, tắt Chrome rồi mở lại bằng:");
    console.log('    open -a "Google Chrome" --args --remote-debugging-port=9222 )');
    fs.mkdirSync(PROFILE_DIR, { recursive: true });
    context = await chromium.launchPersistentContext(PROFILE_DIR, {
      channel: "chrome",
      headless: false,
      viewport: { width: 1280, height: 820 },
    });
  }

  const page = isCdpAttached
    ? await context.newPage()
    : context.pages()[0] || (await context.newPage());
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {
    // Warm-up check: ensure user is logged in on required channels
    const needsMess = pending.some((r) => r.channel === "messenger");
    const needsZalo = pending.some((r) => r.channel === "zalo");

    if (needsMess) {
      await page.goto("https://web.facebook.com/messages", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2000);
      if (page.url().includes("login")) {
        console.log("\n🔐 Hãy đăng nhập Facebook trên cửa sổ Chrome vừa mở, sau đó nhấn Enter ở terminal để tiếp tục...");
        await rl.question("");
      }
    }
    if (needsZalo) {
      await page.goto("https://chat.zalo.me/", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2000);
      const needsQr = await page.locator('text="Đăng nhập Zalo"').isVisible().catch(() => false);
      if (needsQr) {
        console.log("\n🔐 Hãy quét QR đăng nhập Zalo trên cửa sổ Chrome vừa mở, sau đó nhấn Enter ở terminal để tiếp tục...");
        await rl.question("");
      }
    }

    for (let i = 0; i < pending.length; i++) {
      const row = pending[i];
      const key = `${row.channel}:${row.name}:${row.handle}`;
      const inviteUrl = `${SITE_BASE}/graduation?to=${encodeURIComponent(row.name)}`;
      const message = buildMessage(row, inviteUrl);

      console.log(`\n[${i + 1}/${pending.length}] Đang mở ${row.channel.toUpperCase()} cho "${row.name}" (tìm: "${row.handle || row.name}")...`);

      let ready = false;
      try {
        ready =
          row.channel === "messenger"
            ? await openMessengerConversation(page, row)
            : await openZaloConversation(page, row);
      } catch (err: any) {
        console.warn(`⚠️  Lỗi khi mở khung chat cho ${row.name}: ${err?.message || err}`);
      }

      if (!ready) {
        if (mode === "review") {
          const ans = await rl.question("👉 Bạn hãy chọn tay đúng người trên Chrome rồi nhấn Enter để điền tin (hoặc gõ 's' để bỏ qua): ");
          if (ans.trim().toLowerCase() === "s") continue;
        } else {
          continue;
        }
      }

      await typeMultiline(page, message);

      if (mode === "dry-run") {
        console.log(`🧪 [DRY-RUN] Đã điền tin cho ${row.name} (chưa gửi).`);
        await page.waitForTimeout(1500);
        continue;
      }

      if (mode === "review") {
        const ans = await rl.question("✅ Đã điền sẵn tin! Nhấn Enter để GỬI (hoặc gõ 's' để bỏ qua): ");
        if (ans.trim().toLowerCase() === "s") {
          console.log(`⏭️  Đã bỏ qua ${row.name}.`);
          continue;
        }
      }

      await page.keyboard.press("Enter");
      await page.waitForTimeout(1200);

      sentLog[key] = {
        sentAt: new Date().toISOString(),
        channel: row.channel,
        name: row.name,
      };
      saveSentLog(sentLog);
      console.log(`📨 Đã gửi thành công cho ${row.name}!`);

      if (mode === "auto" && i < pending.length - 1) {
        console.log("⏳ Nghỉ 6–12 giây cho an toàn trước khi qua người tiếp theo...");
        await randomDelay(6000, 12000);
      }
    }
  } finally {
    rl.close();
    if (isCdpAttached) {
      await page.close().catch(() => {});
    } else {
      await context.close();
    }
  }

  console.log("\n🎉 Hoàn tất! Log các người đã gửi lưu tại: tmp/graduation-sent-log.json");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
