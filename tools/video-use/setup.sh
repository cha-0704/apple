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

if [ -d "$DEST/.git" ]; then
  git -C "$DEST" pull --ff-only -q
else
  mkdir -p "$(dirname "$DEST")"
  git clone -q https://github.com/browser-use/video-use "$DEST"
fi

if ! command -v ffmpeg >/dev/null || ! command -v ffprobe >/dev/null; then
  if command -v apt-get >/dev/null; then
    apt-get update -qq && apt-get install -y -qq ffmpeg
  elif command -v brew >/dev/null; then
    brew install ffmpeg
  else
    echo "ffmpeg가 필요합니다: https://ffmpeg.org/download.html" >&2
    exit 1
  fi
fi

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
