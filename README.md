# ✦ STRUMTHING - Music Cover Studio

**A professional song cover recording studio in your browser** - Record stunning video covers with live chord detection, floating lyrics teleprompter, and real-time pitch tracking. Perfect for musicians, content creators, and music educators.

## 🎸 Features

### Core Functionality
- **Live Chord Detection** - Real-time guitar chord estimation using audio analysis
- **Note Visualization** - See individual notes that make up each detected chord
- **Teleprompter Lyrics** - Scrollable lyrics with speech recognition auto-advance
- **Video Recording** - Record HD video with overlays baked in (WebM format)
- **Camera Controls** - Front/back camera switching, retro filter effects

### Smart Features
- **Capo Transposition** - Optional capo reference for guitarists
- **Speech Recognition** - Auto-scrolls lyrics as you sing (Chrome only)
- **Timed Fallback** - Automatic lyric timing if speech isn't detected
- **Retro/Clean Modes** - VHS-style grain effect or clean video output

## 🚀 Quick Start

```bash
npm install
npm run dev
```

Open the localhost URL shown in terminal. Use latest Chrome for full features.

## 🏆 Competition Ready

This template is built for the **Replit Buildathon** with:

✅ **Rich & Interactive** - Multi-screen experience with setup panel, recording studio, and results  
✅ **Connected** - Uses Web Audio API, MediaRecorder, Speech Recognition APIs  
✅ **Well-Designed** - Polished dark red theme, custom design system, sample data included  
✅ **Genuinely Useful** - Create shareable music covers ready for social media  

## 🎨 Design System

The app features a cohesive **dark red theme** with:
- Crimson (`#8b0000`), Ruby (`#b30000`), Ember (`#ff4444`) accents
- Smooth gradients and glass-morphism effects
- Glowing text shadows and button hover states
- Custom canvas overlay colors matching the UI

## 📱 Browser Support

- **Best Experience**: Chrome/Edge (full speech recognition + recording)
- **Limited**: Firefox/Safari (speech recognition unavailable)
- Requires camera and microphone permissions

## 🛠 Tech Stack

- React 19 + TypeScript
- Vite (build tool)
- Web Audio API (pitch/chord detection)
- MediaRecorder API (video capture)
- Web Speech API (lyric synchronization)
- Canvas API (real-time rendering)

## 📝 Customization

Change branding by editing:
- `index.html` - Tab title, meta description
- `src/App.tsx` - App name, headings, download filename
- `src/index.css` - Color variables, design tokens
- `package.json` - Project name

## 📄 License

Departure Mono font by Helena Zhang (SIL Open Font License)
Template created for Replit Buildathon 2024
