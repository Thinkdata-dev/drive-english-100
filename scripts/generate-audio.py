#!/usr/bin/env python3
"""
Drive English 100 — 운전 중 핸즈프리 순간 영작 MP3 자동 생성기
사용 예:
  .venv/bin/python scripts/generate-audio.py --days 1-6
  .venv/bin/python scripts/generate-audio.py --chapter 2
  .venv/bin/python scripts/generate-audio.py --all --pause 4.0
"""

import argparse
import asyncio
import json
import re
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "src" / "data" / "coreExpressions.json"
AUDIO_DIR = ROOT / "public" / "audio"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"

# 자연스러운 한국어·영어 남녀 원어민 Neural 음성 조합
VOICE_KO = "ko-KR-SunHiNeural"
VOICE_EN_F = "en-US-JennyNeural"
VOICE_EN_M = "en-US-GuyNeural"


def clean_pattern_for_tts(pattern: str) -> str:
    text = pattern.replace("p.p.", "").replace("...", " ").replace("~", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


async def tts_to_mp3(text: str, voice: str, out_path: Path, rate: str = "+0%") -> None:
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate)
    await comm.save(str(out_path))


def make_silence(duration_sec: float, out_path: Path) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=24000:cl=mono",
            "-t",
            f"{duration_sec:.2f}",
            "-ar",
            "24000",
            "-ac",
            "1",
            "-b:a",
            "96k",
            str(out_path),
        ],
        check=True,
    )


def make_soft_chime(out_path: Path) -> None:
    """정답 직전에 들리는 부드러운 짧은 안내 톤 (0.14초)"""
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=784:duration=0.14",
            "-af",
            "volume=0.18,afade=t=in:st=0:d=0.02,afade=t=out:st=0.08:d=0.06",
            "-ar",
            "24000",
            "-ac",
            "1",
            "-b:a",
            "96k",
            str(out_path),
        ],
        check=True,
    )


def normalize_segment(src: Path, dst: Path) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(src),
            "-ar",
            "24000",
            "-ac",
            "1",
            "-b:a",
            "96k",
            str(dst),
        ],
        check=True,
    )


async def generate_day_mp3(item: dict, pause_sec: float, en_slow_rate: str) -> Path:
    day = item["day"]
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    final_path = AUDIO_DIR / f"day-{day:03d}.mp3"

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        sil_short = tmp_dir / "sil_short.mp3"
        sil_med = tmp_dir / "sil_med.mp3"
        sil_pause = tmp_dir / "sil_pause.mp3"
        sil_repeat = tmp_dir / "sil_repeat.mp3"
        chime = tmp_dir / "chime.mp3"

        make_silence(0.55, sil_short)
        make_silence(0.95, sil_med)
        make_silence(pause_sec, sil_pause)
        make_silence(1.8, sil_repeat)
        make_soft_chime(chime)

        segments: list[Path] = []
        idx = 0

        async def add_speech(text: str, voice: str, rate: str = "+0%") -> None:
            nonlocal idx
            idx += 1
            raw = tmp_dir / f"seg_{idx:03d}_raw.mp3"
            norm = tmp_dir / f"seg_{idx:03d}.mp3"
            await tts_to_mp3(text, voice, raw, rate)
            normalize_segment(raw, norm)
            segments.append(norm)

        # 1) Day 인트로
        await add_speech(f"데이 {day}. {item['meaning']}.", VOICE_KO, "+2%")
        segments.append(sil_short)
        pat_spoken = clean_pattern_for_tts(item["pattern"])
        if pat_spoken:
            await add_speech(pat_spoken, VOICE_EN_F, en_slow_rate)
            segments.append(sil_med)

        # 2) 한→영 3초(기본 4초) 순간 영작 드릴 3문항
        for d_idx, dr in enumerate(item["drills"], 1):
            await add_speech(f"{d_idx}번. {dr['ko']}", VOICE_KO, "+2%")
            segments.append(sil_pause)  # 운전 중 직접 영작하는 침묵 구간
            segments.append(chime)
            segments.append(sil_short)
            # 여성 원어민 (약간 또박또박) → 따라 말하기
            await add_speech(dr["en"], VOICE_EN_F, en_slow_rate)
            segments.append(sil_repeat)
            # 남성 원어민 (자연 속도) → 따라 말하기
            await add_speech(dr["en"], VOICE_EN_M, "+0%")
            segments.append(sil_repeat)

        # 3) 실전 미니 대화 1회 (남/여 교차)
        await add_speech("짧은 실전 대화.", VOICE_KO, "+4%")
        segments.append(sil_short)
        for turn in item["dialogue"]:
            voice = VOICE_EN_M if turn["speaker"] == "A" else VOICE_EN_F
            await add_speech(turn["en"], voice, "+0%")
            segments.append(sil_short)

        segments.append(sil_med)

        # ffmpeg concat demuxer로 무손실 병합
        list_file = tmp_dir / "concat.txt"
        list_file.write_text(
            "\n".join(f"file '{p.as_posix()}'" for p in segments),
            encoding="utf-8",
        )
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(list_file),
                "-ar",
                "24000",
                "-ac",
                "1",
                "-b:a",
                "96k",
                str(final_path),
            ],
            check=True,
        )

    return final_path


def write_manifest(pause_sec: float) -> None:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    files: dict[str, str] = {}
    days: list[int] = []
    for p in sorted(AUDIO_DIR.glob("day-*.mp3")):
        m = re.match(r"day-(\d+)\.mp3$", p.name)
        if m:
            d = int(m.group(1))
            days.append(d)
            files[str(d)] = f"/audio/{p.name}"

    manifest = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "pauseSeconds": pause_sec,
        "availableDays": sorted(days),
        "files": files,
    }
    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def parse_days_arg(days_str: str) -> set[int]:
    result: set[int] = set()
    for part in days_str.split(","):
        part = part.strip()
        if "-" in part:
            s, e = part.split("-", 1)
            result.update(range(int(s), int(e) + 1))
        elif part:
            result.add(int(part))
    return result


async def main() -> None:
    parser = argparse.ArgumentParser(description="Drive English 100 MP3 생성기")
    parser.add_argument("--days", type=str, help="생성할 Day 범위 (예: 1-6 또는 1,3,5)")
    parser.add_argument("--chapter", type=int, help="특정 챕터 번호만 생성 (예: 1)")
    parser.add_argument("--all", action="store_true", help="100개 전체 생성")
    parser.add_argument("--pause", type=float, default=4.0, help="영작 침묵 시간(초, 기본 4.0)")
    parser.add_argument("--slow-rate", type=str, default="-8%", help="1회차 영어 속도 (기본 -8%)")
    parser.add_argument("--concurrency", type=int, default=4, help="동시 생성 워커 수 (기본 4)")
    parser.add_argument("--skip-existing", action="store_true", help="이미 생성된 MP3는 건너뛰기")
    args = parser.parse_args()

    items = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    if args.all:
        targets = items
    elif args.chapter:
        targets = [x for x in items if x["chapter"] == args.chapter]
    elif args.days:
        wanted = parse_days_arg(args.days)
        targets = [x for x in items if x["day"] in wanted]
    else:
        targets = [x for x in items if 1 <= x["day"] <= 6]

    if args.skip_existing:
        targets = [
            x for x in targets
            if not (AUDIO_DIR / f"day-{x['day']:03d}.mp3").exists()
        ]

    print(f"🎙️ 총 {len(targets)}개 트랙 생성 시작 (침묵 {args.pause}초, 동시성 {args.concurrency})...")
    sem = asyncio.Semaphore(max(1, args.concurrency))

    async def worker(item: dict) -> None:
        async with sem:
            for attempt in range(1, 4):
                try:
                    out = await generate_day_mp3(item, args.pause, args.slow_rate)
                    size_kb = out.stat().st_size / 1024
                    print(f"  ✓ Day {item['day']:03d} ({item['pattern']}) -> {out.name} ({size_kb:.0f} KB)", flush=True)
                    return
                except Exception as exc:
                    if attempt == 3:
                        raise
                    print(f"  ⚠️ Day {item['day']:03d} 재시도 ({attempt}/3): {exc}", flush=True)
                    await asyncio.sleep(2 * attempt)

    await asyncio.gather(*(worker(it) for it in targets))

    write_manifest(args.pause)
    print(f"✅ 완료! manifest 갱신: {MANIFEST_PATH}")


if __name__ == "__main__":
    asyncio.run(main())
