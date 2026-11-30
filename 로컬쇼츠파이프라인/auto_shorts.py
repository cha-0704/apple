# -*- coding: utf-8 -*-
"""
auto_shorts.py  —  LM Studio 대본 → VOICEVOX 음성 → 상단 자막(.ass) → FFmpeg 합성 → 업로드 문구
실행:
  python auto_shorts.py                         # 아래 TOPIC 으로 1편
  python auto_shorts.py --topic "돈에 관한 심리"   # 주제만 바꿔서 1편
  python auto_shorts.py --topics topics.txt     # 한 줄에 주제 하나, 여러 편 한 번에
  python auto_shorts.py --script 폰대본.txt       # 휴대폰 앱(쇼츠 스튜디오)에서 만든 대본으로 (LM Studio 없이)
필요:  pip install requests   /   LM Studio 서버(1234) + VOICEVOX(50021) 켜두기 / ffmpeg 설치
"""
import argparse, json, os, random, re, shutil, subprocess, sys, wave
from datetime import datetime
import requests

# ============ ✏️ 여기만 바꾸면 됩니다 ============
TOPIC      = "인간 심리에 관한 45초 일본어 숏츠 대본"
SPEAKER    = 3            # 3 = ずんだもん(ノーマル)
SPEED      = 1.3          # 숏츠용 1.3배속
FONT       = "Noto Sans JP"   # 없으면 "Meiryo" 또는 "Yu Gothic"
FONT_SIZE  = 80
MARGIN_TOP = 180          # 화면 위에서 180px 아래 (상단 UI 피하기)
BG_VIDEO   = "input.mp4"  # 배경 영상. bg/ 폴더에 mp4를 여러 개 넣으면 편마다 골라 씀
BGM        = "bgm.mp3"    # 배경음악(없으면 생략). bgm/ 폴더에 여러 개 넣어도 됨
BGM_VOLUME = 0.12         # 배경음악 크기 (0.08~0.2 추천)
CREDIT_ON_SCREEN = True   # 화면 아래에 "VOICEVOX:ずんだもん" 작게 표시
MODEL      = ""           # 비워두면 LM Studio에 로드된 모델 자동 사용
MAX_LINES  = 18           # 대본 최대 줄 수 (넘치면 잘라냄)
# ================================================

LM_URL = "http://localhost:1234/v1/chat/completions"
VV_URL = "http://localhost:50021"
HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)  # 상대 경로는 모두 이 스크립트 폴더 기준
KANA = re.compile("[\\u3040-\\u30ff]")                 # 히라가나·가타카나 (중국어 줄 걸러내기)
KO = re.compile("[\\uac00-\\ud7a3]")                   # 한글
VIDEO_EXT = (".mp4", ".mov", ".mkv", ".webm")
AUDIO_EXT = (".mp3", ".wav", ".m4a", ".ogg")


class StopRun(Exception):
    """이번 편만 실패 (배치에서는 다음 주제로 넘어감)"""


# ---------- 준비 점검 ----------
def check_servers(need_lm=True):
    """대본부터 쓰고 나서 VOICEVOX가 꺼져 있으면 시간 낭비라, 시작 전에 둘 다 확인"""
    try:
        requests.get(f"{VV_URL}/version", timeout=5).raise_for_status()
    except requests.RequestException:
        sys.exit("❌ VOICEVOX(50021)에 연결 못 함 → VOICEVOX 앱을 켜두세요.")
    if need_lm:  # 휴대폰 대본(--script)으로 만들 땐 LM Studio가 필요 없음
        try:
            requests.get(LM_URL.replace("/chat/completions", "/models"), timeout=5)
        except requests.RequestException:
            sys.exit("❌ LM Studio(1234)에 연결 못 함 → LM Studio에서 Start Server를 누르세요.")
    if not shutil.which("ffmpeg"):
        print("⚠️ ffmpeg가 없어요. 음성·자막까지만 만들고 영상 합성은 건너뜁니다.")


def speaker_name(speaker_id):
    """크레딧 표기용 캐릭터 이름 (예: ずんだもん)"""
    try:
        for sp in requests.get(f"{VV_URL}/speakers", timeout=10).json():
            if any(st.get("id") == speaker_id for st in sp.get("styles", [])):
                return sp["name"]
    except (requests.RequestException, ValueError, KeyError):
        pass
    return "ずんだもん" if speaker_id == 3 else f"speaker {speaker_id}"


def pick_model():
    if MODEL:
        return MODEL
    r = requests.get(LM_URL.replace("/chat/completions", "/models"), timeout=30)
    ids = [m["id"] for m in r.json().get("data", [])] if r.ok else []
    chat = [i for i in ids if "embed" not in i.lower()]   # 임베딩 모델 제외
    if not chat:
        sys.exit("❌ LM Studio에 로드된 모델이 없어요. 모델을 먼저 로드하세요.")
    return chat[0]


def chat(model, system, user, temperature=0.8):
    r = requests.post(LM_URL, json={
        "model": model, "temperature": temperature,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
    }, timeout=300)
    if not r.ok:
        raise StopRun(f"LM Studio 오류 {r.status_code}: {r.text[:300]}")
    text = r.json()["choices"][0]["message"]["content"] or ""
    return re.sub(r"<think>.*?</think>", "", text, flags=re.S)  # 추론형 모델 대비


# ---------- 1. 대본 ----------
def clean_lines(text):
    lines, seen = [], set()
    for ln in text.splitlines():
        ln = re.sub(r"[*_#`{}\\]", "", ln)                 # 마크다운·자막 명령 기호 제거
        ln = ln.replace("／", "/")                           # 전각 슬래시 → 반각
        ln = re.sub(r"^\s*(?:\d+\s*[.)．、:：]|[-•>])\s*", "", ln)  # 목록 번호(1. 2) - •)만 제거
        ln = re.sub(r"\s*/\s*", "/", ln).strip().strip("「」『』\"' /")
        key = ln.replace("/", "")
        # 가나가 있어야 일본어 (한자만 있는 중국어 줄 제외), 한국어 섞인 줄 제외, 같은 줄 반복 제외
        if ln and KANA.search(ln) and not KO.search(ln) and key not in seen:
            seen.add(key)
            lines.append(ln)
    return lines


def get_script(model, topic):
    print(f"1️⃣  LM Studio 대본 작성 중... (모델: {model})")
    system = ("あなたは日本語ショート動画の脚本家です。"
              "日本語の台詞だけを出力してください。説明・番号・記号・韓国語は禁止。"
              "1行目は視聴者が思わず止まる強いフック。最後の行は問いかけかオチで終える。"
              "1行に1文。文の中は助詞の区切りで「/」を入れ、区切り1つは7文字以内。")
    lines = clean_lines(chat(model, system, f"{topic}를 써줘. 12~16줄."))
    if len(lines) < 5:  # 너무 짧으면 한 번 더 시도
        print("  (대본이 너무 짧아서 한 번 더 요청)")
        lines = clean_lines(chat(model, system, f"{topic}를 써줘. 반드시 12~16줄.", 0.9))
    if not lines:
        raise StopRun("일본어 대본을 못 받았어요. 일본어를 잘하는 모델(Qwen, Gemma 등)을 로드해 보세요.")
    if len(lines) > MAX_LINES:
        print(f"  (대본 {len(lines)}줄 → {MAX_LINES}줄로 자름)")
        lines = lines[:MAX_LINES]
    print("▶ 대본:\n  " + "\n  ".join(lines))
    return lines


# ---------- 2. 음성 ----------
def tts(line, path):
    spoken = line.replace("/", "")            # '/'는 읽지 않게 제거
    q = requests.post(f"{VV_URL}/audio_query",
                      params={"text": spoken, "speaker": SPEAKER}, timeout=60)
    if q.status_code == 422 or q.status_code == 404:
        sys.exit(f"❌ VOICEVOX에 SPEAKER={SPEAKER} 번 목소리가 없어요. 맨 위 설정을 확인하세요.")
    q.raise_for_status()
    q = q.json()
    q["speedScale"] = SPEED
    s = requests.post(f"{VV_URL}/synthesis",
                      params={"speaker": SPEAKER}, json=q, timeout=120)
    s.raise_for_status()
    with open(path, "wb") as f:
        f.write(s.content)


def make_voice(lines, out):
    print("\n2️⃣  VOICEVOX 음성 변환 중...")
    parts = os.path.join(out, "parts")
    os.makedirs(parts, exist_ok=True)
    gap = 0.15                         # 문장 사이 쉬는 시간(초)
    timings, t, params, frames = [], 0.0, None, []
    for i, ln in enumerate(lines):
        p = os.path.join(parts, f"{i:02d}.wav")
        tts(ln, p)
        with wave.open(p, "rb") as w:
            params = params or w.getparams()
            data = w.readframes(w.getnframes())
            dur = w.getnframes() / w.getframerate()
        frames.append(data)
        frames.append(b"\x00" * int(params.framerate * gap) * params.sampwidth * params.nchannels)
        timings.append((t, t + dur, ln))
        t += dur + gap
        print(f"  ✔ {i+1}/{len(lines)}  {dur:.1f}초  {ln}")
    with wave.open(os.path.join(out, "voice.wav"), "wb") as w:
        w.setparams(params)
        w.writeframes(b"".join(frames))
    shutil.rmtree(parts, ignore_errors=True)   # 조각 파일 정리 (지난 편 찌꺼기 안 섞이게)
    print(f"▶ voice.wav 저장 완료 (총 {t:.1f}초)")
    if t > 60:
        print("  ⚠️ 60초가 넘어요. 쇼츠는 짧을수록 끝까지 보는 비율이 높아요. SPEED를 올리거나 줄 수를 줄여 보세요.")
    return timings, t


# ---------- 3. 자막 ----------
def ts(sec):
    cs = int(round(sec * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def make_ass(timings, total, credit, out):
    print("\n3️⃣  상단 자막(sub.ass) 생성 중...")
    events = []
    for start, end, ln in timings:
        chunks = [c for c in ln.split("/") if c.strip()] or [ln]
        total_chars = sum(len(c) for c in chunks)
        cur = start
        for c in chunks:                       # '/' 조각마다 글자 수 비율로 시간 배분
            d = (end - start) * len(c) / total_chars
            events.append(f"Dialogue: 0,{ts(cur)},{ts(cur + d)},TopSub,,0,0,0,,{c.strip()}")
            cur += d
    if CREDIT_ON_SCREEN:
        events.append(f"Dialogue: 1,{ts(0)},{ts(total)},Credit,,0,0,0,,{credit}")
    ass = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: TopSub,{FONT},{FONT_SIZE},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,6,2,8,60,60,{MARGIN_TOP},1
Style: Credit,{FONT},34,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,0,1,40,40,340,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(events) + "\n"
    with open(os.path.join(out, "sub.ass"), "w", encoding="utf-8") as f:
        f.write(ass)
    print(f"▶ sub.ass 저장 완료 (자막 {len(events)}개)")


# ---------- 4. 영상 ----------
def pick_file(single, folder, exts):
    """폴더에 여러 개 있으면 랜덤으로 하나 (편마다 화면이 달라 보이게), 없으면 단일 파일"""
    if os.path.isdir(folder):
        files = sorted(os.path.join(folder, f) for f in os.listdir(folder) if f.lower().endswith(exts))
        if files:
            return os.path.abspath(random.choice(files))
    return os.path.abspath(single) if os.path.exists(single) else None


def make_video(total, out):
    print("\n4️⃣  FFmpeg 영상 합성 중...")
    if not shutil.which("ffmpeg"):
        print("⚠️ ffmpeg가 없어서 영상 합성은 건너뜀 (voice.wav / sub.ass 는 완성됨)")
        return
    bg = pick_file(BG_VIDEO, "bg", VIDEO_EXT)
    bgm = pick_file(BGM, "bgm", AUDIO_EXT)
    if bg:
        print(f"  배경: {os.path.basename(bg)}")
        src = ["-stream_loop", "-1", "-i", bg]
    else:
        print(f"  ({BG_VIDEO} 없음 → 검은 배경 사용. 수익화하려면 배경 영상을 꼭 넣으세요)")
        src = ["-f", "lavfi", "-i", "color=c=black:s=1080x1920:r=30"]
    audio = ["-i", "voice.wav"]
    if bgm:
        print(f"  배경음악: {os.path.basename(bgm)} (볼륨 {BGM_VOLUME})")
        audio += ["-stream_loop", "-1", "-i", bgm]
        amap = ["-filter_complex",
                f"[2:a]volume={BGM_VOLUME}[b];[1:a][b]amix=inputs=2:duration=first:normalize=0[a]",
                "-map", "[a]"]
    else:
        amap = ["-map", "1:a"]
    # cwd=out 에서 실행: Windows 경로(C:\...)를 ass 필터에 넣으면 깨지기 때문
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-stats", *src, *audio,
           "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,ass=sub.ass",
           "-map", "0:v", *amap, "-t", f"{total:.2f}",
           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
           "-movflags", "+faststart", "output.mp4"]
    subprocess.run(cmd, check=True, cwd=out)
    print("▶ output.mp4 완성! 🎉")


# ---------- 5. 업로드 문구 ----------
def make_upload_text(model, lines, credit, out, meta=None):
    print("\n5️⃣  제목·설명·해시태그 작성 중...")
    if not meta and model:  # 휴대폰 대본에 이미 들어 있으면 그걸 쓰고, 없으면 LM Studio에 요청
        try:
            text = chat(model,
                        "あなたはYouTubeショートの運用担当です。JSONだけを出力してください。",
                        "次の台本のショート動画に付ける {\"title\": 40文字以内の日本語タイトル, "
                        "\"description\": 2〜3文の日本語説明, \"hashtags\": [#付き日本語ハッシュタグ5個]} "
                        "をJSONで作って。誇張や嘘は禁止。\n\n" + "\n".join(l.replace("/", "") for l in lines),
                        0.7)
            m = re.search(r"\{.*\}", text, flags=re.S)
            meta = json.loads(m.group(0)) if m else {}
        except (StopRun, ValueError, requests.RequestException) as e:
            print(f"  (자동 작성 실패, 기본 문구 사용: {e})")
    if not isinstance(meta, dict):
        meta = {}
    title = str(meta.get("title") or lines[0].replace("/", ""))[:100]
    desc = str(meta.get("description") or "")
    raw_tags = meta.get("hashtags") or []
    if isinstance(raw_tags, str):  # 모델이 목록 대신 "#a #b" 한 줄로 줄 때
        raw_tags = raw_tags.split()
    tags = [t if str(t).startswith("#") else f"#{t}" for t in raw_tags][:8]
    if "#shorts" not in [t.lower() for t in tags]:
        tags.append("#shorts")
    body = "\n".join([
        "【タイトル】", title, "",
        "【説明】", desc, "", " ".join(tags), "",
        credit,            # VOICEVOX 이용 규약: 크레딧 표기 필수
        "", "【台本】", *[l.replace("/", "") for l in lines], "",
    ])
    with open(os.path.join(out, "upload.txt"), "w", encoding="utf-8") as f:
        f.write(body)
    print(f"▶ upload.txt 저장 완료 — 제목: {title}")


# ---------- 실행 ----------
def read_phone_script(path):
    """휴대폰 앱이 내보낸 대본 파일: '# topic:', '# title:', '# description:', '# hashtags:' 머리줄 + 대본 줄"""
    meta, body = {}, []
    with open(path, encoding="utf-8-sig") as f:
        for raw in f:
            ln = raw.strip()
            m = re.match(r"^#\s*(topic|title|description|hashtags)\s*:\s*(.*)$", ln, flags=re.I)
            if m:
                meta[m.group(1).lower()] = m.group(2).strip()
            elif ln and not ln.startswith("#"):
                body.append(ln)
    lines = clean_lines("\n".join(body))[:MAX_LINES]
    if not lines:
        raise StopRun(f"{os.path.basename(path)} 에서 일본어 대본 줄을 못 찾았어요.")
    topic = meta.pop("topic", "") or os.path.splitext(os.path.basename(path))[0]
    return topic, lines, meta


def run_one(model, topic, credit, index=1, lines=None, meta=None):
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    out = os.path.join(HERE, "output", f"{stamp}_{index:02d}")
    os.makedirs(out, exist_ok=True)
    print(f"\n🎬 [{index}] {topic}\n   → {out}")
    if lines is None:
        lines = get_script(model, topic)
    else:
        print("1️⃣  휴대폰 대본 사용:\n  " + "\n  ".join(lines))
    with open(os.path.join(out, "script.txt"), "w", encoding="utf-8") as f:
        f.write(f"# {topic}\n" + "\n".join(lines) + "\n")
    timings, total = make_voice(lines, out)
    make_ass(timings, total, credit, out)
    make_video(total, out)
    make_upload_text(model, lines, credit, out, meta)
    return out


def main():
    ap = argparse.ArgumentParser(description="일본어 쇼츠 자동 생성")
    ap.add_argument("--topic", help="주제 1개 (없으면 맨 위 TOPIC)")
    ap.add_argument("--topics", help="주제 파일 (한 줄에 하나, #으로 시작하면 무시)")
    ap.add_argument("--script", nargs="+", metavar="대본.txt",
                    help="휴대폰 앱(쇼츠 스튜디오)에서 내보낸 대본 파일. 여러 개 가능. LM Studio 없이 음성·영상만 만듦")
    args = ap.parse_args()

    if args.script:
        check_servers(need_lm=False)
        credit = f"VOICEVOX:{speaker_name(SPEAKER)}"
        done, failed = [], []
        for i, path in enumerate(args.script, 1):
            try:
                topic, lines, meta = read_phone_script(path)
                done.append(run_one(None, topic, credit, i, lines=lines, meta=meta))
            except (StopRun, OSError, requests.RequestException, subprocess.CalledProcessError) as e:
                print(f"❌ [{i}] {path} 실패: {e}")
                failed.append(path)
        print(f"\n✅ 끝! 성공 {len(done)}편 / 실패 {len(failed)}편 → {os.path.join(HERE, 'output')}")
        if failed and not done:
            sys.exit(1)
        return

    if args.topics:
        with open(args.topics, encoding="utf-8") as f:
            topics = [l.strip() for l in f if l.strip() and not l.strip().startswith("#")]
    else:
        topics = [args.topic or TOPIC]
    if not topics:
        sys.exit("❌ 주제 파일이 비어 있어요.")

    check_servers()
    model = pick_model()
    credit = f"VOICEVOX:{speaker_name(SPEAKER)}"
    done, failed = [], []
    for i, topic in enumerate(topics, 1):
        try:
            done.append(run_one(model, topic, credit, i))
        except (StopRun, requests.RequestException, subprocess.CalledProcessError) as e:
            print(f"❌ [{i}] 실패: {e}")
            failed.append(topic)
    print(f"\n✅ 끝! 성공 {len(done)}편 / 실패 {len(failed)}편 → {os.path.join(HERE, 'output')}")
    for t in failed:
        print(f"   ✗ {t}")
    if failed and not done:
        sys.exit(1)


if __name__ == "__main__":
    try:
        main()
    except requests.exceptions.ConnectionError as e:
        port = "1234(LM Studio)" if "1234" in str(e) else "50021(VOICEVOX)"
        sys.exit(f"❌ {port} 서버에 연결 못 함 → 해당 프로그램을 켜두었는지 확인하세요.")
    except KeyboardInterrupt:
        sys.exit("\n중단했어요.")
