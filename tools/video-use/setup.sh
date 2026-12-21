#!/usr/bin/env bash
# video-use 원클릭 설치 스크립트 (https://github.com/browser-use/video-use)
# 클라우드 세션 컨테이너가 바뀌어도 이 스크립트 한 번이면 다시 설치됩니다.
#
#   bash tools/video-use/setup.sh
#
# 하는 일: 저장소 클론/업데이트 → Python 의존성 설치 → ffmpeg 확인 →
#          Claude Code 스킬 등록(~/.claude/skills/video-use) → 헬퍼 동작 확인
# ElevenLabs 키는 선택 사항입니다. 없으면 음성 인식(transcribe)만 빠지고 나머지는 동작합니다.
set -euo pipefail

DEST="${VIDEO_USE_DIR:-$HOME/Developer/video-use}"
# 검토하고 테스트한 커밋에 고정합니다. 업데이트는 새 커밋을 검토한 뒤 이 값을 바꿔서만 합니다.
VIDEO_USE_REF="${VIDEO_USE_REF:-43cfc566833548093455c9d4a46bd69913b7e552}"

if [ ! -d "$DEST/.git" ]; then
  mkdir -p "$(dirname "$DEST")"
  git clone -q https://github.com/browser-use/video-use "$DEST"
fi
git -C "$DEST" fetch -q origin
git -C "$DEST" checkout -q --detach "$VIDEO_USE_REF"

if ! command -v ffmpeg >/dev/null || ! command -v ffprobe >/dev/null; then
  if command -v apt-get >/dev/null; then
    apt-get update -qq
    apt-get install -y -qq ffmpeg
  elif command -v brew >/dev/null; then
    brew install ffmpeg
  else
    echo "ffmpeg가 필요합니다: https://ffmpeg.org/download.html" >&2
    exit 1
  fi
fi
for bin in ffmpeg ffprobe; do
  if ! command -v "$bin" >/dev/null; then
    echo "$bin 설치에 실패했습니다. 직접 설치해 주세요: https://ffmpeg.org/download.html" >&2
    exit 1
  fi
done

cd "$DEST"
if command -v uv >/dev/null; then
  uv sync -q
  PY="uv run python"
else
  pip install -q -e .
  PY="python3"
fi

mkdir -p "$HOME/.claude/skills"
ln -sfn "$DEST" "$HOME/.claude/skills/video-use"

$PY helpers/timeline_view.py --help >/dev/null
echo "✅ video-use 준비 완료: $DEST"
echo "   $(ffprobe -version | head -1)"
if [ -n "${ELEVENLABS_API_KEY:-}" ] || grep -q '^ELEVENLABS_API_KEY=..' "$DEST/.env" 2>/dev/null; then
  echo "   ElevenLabs 키: 있음 (음성 인식 사용 가능)"
else
  echo "   ElevenLabs 키: 없음 (컷 편집·색 보정·렌더는 가능, 음성 인식만 불가)"
fi
