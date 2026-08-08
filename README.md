# Strumthing · The Apple-Style Multilingual Cover Studio

> **Replit Buildathon Submission** | *Category: AI-Agent Apps / Design Systems*

**Strumthing** is a polished, fully functional web app that transforms your device into a professional music cover studio. Featuring a sleek **Apple-inspired Dark Burgundy design system**, it combines real-time AI chord detection, multilingual lyric teleprompting, and synchronized video recording into one seamless experience.

Built for musicians, creators, and language learners who want to create shareable, high-quality cover videos instantly.

---

## Why Strumthing? (Competition Highlights)

### Well-Designed: Apple Eesthetic Design System
- **Visual Language**: Inspired by Apple Music and macOS, featuring deep burgundy gradients (`#1a0508`), pure white typography, and frosted glassmorphism.
- **UX Polish**: Smooth 24px rounded corners, subtle backdrop blurs, and fluid animations that feel native on any device.
- **Typography**: Uses system-native fonts for crisp readability, paired with *Departure Mono* for a retro-modern tech feel.

### Rich & Interactive: Multi-Screen Workflow
1. **Setup Studio**: Configure song details, capo position, and language pairs.
2. **Rehearsal Mode**: Tap-to-sync lyrics with precision timing.
3. **Recording Studio**: Real-time teleprompter + live chord visualization + camera feed.
4. **Export**: Download a fully baked WebM video with embedded overlays.

### Connected: Real Integrations
- **Web Audio API**: Real-time pitch detection to estimate guitar chords and notes live.
- **MediaStream Recording**: Captures camera, microphone, and canvas layers simultaneously.
- **Web Speech API**: Optional voice guidance and synchronization.
- **Device Hardware**: Direct access to camera/mic for zero-latency performance.

### Genuinely Useful
- **For Creators**: Make TikTok/Reels ready covers without editing software.
- **For Learners**: Practice songs with auto-scrolling translated lyrics.
- **For Musicians**: Visualize chords in real-time even if you don't know theory.

---

## Quick Start

### Run Locally
```bash
npm install
npm run dev

Open the localhost URL (usually http://localhost:5173) in Google Chrome or Edge. Allow camera and microphone permissions when prompted.

How to Create Your First Cover

Input Lyrics: Paste original lyrics in Box 1 and translations in Box 2.
Sync Timing: Hit "Start Tap Sync" and tap the spacebar as each line begins during rehearsal.
Configure: Set your Capo position and select video filter (Clean or VHS).
Record: Enable camera, hit Record, and perform! The lyrics scroll automatically based on your timing.
Download: Get your .webm video file ready to share.

Design System Specifications

Strumthing ships with a custom design system built for the Replit template gallery:
Feature
Specification
Primary Color
Dark Burgundy (#1a0508, #2D0A10)
Accent Color
Pure White (#FFFFFF) with 90% opacity overlays
Typography
-apple-system, BlinkMacSystemFont, Inter, Departure Mono
Radius
Large organic curves (24px - 32px)
Effects
Backdrop blur (blur(12px)), Soft diffused shadows
Motion
Ease-out cubic-bezier transitions (150ms - 300ms)

Customization Guide
Make Strumthing your own in seconds:
Change App Name: Edit <title> in index.html and the header in src/App.tsx.
Adjust Colors: Modify CSS variables in src/index.css under :root.
Video Filename: Search for cyber-campfire-song-cover.webm in src/App.tsx to change the default download name.
Fonts: The app uses local system fonts by default for performance. To add custom fonts, import them in index.css.

Tech Stack
Frontend: React 18, TypeScript, Vite
Styling: Pure CSS with Modern Variables (No heavy frameworks)
Audio/Video: Native Web Audio API, MediaRecorder API, Canvas API
Deployment: Ready for Netlify, Vercel, or Replit Hosting


License & Credits
Code: MIT License
Font: Departure Mono designed by Helena Zhang (SIL Open Font License)
Created for: The Replit Buildathon 2026
