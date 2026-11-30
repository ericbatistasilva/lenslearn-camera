# LensLearn — Point Your Camera & Learn

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai)

**LensLearn** is a mobile-friendly web app built for Pollinations Quest `#20023`. Point your phone or laptop camera at anything — plants, rocks, landmarks, gadgets, or foreign text — and learn what it is in seconds using [pollinations.ai](https://pollinations.ai) vision models.

## ✨ Features

- **Live Camera & Photo Upload**: Uses the rear/front device camera (`getUserMedia`) or photo upload as fallback.
- **5 Learning Lenses**: Explore All, Nature & Geology, How It Works, History & Culture, and Read & Translate.
- **Follow-Up Questions & Voice Readout**: Ask deeper questions about the captured scene or listen aloud via Web Speech API.
- **Discovery Journal**: Saves your recent discoveries locally in the browser.
- **Bilingual UI**: Switch instantly between English (`EN`) and Portuguese (`PT`).
- **Pollinations Pay (BYOP)**: Uses the official `<polli-connect>` component (`@pollinations/ui`) so users connect their own Pollinations account and spend from their own balance with zero manual API key pasting.

## 🤖 Pollinations.ai Integration

- **Endpoint**: `POST https://gen.pollinations.ai/v1/chat/completions`
- **Default Model**: `deepseek/deepseek-v4.1-flash` (with automatic fallback to `z-ai/glm-5.3-flash`, `minimax/minimax-m3.1-flash`, and `openai/gpt-5.4-nano`)
- **Authentication**: Official `<polli-connect>` BYOP flow

## 🚀 Running Locally

Static HTML/CSS/JS — no build step required:

```bash
npx serve .
```
