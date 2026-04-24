#!/usr/bin/env python3
"""VYRA -- Automated Video Generation Pipeline.

Produces 60-second vertical videos (9:16) for YouTube Shorts / TikTok
without manual intervention.

Usage:
    export GEMINI_API_KEY="..."
    export HF_TOKEN="..."
    python vyra.py
"""

import asyncio
import json
import os
import shutil
import subprocess
import sys
import textwrap
from datetime import datetime
from pathlib import Path

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

VIDEO_WIDTH = 1080
VIDEO_HEIGHT = 1920
FPS = 30
UPSCALE_WIDTH = 4320  # 4x output width for smooth Ken Burns zoom headroom

SCRIPT_PROMPT = (
    'You are a master storyteller specializing in "Glitch in the Matrix" '
    "and simulation theory conspiracies. Write a gripping, suspenseful "
    "150-word script for a short-form video. Hook the viewer in the first "
    "3 seconds with a bizarre, unsettling story about reality breaking. "
    "Keep sentences short and punchy. End with an open-ended question."
)

IMAGE_STYLE_PREFIX = (
    "dark surreal liminal space, eerie atmosphere, unsettling, "
    "cinematic lighting, 8k, photorealistic, "
)

EDGE_TTS_VOICE = "en-US-GuyNeural"
EDGE_TTS_RATE = "-10%"
EDGE_TTS_PITCH = "-5Hz"

HF_IMAGE_MODEL = "stabilityai/stable-diffusion-xl-base-1.0"
IMAGE_COUNT = 5
IMAGE_W = 768
IMAGE_H = 1344  # roughly 9:16

WHISPER_MODEL_SIZE = "base"

# Ken Burns zoom/pan filter variants (cycled per image)
KENBURNS_FILTERS = [
    # Slow zoom in from centre
    "z='min(zoom+0.0015,1.5)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
    # Pan left to right at fixed zoom
    "z='1.3':x='if(eq(on,1),0,x+2)':y='ih/2-(ih/zoom/2)'",
    # Slow zoom out
    "z='if(eq(on,1),1.5,max(zoom-0.0015,1.0))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
    # Pan right to left at fixed zoom
    "z='1.3':x='if(eq(on,1),iw/zoom,max(x-2,0))':y='ih/2-(ih/zoom/2)'",
    # Zoom in from top-left corner
    "z='min(zoom+0.0015,1.5)':x='0':y='0'",
]

# ---------------------------------------------------------------------------
# Step 1 -- Script Generation (Gemini API)
# ---------------------------------------------------------------------------


def generate_script(api_key: str) -> str:
    """Call Google Gemini (free tier) to produce a short-form video script."""
    import google.generativeai as genai

    genai.configure(api_key=api_key)
    model = genai.GenerativeModel("gemini-1.5-flash")
    response = model.generate_content(SCRIPT_PROMPT)
    return response.text.strip()


def extract_image_prompts(script_text: str, api_key: str, count: int = IMAGE_COUNT) -> list[str]:
    """Ask Gemini for *count* image-generation prompts based on the script."""
    import google.generativeai as genai

    genai.configure(api_key=api_key)
    model = genai.GenerativeModel("gemini-1.5-flash")
    prompt = (
        f"Given this script for a short-form video:\n\n"
        f'"""\n{script_text}\n"""\n\n'
        f"Generate exactly {count} short image descriptions (one per line) "
        f"that capture key visual moments. Focus on eerie, surreal, liminal "
        f"spaces and unsettling imagery. Return ONLY the prompts, one per "
        f"line, no numbering or bullet points."
    )
    response = model.generate_content(prompt)
    lines = [ln.strip() for ln in response.text.strip().splitlines() if ln.strip()]

    prompts: list[str] = []
    for line in lines[:count]:
        prompts.append(IMAGE_STYLE_PREFIX + line)

    # Pad with a generic fallback if the LLM returned fewer lines
    while len(prompts) < count:
        prompts.append(
            IMAGE_STYLE_PREFIX + "empty corridor stretching into darkness, "
            "flickering fluorescent lights, VHS distortion"
        )
    return prompts


# ---------------------------------------------------------------------------
# Step 2 -- Voice Generation (edge-tts)
# ---------------------------------------------------------------------------


async def generate_voice(script_text: str, output_path: str) -> str:
    """Produce a dark / mysterious voiceover MP3 via edge-tts."""
    import edge_tts

    comm = edge_tts.Communicate(
        text=script_text,
        voice=EDGE_TTS_VOICE,
        rate=EDGE_TTS_RATE,
        pitch=EDGE_TTS_PITCH,
    )
    await comm.save(output_path)
    return output_path


# ---------------------------------------------------------------------------
# Step 3 -- Visuals Generation (Hugging Face Inference API)
# ---------------------------------------------------------------------------


def generate_images(prompts: list[str], output_dir: str, hf_token: str) -> list[str]:
    """Generate images via the free Hugging Face Inference API."""
    from huggingface_hub import InferenceClient

    client = InferenceClient(token=hf_token)
    paths: list[str] = []

    for idx, prompt in enumerate(prompts):
        dest = os.path.join(output_dir, f"image_{idx:02d}.png")
        print(f"  Generating image {idx + 1}/{len(prompts)} ...")
        try:
            image = client.text_to_image(
                prompt,
                model=HF_IMAGE_MODEL,
                width=IMAGE_W,
                height=IMAGE_H,
            )
            image.save(dest)
        except Exception as exc:
            print(f"  Warning: image {idx + 1} failed ({exc}); using dark fallback")
            _create_fallback_image(dest)
        paths.append(dest)

    return paths


def _create_fallback_image(path: str) -> None:
    """Save a solid dark image as a placeholder when generation fails."""
    from PIL import Image

    Image.new("RGB", (IMAGE_W, IMAGE_H), color=(10, 10, 15)).save(path)


# ---------------------------------------------------------------------------
# Step 4 -- Video Assembly (FFmpeg)
# ---------------------------------------------------------------------------


def get_audio_duration(audio_path: str) -> float:
    """Return the duration of *audio_path* in seconds (via ffprobe)."""
    proc = subprocess.run(
        [
            "ffprobe", "-v", "quiet",
            "-show_entries", "format=duration",
            "-of", "json",
            audio_path,
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    return float(json.loads(proc.stdout)["format"]["duration"])


# -- Subtitle helpers -------------------------------------------------------


def generate_subtitles(audio_path: str) -> list[dict]:
    """Transcribe *audio_path* with Whisper and return 2-3-word chunks."""
    try:
        import whisper
    except ImportError:
        print("  Whisper not installed -- falling back to estimated timings")
        return []

    model = whisper.load_model(WHISPER_MODEL_SIZE)
    result = model.transcribe(audio_path, word_timestamps=True)

    words: list[dict] = []
    for seg in result["segments"]:
        for w in seg.get("words", []):
            words.append(
                {"word": w["word"].strip(), "start": w["start"], "end": w["end"]}
            )
    return _group_words(words)


def generate_subtitles_fallback(script_text: str, audio_duration: float) -> list[dict]:
    """Estimate subtitle timings proportionally when Whisper is unavailable."""
    tokens = script_text.split()
    time_per_word = audio_duration / max(len(tokens), 1)

    raw_words = [
        {"word": w, "start": i * time_per_word, "end": (i + 1) * time_per_word}
        for i, w in enumerate(tokens)
    ]
    return _group_words(raw_words)


def _group_words(words: list[dict]) -> list[dict]:
    """Merge word-level entries into 2-3-word subtitle chunks."""
    chunks: list[dict] = []
    i = 0
    while i < len(words):
        size = 3 if len(chunks) % 2 == 0 else 2
        size = min(size, len(words) - i)
        group = words[i : i + size]
        chunks.append(
            {
                "text": " ".join(g["word"] for g in group),
                "start": group[0]["start"],
                "end": group[-1]["end"],
            }
        )
        i += size
    return chunks


def _ass_timestamp(seconds: float) -> str:
    """Format *seconds* as an ASS timestamp ``H:MM:SS.cc``."""
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    cs = int((seconds % 1) * 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def create_subtitle_file(chunks: list[dict], output_path: str) -> str:
    """Write an ASS subtitle file with bold, centred text (2-3 words)."""
    header = textwrap.dedent(
        f"""\
        [Script Info]
        Title: VYRA Subtitles
        ScriptType: v4.00+
        PlayResX: {VIDEO_WIDTH}
        PlayResY: {VIDEO_HEIGHT}
        WrapStyle: 0

        [V4+ Styles]
        Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
        Style: Default,Impact,72,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,4,0,5,40,40,40,0

        [Events]
        Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
        """
    )

    lines: list[str] = []
    for ch in chunks:
        start = _ass_timestamp(ch["start"])
        end = _ass_timestamp(ch["end"])
        lines.append(f"Dialogue: 0,{start},{end},Default,,0,0,0,,{ch['text'].upper()}")

    Path(output_path).write_text(header + "\n".join(lines) + "\n")
    return output_path


# -- Ken Burns + final assembly ---------------------------------------------


def _build_kenburns_segment(
    image_path: str,
    segment_path: str,
    duration: float,
    effect_index: int,
) -> None:
    """Render one image into a Ken-Burns-effect video segment."""
    effect = KENBURNS_FILTERS[effect_index % len(KENBURNS_FILTERS)]
    frames = int(duration * FPS)
    vf = (
        f"scale={UPSCALE_WIDTH}:-2,"
        f"zoompan={effect}:d={frames}:s={VIDEO_WIDTH}x{VIDEO_HEIGHT}:fps={FPS},"
        f"format=yuv420p"
    )
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-loop", "1", "-i", image_path,
            "-vf", vf,
            "-t", str(duration),
            "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-pix_fmt", "yuv420p",
            segment_path,
        ],
        capture_output=True,
        check=True,
    )


def assemble_video(
    images: list[str],
    audio_path: str,
    subtitle_path: str,
    output_path: str,
) -> str:
    """Combine Ken-Burns image segments, audio, and subtitles into one MP4."""
    duration = get_audio_duration(audio_path)
    per_image = duration / len(images)

    temp_dir = os.path.join(os.path.dirname(output_path), "_temp_segments")
    os.makedirs(temp_dir, exist_ok=True)

    # 1. Render each image as a Ken Burns segment
    segment_paths: list[str] = []
    for i, img in enumerate(images):
        seg = os.path.join(temp_dir, f"seg_{i:02d}.mp4")
        print(f"  Rendering Ken Burns segment {i + 1}/{len(images)} ...")
        _build_kenburns_segment(img, seg, per_image, i)
        segment_paths.append(seg)

    # 2. Concatenate segments
    concat_list = os.path.join(temp_dir, "concat.txt")
    with open(concat_list, "w") as fh:
        for seg in segment_paths:
            fh.write(f"file '{seg}'\n")

    concat_video = os.path.join(temp_dir, "concat.mp4")
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-f", "concat", "-safe", "0",
            "-i", concat_list,
            "-c", "copy",
            concat_video,
        ],
        capture_output=True,
        check=True,
    )

    # 3. Mux audio + burn-in subtitles
    print("  Muxing audio and burning subtitles ...")
    subprocess.run(
        [
            "ffmpeg", "-y",
            "-i", concat_video,
            "-i", audio_path,
            "-vf", f"ass={subtitle_path}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-c:a", "aac", "-b:a", "192k",
            "-shortest",
            "-pix_fmt", "yuv420p",
            output_path,
        ],
        capture_output=True,
        check=True,
    )

    shutil.rmtree(temp_dir, ignore_errors=True)
    return output_path


# ---------------------------------------------------------------------------
# Dependency check
# ---------------------------------------------------------------------------


def _require_binary(name: str) -> None:
    if shutil.which(name) is None:
        sys.exit(f"Error: '{name}' not found on PATH. Install with: sudo apt install ffmpeg")


# ---------------------------------------------------------------------------
# Main Pipeline
# ---------------------------------------------------------------------------


def main() -> None:
    """Run the full VYRA pipeline end-to-end."""
    print("=" * 60)
    print("  VYRA -- Automated Video Generation Pipeline")
    print("=" * 60)

    _require_binary("ffmpeg")
    _require_binary("ffprobe")

    gemini_key = os.environ.get("GEMINI_API_KEY", "")
    hf_token = os.environ.get("HF_TOKEN", "")

    if not gemini_key:
        sys.exit(
            "Error: GEMINI_API_KEY not set.\n"
            "Get a free key at https://aistudio.google.com/app/apikey"
        )
    if not hf_token:
        sys.exit(
            "Error: HF_TOKEN not set.\n"
            "Get a free token at https://huggingface.co/settings/tokens"
        )

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    out = Path("output") / timestamp
    out.mkdir(parents=True, exist_ok=True)

    # -- Step 1: Script -------------------------------------------------------
    print("\n[VYRA] Step 1/4: Generating script ...")
    script_text = generate_script(gemini_key)
    (out / "script.txt").write_text(script_text)
    print(f"  Saved  -> {out / 'script.txt'}")
    print(f"  Preview: {script_text[:120]}...")

    print("  Extracting visual prompts ...")
    image_prompts = extract_image_prompts(script_text, gemini_key)

    # -- Step 2: Voice --------------------------------------------------------
    print("\n[VYRA] Step 2/4: Generating voiceover ...")
    audio_path = str(out / "voiceover.mp3")
    asyncio.run(generate_voice(script_text, audio_path))
    audio_dur = get_audio_duration(audio_path)
    print(f"  Saved  -> {audio_path}  ({audio_dur:.1f}s)")

    # -- Step 3: Visuals ------------------------------------------------------
    print("\n[VYRA] Step 3/4: Generating visuals ...")
    img_dir = out / "images"
    img_dir.mkdir(exist_ok=True)
    images = generate_images(image_prompts, str(img_dir), hf_token)
    print(f"  Generated {len(images)} images")

    # -- Step 4: Assembly -----------------------------------------------------
    print("\n[VYRA] Step 4/4: Assembling final video ...")

    print("  Transcribing audio for subtitles ...")
    chunks = generate_subtitles(audio_path)
    if not chunks:
        print("  Using fallback subtitle timing ...")
        chunks = generate_subtitles_fallback(script_text, audio_dur)

    sub_path = str(out / "subtitles.ass")
    create_subtitle_file(chunks, sub_path)
    print(f"  Subtitles -> {sub_path}")

    final_path = str(out / "vyra_final.mp4")
    assemble_video(images, audio_path, sub_path, final_path)

    print("\n" + "=" * 60)
    print(f"  Video ready : {final_path}")
    print(f"  Duration    : {audio_dur:.1f}s")
    print(f"  Resolution  : {VIDEO_WIDTH}x{VIDEO_HEIGHT} (9:16)")
    print("=" * 60)


if __name__ == "__main__":
    main()
