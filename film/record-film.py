#!/usr/bin/env python3
"""
Kivi (ಕಿವಿ) — Live Screen-Recorded Product Film Builder
Records actual live Kivi web application pages in 1920x1080 Chromium,
synced to exact dialogue timestamps in film/vo_master.wav, with no captions.
Design & developed by mydesignnexus — https://www.mydesignnexus.in/
"""
import json
import os
import shutil
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path("/home/ubuntu/kivi")
FILM_DIR = ROOT / "film"
CLIPS_DIR = FILM_DIR / "clips"
OUT_DIR = FILM_DIR / "out"
PUBLIC_MEDIA = ROOT / "client" / "public" / "media"
BASE_URL = "http://localhost:3000"
CHROMIUM_BIN = "/usr/bin/chromium"

CLIPS_DIR.mkdir(parents=True, exist_ok=True)
OUT_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_MEDIA.mkdir(parents=True, exist_ok=True)

# Exact dialogue-synced timeline (total = 117.84s matching film/vo_master.wav)
SCENES = [
    {"id": "01_landing",   "start": 0.0,   "end": 20.3,  "title": "Meet Kivi"},
    {"id": "02_overview",  "start": 20.3,  "end": 25.9,  "title": "Live Overview"},
    {"id": "03_connect",   "start": 25.9,  "end": 37.6,  "title": "HMAC Webhooks & PII Redaction"},
    {"id": "04_calls",     "start": 37.6,  "end": 52.4,  "title": "12 Evaluators & Score Cap"},
    {"id": "05_replay",    "start": 52.4,  "end": 69.7,  "title": "Call Replay & Human Overrides"},
    {"id": "06_failures",  "start": 69.7,  "end": 79.9,  "title": "Failure Clusters & Regressions"},
    {"id": "07_tests",     "start": 79.9,  "end": 89.8,  "title": "Release Gate Tests"},
    {"id": "08_incidents", "start": 89.8,  "end": 97.2,  "title": "Alerts & Incidents"},
    {"id": "09_report",    "start": 97.2,  "end": 104.3, "title": "Weekly Client Reports"},
    {"id": "10_outro",     "start": 104.3, "end": 117.84,"title": "Kivi by mydesignnexus"},
]


def fetch_demo_targets():
    """Login via API and discover the best flagged call (with audio) and report shareUrl."""
    login_req = urllib.request.Request(
        f"{BASE_URL}/api/v1/auth/login",
        data=json.dumps({"email": "owner@voiceworks.demo", "password": "Demo@12345"}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    cookie_val = ""
    with urllib.request.urlopen(login_req) as resp:
        for h in resp.headers.get_all("Set-Cookie") or []:
            if "kv_session=" in h:
                cookie_val = h.split("kv_session=")[1].split(";")[0]
                break

    def api_get(path):
        req = urllib.request.Request(
            f"{BASE_URL}{path}",
            headers={"Cookie": f"kv_session={cookie_val}"},
        )
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read().decode())

    calls_data = api_get("/api/v1/calls?limit=200")
    calls_data = api_get("/api/v1/calls?limit=600")
    calls = calls_data.get("items", calls_data.get("calls", []))
    crit_audio = [c for c in calls if (c.get("score") or 100) <= 40 and c.get("audioPath")]
    warn_audio = [c for c in calls if (c.get("score") or 100) <= 75 and c.get("audioPath")]
    with_audio = [c for c in calls if c.get("audioPath")]
    crit_any = [c for c in calls if (c.get("score") or 100) <= 40]
    chosen_call = (crit_audio or warn_audio or with_audio or crit_any or calls)[0]
    call_id = chosen_call["id"]

    reports_data = api_get("/api/v1/reports")
    reports = reports_data.get("reports", [])
    report_url = reports[0].get("shareUrl", "/app/reports") if reports else "/app/reports"
    if report_url.startswith("http"):
        from urllib.parse import urlparse
        report_url = urlparse(report_url).path

    print(f"[targets] cookie={'ok' if cookie_val else 'missing'} call_id={call_id} (score={chosen_call.get('score')}, audio={bool(chosen_call.get('audioPath'))}) report_url={report_url}")
    return cookie_val, call_id, report_url


def smooth_scroll(page, target_y: int, duration_s: float, steps: int = 36):
    """Smoothly ease-scroll the main scroll container or window."""
    start_y = page.evaluate("() => { const m = document.querySelector('main'); return (m && m.scrollHeight > m.clientHeight) ? m.scrollTop : window.scrollY; }")
    step_sleep = max(0.015, duration_s / steps)
    for i in range(1, steps + 1):
        t = i / steps
        # easeInOutCubic
        e = 4 * t * t * t if t < 0.5 else 1 - pow(-2 * t + 2, 3) / 2
        y = int(start_y + (target_y - start_y) * e)
        page.evaluate(f"""(y) => {{
            const m = document.querySelector('main');
            if (m && m.scrollHeight > m.clientHeight + 20) {{ m.scrollTop = y; }}
            else {{ window.scrollTo(0, y); }}
        }}""", y)
        time.sleep(step_sleep)


def inject_cursor_helper(page):
    """Add a subtle visible pointer indicator so clicks and hovers read clearly on video."""
    page.evaluate("""() => {
        if (document.getElementById('kivi-demo-cursor')) return;
        const c = document.createElement('div');
        c.id = 'kivi-demo-cursor';
        c.style.cssText = 'position:fixed;left:-40px;top:-40px;width:18px;height:18px;border-radius:50%;border:2px solid #2DD4BF;background:rgba(45,212,191,0.22);pointer-events:none;z-index:999999;transform:translate(-50%,-50%);transition:left 0.35s cubic-bezier(.22,1,.36,1),top 0.35s cubic-bezier(.22,1,.36,1),transform 0.15s ease;';
        document.body.appendChild(c);
    }""")


def move_and_click(page, selector_or_xy, pause_after=0.8):
    try:
        if isinstance(selector_or_xy, tuple):
            x, y = selector_or_xy
        else:
            loc = page.locator(selector_or_xy).first
            loc.wait_for(state="visible", timeout=3000)
            box = loc.bounding_box()
            if not box:
                return False
            x = box["x"] + box["width"] / 2
            y = box["y"] + box["height"] / 2
        page.evaluate(f"""([x,y]) => {{
            const c = document.getElementById('kivi-demo-cursor');
            if (c) {{ c.style.left = x + 'px'; c.style.top = y + 'px'; }}
        }}""", [x, y])
        time.sleep(0.45)
        page.evaluate("""() => {
            const c = document.getElementById('kivi-demo-cursor');
            if (c) { c.style.transform = 'translate(-50%,-50%) scale(0.72)'; setTimeout(()=>{ c.style.transform='translate(-50%,-50%) scale(1)'; }, 180); }
        }""")
        page.mouse.click(x, y)
        time.sleep(pause_after)
        return True
    except Exception:
        return False


def record_scene(playwright, scene_id: str, duration_s: float, cookie_val: str | None, fn):
    """Record a single 1920x1080 scene with Playwright, returning the raw webm path and trim offset."""
    tmp_dir = CLIPS_DIR / f"raw_{scene_id}"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True, exist_ok=True)

    browser = playwright.chromium.launch(
        executable_path=CHROMIUM_BIN,
        headless=True,
        args=["--no-sandbox", "--disable-gpu-sandbox", "--use-gl=angle", "--use-angle=swiftshader"],
    )
    context = browser.new_context(
        viewport={"width": 1920, "height": 1080},
        record_video_dir=str(tmp_dir),
        record_video_size={"width": 1920, "height": 1080},
        color_scheme="dark",
    )
    if cookie_val:
        context.add_cookies([{
            "name": "kv_session",
            "value": cookie_val,
            "domain": "localhost",
            "path": "/",
            "httpOnly": True,
            "sameSite": "Lax",
        }])
    page = context.new_page()
    t0 = time.monotonic()
    ready_offset = fn(page, t0, duration_s)
    elapsed_after_ready = time.monotonic() - (t0 + ready_offset)
    remaining = (duration_s + 3.2) - elapsed_after_ready
    if remaining > 0:
        time.sleep(remaining)

    video = page.video
    page.close()
    context.close()
    browser.close()
    raw_webm = Path(video.path())

    # Trim to exact duration_s starting at ready_offset, 1920x1080 30fps
    out_mp4 = CLIPS_DIR / f"{scene_id}.mp4"
    cmd = [
        "ffmpeg", "-y",
        "-ss", f"{max(0.0, ready_offset):.3f}",
        "-i", str(raw_webm),
        "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=#0B0D10,fps=30,tpad=stop_mode=clone:stop_duration=6,format=yuv420p",
        "-t", f"{duration_s:.3f}",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-an",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"[scene] {scene_id}: trimmed {duration_s:.2f}s (ready_offset={ready_offset:.2f}s) -> {out_mp4.name}")
    return out_mp4


def render_outro_html() -> str:
    return """<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Noto+Sans+Kannada:wght@500;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1920px; height: 1080px; background: #0B0D10; color: #F2F4F7; font-family: 'Onest', sans-serif; overflow: hidden; }
  .wrap {
    width: 100%; height: 100%; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 36px; position: relative;
    background: radial-gradient(circle at 50% 42%, rgba(45,212,191,0.08) 0%, rgba(11,13,16,0) 58%);
  }
  .grid {
    position: absolute; inset: 0; opacity: 0.16;
    background-image: linear-gradient(#1E2530 1px, transparent 1px), linear-gradient(90deg, #1E2530 1px, transparent 1px);
    background-size: 64px 64px;
  }
  .card {
    position: relative; z-index: 2; width: 1180px; padding: 68px 80px;
    background: #12161C; border: 1px solid #242C37; border-radius: 20px;
    display: flex; flex-direction: column; align-items: center; text-align: center; gap: 28px;
    box-shadow: 0 28px 80px rgba(0,0,0,0.55);
  }
  .brand { display: flex; align-items: center; gap: 18px; }
  .brand-name { font-size: 62px; font-weight: 700; letter-spacing: -0.03em; color: #F2F4F7; }
  .brand-kn { font-family: 'Noto Sans Kannada', sans-serif; font-size: 46px; font-weight: 600; color: #2DD4BF; }
  .tagline { font-size: 32px; font-weight: 500; color: #C5CDD8; letter-spacing: -0.01em; }
  .divider { width: 160px; height: 2px; background: #242C37; margin: 6px 0; }
  .credit { font-size: 24px; color: #9AA5B4; }
  .credit strong { color: #F2F4F7; font-weight: 600; }
  .url { font-family: 'JetBrains Mono', monospace; font-size: 20px; color: #2DD4BF; margin-top: -12px; }
  .wa {
    margin-top: 8px; display: inline-flex; align-items: center; gap: 16px;
    padding: 18px 36px; border-radius: 999px;
    background: #14362B; border: 1.5px solid #2DD4BF; color: #F2F4F7;
    font-size: 26px; font-weight: 600; font-family: 'JetBrains Mono', monospace;
  }
  .dot { width: 14px; height: 14px; border-radius: 50%; background: #2DD4BF; box-shadow: 0 0 12px #2DD4BF; }
  .pulse { animation: pulseFade 2.6s ease-in-out infinite; }
  @keyframes pulseFade { 0%, 100% { opacity: 0.72; } 50% { opacity: 1; } }
</style>
</head>
<body>
  <div class="wrap">
    <div class="grid"></div>
    <div class="card">
      <svg class="pulse" width="240" height="44" viewBox="0 0 240 44" fill="none">
        <path d="M4 22 H72 L86 8 L100 36 L114 4 L128 38 L142 14 L154 22 H236" stroke="#2DD4BF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div class="brand">
        <span class="brand-name">Kivi</span>
        <span class="brand-kn">ಕಿವಿ</span>
      </div>
      <div class="tagline">Hear every call your AI agent makes.</div>
      <div class="divider"></div>
      <div class="credit">Design &amp; developed by <strong>mydesignnexus</strong></div>
      <div class="url">https://www.mydesignnexus.in/</div>
      <div class="wa"><span class="dot"></span>WhatsApp Contact: +91 8861 241984</div>
    </div>
  </div>
</body>
</html>"""


def main():
    cookie_val, call_id, report_url = fetch_demo_targets()

    with sync_playwright() as p:
        # 1. Landing Page (00:00.0 - 00:20.3 = 20.3s)
        def s1(page, t0, dur):
            page.goto(f"{BASE_URL}/", wait_until="networkidle")
            time.sleep(1.2)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(4.2)  # Hold on hero + 3D acoustic listening field
            smooth_scroll(page, 1450, 5.5)  # Scroll past film box to architecture/evaluators/languages
            time.sleep(2.5)
            smooth_scroll(page, 2350, 4.5)  # Show capabilities & multi-language coverage
            time.sleep(2.0)
            return ready

        # 2. Live Overview (00:20.3 - 00:25.9 = 5.6s)
        def s2(page, t0, dur):
            page.goto(f"{BASE_URL}/app", wait_until="networkidle")
            time.sleep(1.0)
            # Save real live overview screenshot as poster.jpg!
            page.screenshot(path=str(OUT_DIR / "poster.jpg"), type="jpeg", quality=92)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(2.2)
            smooth_scroll(page, 380, 2.6)
            return ready

        # 3. Connect HMAC Webhooks & PII Redaction (00:25.9 - 00:37.6 = 11.7s)
        def s3(page, t0, dur):
            page.goto(f"{BASE_URL}/app/agents", wait_until="networkidle")
            time.sleep(1.0)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(1.2)
            # Click Connect tab if visible
            move_and_click(page, "button:has-text('Connect'), [role='tab']:has-text('Connect')", pause_after=2.8)
            smooth_scroll(page, 280, 1.8)
            time.sleep(1.0)
            # Navigate to Upload page to show PII redaction before storage
            page.goto(f"{BASE_URL}/app/upload", wait_until="networkidle")
            inject_cursor_helper(page)
            time.sleep(1.8)
            smooth_scroll(page, 240, 1.6)
            return ready

        # 4. 12 Evaluators & Critical Score Cap at 40 (00:37.6 - 00:52.4 = 14.8s)
        def s4(page, t0, dur):
            page.goto(f"{BASE_URL}/app/calls", wait_until="networkidle")
            time.sleep(1.0)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(2.4)
            # Click Flagged filter if present
            move_and_click(page, "button:has-text('Flagged'), button:has-text('Critical'), label:has-text('Flagged')", pause_after=2.2)
            smooth_scroll(page, 420, 4.2)
            time.sleep(2.0)
            smooth_scroll(page, 0, 2.5)
            return ready

        # 5. Call Replay: Waveform, Speaker Lanes, Transcript Jump & Overrides (00:52.4 - 01:09.7 = 17.3s)
        def s5(page, t0, dur):
            page.goto(f"{BASE_URL}/app/calls/{call_id}", wait_until="networkidle")
            time.sleep(1.4)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(3.5)  # Show waveform, speaker lanes, pinned markers
            # Click a transcript turn
            move_and_click(page, "[data-testid='transcript-turn'], button:has-text('0:'), div.cursor-pointer", pause_after=2.2)
            smooth_scroll(page, 560, 4.0)  # Scroll to 12 evaluators + evidence
            time.sleep(2.4)
            smooth_scroll(page, 1080, 3.2)  # Show human override & Turn into regression test
            time.sleep(1.5)
            return ready

        # 6. Failure Clusters & Version Regression (01:09.7 - 01:19.9 = 10.2s)
        def s6(page, t0, dur):
            page.goto(f"{BASE_URL}/app/failures", wait_until="networkidle")
            time.sleep(1.0)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(2.8)
            smooth_scroll(page, 420, 3.8)
            time.sleep(2.5)
            return ready

        # 7. Release Gate Test Suites (01:19.9 - 01:29.8 = 9.9s)
        def s7(page, t0, dur):
            page.goto(f"{BASE_URL}/app/tests", wait_until="networkidle")
            time.sleep(1.0)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(2.8)
            smooth_scroll(page, 480, 3.8)
            time.sleep(2.2)
            return ready

        # 8. Alerts & Incidents (01:29.8 - 01:37.2 = 7.4s)
        def s8(page, t0, dur):
            page.goto(f"{BASE_URL}/app/incidents", wait_until="networkidle")
            time.sleep(1.0)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(2.4)
            smooth_scroll(page, 460, 3.4)
            return ready

        # 9. Shareable Weekly Client Report (01:37.2 - 01:44.3 = 7.1s)
        def s9(page, t0, dur):
            page.goto(f"{BASE_URL}{report_url}", wait_until="networkidle")
            time.sleep(1.0)
            ready = time.monotonic() - t0
            inject_cursor_helper(page)
            time.sleep(2.4)
            smooth_scroll(page, 480, 3.4)
            return ready

        # 10. Outro & Contact Card (01:44.3 - 01:57.84 = 13.54s)
        def s10(page, t0, dur):
            outro_html = CLIPS_DIR / "outro.html"
            outro_html.write_text(render_outro_html(), encoding="utf-8")
            page.goto(outro_html.as_uri(), wait_until="networkidle")
            time.sleep(0.6)
            ready = time.monotonic() - t0
            time.sleep(dur)
            return ready

        fns = [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10]
        clip_paths = []
        for scene, fn in zip(SCENES, fns):
            dur = round(scene["end"] - scene["start"], 3)
            use_cookie = cookie_val if scene["id"] not in ("01_landing", "09_report", "10_outro") else None
            clip_paths.append(record_scene(p, scene["id"], dur, use_cookie, fn))

    # Create persistent mydesignnexus watermark PNG (bottom-right badge)
    badge_png = CLIPS_DIR / "watermark_badge.png"
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROMIUM_BIN, headless=True, args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 320, "height": 52})
        pg.set_content("""
        <html><body style="margin:0;background:transparent;display:flex;align-items:center;justify-content:flex-end;width:320px;height:52px;font-family:sans-serif;">
          <div style="display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:rgba(11,13,16,0.78);border:1px solid rgba(45,212,191,0.45);color:#E5EAF0;font-size:13px;font-weight:600;letter-spacing:0.01em;">
            <span style="width:7px;height:7px;border-radius:50%;background:#2DD4BF;display:inline-block;"></span>
            <span>mydesignnexus</span>
          </div>
        </body></html>""")
        pg.screenshot(path=str(badge_png), omit_background=True)
        b.close()

    # Concatenate all 10 clips
    concat_list = CLIPS_DIR / "concat.txt"
    concat_list.write_text("\n".join(f"file '{c.resolve()}'" for c in clip_paths), encoding="utf-8")
    raw_video = CLIPS_DIR / "video_concat.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
        "-c", "copy", str(raw_video)
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Mix voiceover + subtle warm ambient bed (117.84s)
    mixed_audio = OUT_DIR / "mixed_audio.aac"
    subprocess.run([
        "ffmpeg", "-y",
        "-i", str(FILM_DIR / "vo_master.wav"),
        "-f", "lavfi", "-i", "sine=frequency=110:duration=118,volume=0.018",
        "-f", "lavfi", "-i", "sine=frequency=164.81:duration=118,volume=0.012",
        "-filter_complex",
        "[1:a][2:a]amix=inputs=2:duration=shortest,lowpass=f=420,afade=t=in:st=0:d=2,afade=t=out:st=114:d=3.8[bed];"
        "[0:a]loudnorm=I=-16:TP=-1.5:LRA=11[vo];"
        "[vo][bed]amix=inputs=2:duration=first:dropout_transition=2[outa]",
        "-map", "[outa]", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        str(mixed_audio),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Composite watermark badge on every frame + mux audio -> 1080p MP4 (NO captions!)
    out_1080 = OUT_DIR / "kivi-film-1080p.mp4"
    subprocess.run([
        "ffmpeg", "-y",
        "-i", str(raw_video),
        "-i", str(badge_png),
        "-i", str(mixed_audio),
        "-filter_complex", "[0:v][1:v]overlay=W-w-28:H-h-22:format=auto,format=yuv420p[v]",
        "-map", "[v]", "-map", "2:a",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart", "-shortest",
        str(out_1080),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Render 720p MP4
    out_720 = OUT_DIR / "kivi-film-720p.mp4"
    subprocess.run([
        "ffmpeg", "-y",
        "-i", str(out_1080),
        "-vf", "scale=1280:720",
        "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart",
        str(out_720),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Write chapters.vtt (NO captions.vtt!)
    def fmt_ts(sec: float) -> str:
        m = int(sec // 60)
        s = sec - m * 60
        return f"00:{m:02d}:{s:06.3f}"

    chapters_lines = ["WEBVTT", ""]
    for i, sc in enumerate(SCENES, 1):
        chapters_lines.append(f"{i}")
        chapters_lines.append(f"{fmt_ts(sc['start'])} --> {fmt_ts(sc['end'])}")
        chapters_lines.append(sc["title"])
        chapters_lines.append("")
    (OUT_DIR / "chapters.vtt").write_text("\n".join(chapters_lines), encoding="utf-8")

    # Remove old captions.vtt from both film/out and client/public/media
    for p_cap in [OUT_DIR / "captions.vtt", PUBLIC_MEDIA / "captions.vtt"]:
        if p_cap.exists():
            p_cap.unlink()

    # Copy deliverables to client/public/media
    for fname in ["kivi-film-1080p.mp4", "kivi-film-720p.mp4", "poster.jpg", "chapters.vtt"]:
        shutil.copy2(OUT_DIR / fname, PUBLIC_MEDIA / fname)

    # Update SYNC_REPORT.md
    sync_lines = [
        "# Kivi Product Film — Live Screen-Recording Sync Report",
        "",
        "- **Format:** 1920×1080 H.264 (30 fps) + 48 kHz AAC stereo (`kivi-film-1080p.mp4` & `kivi-film-720p.mp4`)",
        "- **Duration:** 117.84 seconds (synced 1:1 to `film/vo_master.wav`)",
        "- **Visual Source:** Live interactive Chromium screen recordings of Kivi (`http://localhost:3000`)",
        "- **Captions:** Removed per user instruction (no burned-in captions, no `<track kind=\"captions\">`)",
        "- **Watermark:** Persistent `mydesignnexus` badge on every frame + closing WhatsApp contact card (`+91 8861 241984`)",
        "",
        "| # | Scene | Time Window | Duration | Live Screen |",
        "| --- | --- | --- | --- | --- |",
    ]
    for i, sc in enumerate(SCENES, 1):
        dur = sc["end"] - sc["start"]
        sync_lines.append(f"| {i} | {sc['title']} | `{fmt_ts(sc['start'])}` – `{fmt_ts(sc['end'])}` | {dur:.2f}s | `{sc['id']}` |")
    (FILM_DIR / "SYNC_REPORT.md").write_text("\n".join(sync_lines) + "\n", encoding="utf-8")

    print("\n=== DONE ===")
    for fname in ["kivi-film-1080p.mp4", "kivi-film-720p.mp4", "poster.jpg", "chapters.vtt"]:
        sz = (OUT_DIR / fname).stat().st_size
        print(f"  {fname}: {sz/1024/1024:.2f} MB")


if __name__ == "__main__":
    main()
