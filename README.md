# Strumthing · The Multilingual Cover Studio

> **Replit Buildathon 2026** · Creator Tools / Design Systems

Strumthing turns your browser into a lightweight music cover studio.

Record yourself performing while following synchronized original and translated lyrics, see live chord/note feedback, apply visual effects, and export your finished cover — all without opening a separate video editor.

Built for musicians, creators, language learners, and anyone who wants a faster way to rehearse and create shareable cover videos.

---

## Why Strumthing?

Strumthing combines the complete cover-creation workflow into one browser experience:

**Setup → Rehearse → Synchronize → Perform → Record → Export**

Instead of switching between a lyrics app, recording software, teleprompter, and video editor, everything happens in one workspace.

### Real-Time Musical Feedback

Strumthing analyzes microphone input in real time to estimate musical pitch and provide live chord/note feedback while performing.

### Multilingual Lyrics

Display original lyrics alongside translations while performing.

The synchronized teleprompter keeps both languages visible throughout the recording.

### Browser-Based Recording

Record camera and microphone input directly in the browser while compositing lyrics, musical feedback, and visual overlays.

### Built-In Visual Effects

Choose between a clean recording style and a retro VHS-inspired visual treatment.

### No Editing Software Required

Finish with a downloadable WebM recording directly from the browser.

---

# How It Works

### 01 · Setup Studio

Prepare your cover before performing.

- Song title
- Artist
- Original lyrics
- Translated lyrics
- Capo position
- Language selection
- Visual style

### 02 · Rehearsal Mode

Synchronize your lyrics to the song.

Press **Start Tap Sync** and tap the spacebar as each lyric line begins.

Strumthing records the timing so the teleprompter can follow the performance.

### 03 · Recording Studio

Perform with everything visible in one workspace.

- Live camera preview
- Microphone input
- Synchronized lyrics
- Translation
- Chord/note visualization
- Recording timer
- Visual effects

### 04 · Export

Finish the performance and download the generated WebM recording.

No timeline editor required.

---

# Why It Works as a Replit Template

Strumthing is designed to be **remixed**, not just demonstrated.

The same foundation can be adapted into:

| Remix | Possible Direction |
|---|---|
|  Karaoke Studio | Vocal practice and scoring |
|  Guitar Practice | Chord progression tracking |
|  Language Practice | Synchronized language exercises |
|  Podcast Studio | Scrolling recording scripts |
|  Presentation Recorder | Presentation teleprompter |
|  Creator Studio | Captions, overlays, social exports |
|  Songwriting Tool | Chords + lyrics workspace |

The recording, synchronization, visual, and UI systems are designed to be reusable for other browser-based creative applications.

---

#  Features

### Recording

- Camera capture
- Microphone capture
- Canvas compositing
- MediaRecorder recording
- WebM export
- Recording timer
- Browser permission handling

### Music

- Real-time audio analysis
- Pitch detection
- Estimated chord/note visualization
- Capo reference

### Lyrics

- Original + translated lyrics
- Tap-based synchronization
- Automatic scrolling
- Rehearsal mode
- Recording teleprompter

### Visuals

- Dark Burgundy design system
- Clean recording mode
- VHS visual treatment
- Frosted-glass interface
- Responsive layout
- Smooth micro-interactions

---

#  Browser Technologies

Strumthing is built using real browser capabilities rather than mocked functionality.

### Web Audio API

Analyzes microphone input in real time to estimate musical pitch and provide live musical feedback.

### MediaDevices API

Accesses the user's camera and microphone directly from the browser.

### MediaRecorder API

Records the generated media stream into a downloadable WebM file.

### Canvas API

Composites video, lyrics, overlays, and visual treatments into the final recording.

### Web Speech API

Provides optional browser-native speech functionality where supported.

> Browser support for camera, microphone, speech, and audio-analysis features varies by browser and device. Chrome and Edge provide the most consistent experience.

---

#  Design System

Strumthing ships with a reusable **Dark Burgundy design system**.

| Token | Value |
|---|---|
| Background | `#1A0508` |
| Secondary Burgundy | `#2D0A10` |
| Primary Text | `#FFFFFF` |
| Secondary Text | White with reduced opacity |
| Border | White with low opacity |
| Radius | `24px – 32px` |
| Backdrop Blur | `12px` |
| Motion | `150ms – 300ms ease-out` |

### Design Principles

**Dark First**  
Designed for recording environments and low-light use.

**Large Surfaces**  
Controls are spacious and touch-friendly.

**Glass Hierarchy**  
Blurred surfaces separate controls from the recording canvas without competing with the performance.

**Minimal Color Palette**  
Burgundy and white keep the interface focused on the performer and lyrics.

---

#  Tech Stack

- React 18
- TypeScript
- Vite
- Modern CSS
- Web Audio API
- MediaDevices API
- MediaRecorder API
- Canvas API
- Web Speech API

No backend is required for the core recording experience.

This makes the project lightweight and easy to remix or deploy.

---

#  Quick Start

## Requirements

- Node.js 18+
- Chrome or Edge recommended
- Camera and microphone

## Install

```bash
npm install
```

## Start Development Server

```bash
npm run dev
```

Open the local URL shown by Vite, usually:

```text
http://localhost:5173
```

Allow camera and microphone permissions when prompted.

## Production Build

```bash
npm run build
```

---

#  Customize the Template

Strumthing is designed so the core branding can be changed quickly.

### Change the Application Name

Update the title in:

```text
index.html
```

and the application header in:

```text
src/App.tsx
```

### Change Colors

Modify the CSS variables in:

```text
src/index.css
```

### Change the Export Filename

Search for the default recording filename in:

```text
src/App.tsx
```

and replace it with your preferred filename.

### Change Typography

The interface uses system fonts by default for performance.

Custom fonts can be added through:

```text
src/index.css
```

---

#  Project Structure

```text
strumthing/
├── public/
├── src/
│   ├── App.tsx
│   ├── ...
│   └── index.css
├── index.html
├── package.json
├── package-lock.json
├── vite.config.ts
└── README.md
```

The project intentionally keeps the frontend lightweight so it can be understood and remixed easily.

---

#  Replit Buildathon 2026

**Category:** Creator Tools / Design Systems

Strumthing was created as a reusable template demonstrating how modern browser APIs and a polished design system can be combined into a complete interactive creative workflow.

The goal is to take a user through:

**Idea → Rehearsal → Performance → Recording → Finished Media**

in one browser-based experience.

---

#  License

MIT License.

### Font

Departure Mono by Helena Zhang, licensed under the SIL Open Font License.

---

#  Built for Remixing

Strumthing started as a music cover studio, but the underlying workflow is intentionally broader:

**Synchronize → Guide → Record → Compose → Export**

Take the template and turn it into your own creator tool.
