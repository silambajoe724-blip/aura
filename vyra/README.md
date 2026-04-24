# VYRA -- Automated Video Generation Pipeline

Produces **60-second vertical videos** (9:16) for YouTube Shorts and TikTok
without manual intervention.

## Pipeline overview

| Step | What happens | Tool |
|------|-------------|------|
| 1. Script | Generates a "Glitch in the Matrix" story via LLM | Google Gemini (free tier) |
| 2. Voice | Converts script to dark / mysterious voiceover | `edge-tts` (Microsoft Edge TTS) |
| 3. Visuals | Generates 5 surreal / liminal-space images | Hugging Face Inference API (Stable Diffusion XL) |
| 4. Assembly | Ken Burns slideshow + hardcoded subtitles | FFmpeg + OpenAI Whisper |

## Prerequisites

* **Python 3.10+**
* **FFmpeg** (with libass for subtitle burn-in)

```bash
# Ubuntu / Debian
sudo apt update && sudo apt install -y ffmpeg

# macOS (Homebrew)
brew install ffmpeg
```

## Installation

```bash
cd vyra
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

> **Note:** `openai-whisper` pulls in PyTorch (~2 GB). If Whisper is not
> installed the script will fall back to estimated subtitle timings based on
> word count and audio duration.

## API keys (free tier)

| Variable | Where to get it |
|----------|----------------|
| `GEMINI_API_KEY` | <https://aistudio.google.com/app/apikey> |
| `HF_TOKEN` | <https://huggingface.co/settings/tokens> |

```bash
export GEMINI_API_KEY="your-key-here"
export HF_TOKEN="your-token-here"
```

## Usage

```bash
python vyra.py
```

Output is written to `output/<timestamp>/`:

```
output/20250424_153012/
  script.txt          # Generated script
  voiceover.mp3       # TTS audio
  images/             # 5 generated images
  subtitles.ass       # ASS subtitle file
  vyra_final.mp4      # Ready-to-upload video
```

## Configuration

All tuneable constants live at the top of `vyra.py`:

| Constant | Default | Description |
|----------|---------|-------------|
| `VIDEO_WIDTH` / `VIDEO_HEIGHT` | 1080 x 1920 | Output resolution (9:16) |
| `FPS` | 30 | Frames per second |
| `EDGE_TTS_VOICE` | `en-US-GuyNeural` | TTS voice (deep male) |
| `EDGE_TTS_RATE` | `-10%` | Slightly slower for dramatic effect |
| `HF_IMAGE_MODEL` | `stabilityai/stable-diffusion-xl-base-1.0` | Image model |
| `IMAGE_COUNT` | 5 | Number of images to generate |
| `WHISPER_MODEL_SIZE` | `base` | Whisper model (`tiny`, `base`, `small`, `medium`) |

## How it works

### Ken Burns effect

Each image is up-scaled to 4x the output width, then the FFmpeg `zoompan`
filter applies a slow zoom or pan over the duration of that image's segment.
Five different effects cycle through the images so the video never feels
static:

1. Slow zoom in from centre
2. Pan left to right
3. Slow zoom out
4. Pan right to left
5. Zoom in from top-left corner

### Subtitles

Whisper transcribes the voiceover with word-level timestamps. Words are then
grouped into **2-3 word chunks** and rendered in bold Impact font, centred on
screen, via an ASS subtitle file that FFmpeg burns directly into the video.
