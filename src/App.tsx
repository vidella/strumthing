import { useEffect, useRef, useState } from "react";

const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const DEMO_LYRICS = `Almost heaven, West Virginia
Blue Ridge Mountains, Shenandoah River
Life is old there, older than the trees
Younger than the mountains, growing like a breeze`;

type Pitch = { note: string; octave: number; frequency: number; midi: number };
type NoteDot = { id: number; label: string; lane: number; born: number };
type SpeechResult = {
  isFinal: boolean;
  [index: number]: { transcript: string };
};
type SpeechEvent = {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
};
type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  abort: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function normalizeWords(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}' ]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function detectFrequency(buffer: Float32Array, sampleRate: number) {
  let rms = 0;
  for (const value of buffer) rms += value * value;
  if (Math.sqrt(rms / buffer.length) < 0.016) return -1;
  const minLag = Math.floor(sampleRate / 900);
  const maxLag = Math.min(Math.floor(sampleRate / 72), buffer.length / 2);
  let bestLag = -1;
  let bestScore = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let score = 0;
    for (let i = 0; i < buffer.length - lag; i++) score += buffer[i] * buffer[i + lag];
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }
  return bestLag < 0 ? -1 : sampleRate / bestLag;
}

function toPitch(frequency: number): Pitch {
  const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
  return {
    note: NOTES[((midi % 12) + 12) % 12],
    octave: Math.floor(midi / 12) - 1,
    frequency,
    midi,
  };
}

function detectChord(spectrum: Uint8Array, sampleRate: number, fftSize: number) {
  const chroma = new Array(12).fill(0);
  for (let bin = 2; bin < spectrum.length; bin++) {
    const frequency = (bin * sampleRate) / fftSize;
    if (frequency < 75 || frequency > 1400) continue;
    const value = spectrum[bin] / 255;
    if (value < 0.16) continue;
    const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
    chroma[((midi % 12) + 12) % 12] += value * value;
  }
  let best = { label: "—", score: 0 };
  for (let root = 0; root < 12; root++) {
    for (const quality of ["", "m"]) {
      const third = quality === "m" ? 3 : 4;
      const chordTones = [root, (root + third) % 12, (root + 7) % 12];
      const inside = chordTones.reduce((sum, note) => sum + chroma[note], 0);
      const total = chroma.reduce((sum, value) => sum + value, 0) || 1;
      const score = inside / total;
      if (score > best.score) best = { label: `${NOTES[root]}${quality}`, score };
    }
  }
  return best.score > 0.46 ? best.label : "—";
}

function chordNotes(chord: string) {
  if (chord === "—") return "—";
  const minor = chord.endsWith("m");
  const root = minor ? chord.slice(0, -1) : chord;
  const index = NOTES.indexOf(root);
  if (index < 0) return "—";
  return [index, index + (minor ? 3 : 4), index + 7]
    .map((note) => NOTES[note % 12])
    .join(" · ");
}

export default function Home() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const notesRef = useRef<NoteDot[]>([]);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const recordingRef = useRef(false);
  const facingRef = useRef<"user" | "environment">("user");
  const pitchRef = useRef<Pitch | null>(null);
  const chordRef = useRef("—");
  const lyricsRef = useRef(DEMO_LYRICS);
  const capoRef = useRef(0);
  const speedRef = useRef(24);
  const retroRef = useRef(true);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechShouldRunRef = useRef(false);
  const lyricLineRef = useRef(0);
  const lastSpeechMatchAtRef = useRef(0);
  const lastMidiRef = useRef<number | null>(null);
  const lastNoteAtRef = useRef(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [recording, setRecording] = useState(false);
  const [pitch, setPitch] = useState<Pitch | null>(null);
  const [chord, setChord] = useState("—");
  const [capo, setCapo] = useState(0);
  const [lyrics, setLyrics] = useState(DEMO_LYRICS);
  const [scrollSpeed, setScrollSpeed] = useState(24);
  const [retro, setRetro] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [error, setError] = useState("");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  useEffect(() => {
    rafRef.current = requestAnimationFrame(drawScene);
    return () => shutdown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawScene(now: number) {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (video.videoWidth) {
      const videoRatio = video.videoWidth / video.videoHeight;
      const canvasRatio = canvas.width / canvas.height;
      let sx = 0, sy = 0, sw = video.videoWidth, sh = video.videoHeight;
      if (videoRatio > canvasRatio) {
        sw = video.videoHeight * canvasRatio;
        sx = (video.videoWidth - sw) / 2;
      } else {
        sh = video.videoWidth / canvasRatio;
        sy = (video.videoHeight - sh) / 2;
      }
      ctx.save();
      if (facingRef.current === "user") {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.filter = retroRef.current
        ? "contrast(1.08) saturate(1.22) brightness(.98)"
        : "none";
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      if (retroRef.current) {
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = .12;
        ctx.filter = "contrast(1.12) saturate(1.45) hue-rotate(165deg)";
        ctx.drawImage(video, sx, sy, sw, sh, -3, 0, canvas.width, canvas.height);
        ctx.globalAlpha = .08;
        ctx.filter = "contrast(1.08) saturate(1.35) hue-rotate(300deg)";
        ctx.drawImage(video, sx, sy, sw, sh, 3, 0, canvas.width, canvas.height);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.filter = "none";
      ctx.restore();
    } else {
      ctx.fillStyle = "#2D0A10";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (retroRef.current) drawRetroTexture(ctx, canvas, now);
    drawLyrics(ctx, canvas, now);

    const panelX = 24;
    const panelWidth = canvas.width * .38;
    const top = canvas.height * 0.76;
    const laneHeight = 19;
    ctx.fillStyle = "rgba(45, 10, 16, 0.85)";
    ctx.beginPath();
    ctx.roundRect(panelX, top - 62, panelWidth, 152, 4);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();
    for (let index = 0; index < 5; index++) {
      const y = top + index * laneHeight;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(panelX + 12, y);
      ctx.lineTo(panelX + panelWidth - 12, y);
      ctx.stroke();
    }
    const playX = panelX + 82;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(playX, top - 22);
    ctx.lineTo(playX, top + laneHeight * 4 + 22);
    ctx.stroke();
    const sounding = chordRef.current;
    const notes = chordNotes(sounding);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "12px 'Departure Mono', monospace";
    ctx.fillText("NOW", playX - 14, top - 12);
    ctx.font = "15px 'Departure Mono', monospace";
    ctx.fillText(`DETECTED CHORD  ${sounding}`, panelX + 18, top - 39);
    ctx.font = "12px 'Departure Mono', monospace";
    ctx.fillText(`NOTES  ${notes}`, panelX + 18, top - 20);

    notesRef.current = notesRef.current.filter((dot) => now - dot.born < 5000);
    for (const dot of notesRef.current) {
      const progress = (now - dot.born) / 5000;
      const x = panelX + panelWidth * (1.06 - progress * .9);
      const y = top + dot.lane * laneHeight;
      ctx.shadowColor = "#FFFFFF";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "rgba(70, 13, 22, 0.95)";
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "15px 'Departure Mono', monospace";
      ctx.fillText(dot.label, x, y + 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }

    if (recordingRef.current) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(canvas.width - 118, 45, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#CCCCCC";
      ctx.font = "13px 'Departure Mono', monospace";
      ctx.fillText(`REC ${formatTime((now - startedAtRef.current) / 1000)}`, canvas.width - 98, 50);
      setElapsed((now - startedAtRef.current) / 1000);
    }
    rafRef.current = requestAnimationFrame(drawScene);
  }

  function drawLyrics(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, now: number) {
    const lines = lyricsRef.current.split("\n").filter(Boolean);
    if (!lines.length) return;
    const seconds = recordingRef.current ? (now - startedAtRef.current) / 1000 : 0;
    const timedIndex = Math.min(lines.length - 1, Math.floor(seconds / (72 / speedRef.current)));
    const speechMatchIsFresh = now - lastSpeechMatchAtRef.current < 8000;
    if (recordingRef.current && !speechMatchIsFresh) {
      lyricLineRef.current = Math.max(lyricLineRef.current, timedIndex);
    }
    const lineIndex = recordingRef.current ? lyricLineRef.current : 0;
    const previous = lines[lineIndex - 1];
    const current = lines[lineIndex];
    const next = lines[lineIndex + 1];
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,.9)";
    ctx.shadowBlur = 5;

    if (previous) {
      ctx.font = "19px 'Departure Mono', monospace";
      ctx.fillStyle = "rgba(255, 255, 255, .35)";
      ctx.fillText(previous.toLowerCase(), canvas.width / 2, canvas.height * .065);
    }

    ctx.font = "27px 'Departure Mono', monospace";
    ctx.fillStyle = "rgba(255, 255, 255, .95)";
    ctx.shadowBlur = 8;
    ctx.fillText(current.toLowerCase(), canvas.width / 2, canvas.height * .11);

    if (next) {
      ctx.font = "19px 'Departure Mono', monospace";
      ctx.fillStyle = "rgba(255, 255, 255, .5)";
      ctx.shadowBlur = 5;
      ctx.fillText(next.toLowerCase(), canvas.width / 2, canvas.height * .16);
    }

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, .4)";
    ctx.fillRect(canvas.width * .34, canvas.height * .125, canvas.width * .32, 2);
    ctx.textAlign = "left";
  }

  async function startCamera(nextFacing = facingMode) {
    setError("");
    try {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;
      facingRef.current = nextFacing;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
      startAudioAnalysis(stream);
    } catch {
      setError("Allow camera and microphone access, then try again.");
    }
  }

  function startAudioAnalysis(stream: MediaStream) {
    audioRef.current?.close();
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = .75;
    context.createMediaStreamSource(stream).connect(analyser);
    const wave = new Float32Array(analyser.fftSize);
    const spectrum = new Uint8Array(analyser.frequencyBinCount);
    audioRef.current = context;
    let tick = 0;
    const listen = () => {
      if (!streamRef.current) return;
      analyser.getFloatTimeDomainData(wave);
      analyser.getByteFrequencyData(spectrum);
      const frequency = detectFrequency(wave, context.sampleRate);
      if (frequency > 0) {
        const next = toPitch(frequency);
        setPitch(next);
        pitchRef.current = next;
        const now = performance.now();
        if (next.midi !== lastMidiRef.current || now - lastNoteAtRef.current > 700) {
          notesRef.current.push({ id: now, label: next.note, lane: Math.abs(next.midi) % 5, born: now });
          lastMidiRef.current = next.midi;
          lastNoteAtRef.current = now;
        }
      }
      if (++tick % 5 === 0) {
        const nextChord = detectChord(spectrum, context.sampleRate, analyser.fftSize);
        if (nextChord !== "—") {
          chordRef.current = nextChord;
          setChord(nextChord);
        }
      }
      window.setTimeout(listen, 80);
    };
    listen();
  }

  function startRecording() {
    const canvas = canvasRef.current;
    const original = streamRef.current;
    if (!canvas || !original) return;
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setDownloadUrl("");
    chunksRef.current = [];
    const combined = new MediaStream([
      ...canvas.captureStream(30).getVideoTracks(),
      ...original.getAudioTracks(),
    ]);
    const candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
    try {
      const recorder = mimeType ? new MediaRecorder(combined, { mimeType }) : new MediaRecorder(combined);
      recorder.ondataavailable = (event) => event.data.size && chunksRef.current.push(event.data);
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        setDownloadUrl(URL.createObjectURL(blob));
      };
      recorderRef.current = recorder;
      startedAtRef.current = performance.now();
      recordingRef.current = true;
      lyricLineRef.current = 0;
      lastSpeechMatchAtRef.current = 0;
      setElapsed(0);
      setRecording(true);
      recorder.start(500);
      startSpeechRecognition();
    } catch {
      setError("This browser cannot create the combined video. Try the latest Chrome.");
    }
  }

  function stopRecording() {
    stopSpeechRecognition();
    recorderRef.current?.stop();
    recorderRef.current = null;
    recordingRef.current = false;
    setRecording(false);
  }

  async function flipCamera() {
    if (recording) return;
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    facingRef.current = next;
    if (cameraOn) await startCamera(next);
  }

  function updateCapo(value: number) {
    capoRef.current = value;
    setCapo(value);
  }

  function updateLyrics(value: string) {
    lyricsRef.current = value;
    lyricLineRef.current = 0;
    lastSpeechMatchAtRef.current = 0;
    setLyrics(value);
  }

  function matchLyricsToSpeech(transcript: string) {
    const lines = lyricsRef.current.split("\n").filter(Boolean);
    const heardWords = normalizeWords(transcript).slice(-14);
    if (!lines.length || !heardWords.length) return;

    const currentIndex = Math.min(lyricLineRef.current, lines.length - 1);
    const currentWords = normalizeWords(lines[currentIndex]);
    const currentEnding = currentWords.slice(-2).join(" ");
    const heardText = heardWords.join(" ");

    // Once Chrome hears the final phrase of the current line, reveal the next
    // line immediately. The completed line remains visible above in a dimmer
    // colour, so performers do not lose their place.
    if (
      currentEnding &&
      currentWords.length >= 2 &&
      heardText.includes(currentEnding) &&
      currentIndex < lines.length - 1
    ) {
      lyricLineRef.current = currentIndex + 1;
      lastSpeechMatchAtRef.current = performance.now();
      return;
    }

    let bestIndex = currentIndex;
    let bestScore = 0;

    for (let index = currentIndex; index <= Math.min(lines.length - 1, currentIndex + 5); index++) {
      const lineWords = normalizeWords(lines[index]);
      const lineSet = new Set(lineWords);
      const overlappingWords = heardWords.filter((word) => lineSet.has(word));
      const uniqueOverlap = new Set(overlappingWords).size;
      const lastTwoWords = heardWords.slice(-2).join(" ");
      const lineText = lineWords.join(" ");
      const phraseBonus = lastTwoWords && lineText.includes(lastTwoWords) ? 3 : 0;
      const longWordBonus = heardWords.some((word) => word.length >= 6 && lineSet.has(word)) ? 1 : 0;
      const score = uniqueOverlap + phraseBonus + longWordBonus;

      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }

    if (bestScore >= 2 && bestIndex >= currentIndex) {
      lyricLineRef.current = bestIndex;
      lastSpeechMatchAtRef.current = performance.now();
    }
  }

  function startSpeechRecognition() {
    const speechWindow = window as typeof window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    stopSpeechRecognition();
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || "en-US";
    recognition.onresult = (event) => {
      let transcript = "";
      for (let index = Math.max(0, event.resultIndex - 3); index < event.results.length; index++) {
        transcript += ` ${event.results[index][0].transcript}`;
      }
      matchLyricsToSpeech(transcript);
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        speechShouldRunRef.current = false;
      }
    };
    recognition.onend = () => {
      if (speechShouldRunRef.current && recordingRef.current) {
        window.setTimeout(() => {
          try {
            recognition.start();
          } catch {
            // Chrome may still be closing the previous speech session.
          }
        }, 250);
      }
    };

    speechRecognitionRef.current = recognition;
    speechShouldRunRef.current = true;
    try {
      recognition.start();
    } catch {
      speechShouldRunRef.current = false;
    }
  }

  function stopSpeechRecognition() {
    speechShouldRunRef.current = false;
    speechRecognitionRef.current?.abort();
    speechRecognitionRef.current = null;
  }

  function updateSpeed(value: number) {
    speedRef.current = value;
    setScrollSpeed(value);
  }

  function updateRetro(value: boolean) {
    retroRef.current = value;
    setRetro(value);
  }

  function demoChords() {
    chordRef.current = "G";
    setChord("G");
    const now = performance.now();
    ["G", "B", "D", "G"].forEach((label, index) =>
      notesRef.current.push({ id: now + index, label, lane: index + 1, born: now - index * 570 }),
    );
  }

  function shutdown() {
    stopSpeechRecognition();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioRef.current?.close();
  }

  return (
    <main>
      <header>
        <a className="brand" href="#studio"><span>✦</span>STRUMTHING</a>
        <span className="mode">COVER STUDIO 02</span>
      </header>

      <section className="hero-title">
        <p className="eyebrow">✦ music cover studio ✦</p>
        <em>sing and we’ll catch the chords!</em>
        <p>record your cover while the system identifies the chord and its notes.</p>
      </section>

      <section className="studio" id="studio">
        <aside className="setup">
          <p className="setup-title">SET UP YOUR SONG COVER</p>

          <label className="field">
            <span>LYRICS / TELEPROMPTER</span>
            <textarea value={lyrics} onChange={(event) => updateLyrics(event.target.value)} rows={7} placeholder="Paste your lyrics here…" />
          </label>

          <div className="field-grid">
            <label className="field">
              <span>CAPO POSITION</span>
              <select value={capo} onChange={(event) => updateCapo(Number(event.target.value))}>
                {Array.from({ length: 13 }, (_, index) => <option value={index} key={index}>{index === 0 ? "no capo" : `fret ${index}`}</option>)}
              </select>
            </label>
            <label className="field">
              <span>LYRIC SPEED</span>
              <select value={scrollSpeed} onChange={(event) => updateSpeed(Number(event.target.value))}>
                <option value="16">slow</option>
                <option value="24">medium</option>
                <option value="34">fast</option>
              </select>
            </label>
            <label className="field">
              <span>VIDEO LOOK</span>
              <select value={retro ? "retro" : "clean"} onChange={(event) => updateRetro(event.target.value === "retro")}>
                <option value="retro">retro grain</option>
                <option value="clean">clean</option>
              </select>
            </label>
          </div>

          <p className="capo-help">
            <strong>capo is optional.</strong> the main result is always the chord
            the microphone hears. capo information is only an extra reference.
            lyrics follow the latest words Chrome recognizes, with timed scrolling
            as a fallback.
          </p>
        </aside>

        <div className="recorder-shell">
          <div className="recorder-bar">
            <span>{recording ? `● RECORDING ${formatTime(elapsed)}` : cameraOn ? "● CAMERA READY" : "○ READY TO SET UP"}</span>
            <button onClick={flipCamera} disabled={recording}>FLIP CAMERA ↻</button>
          </div>

          <div className="stage">
            <video ref={videoRef} muted playsInline aria-hidden="true" />
            <canvas ref={canvasRef} width={1280} height={720} aria-label="Song-cover camera with lyrics and detected guitar chords" />
            {!cameraOn && (
              <div className="empty-state">
                <span>♪</span>
                <h2>your cover appears here</h2>
              </div>
            )}
          </div>

          <div className="status-row">
            <span>DETECTED CHORD <b>{chord}</b></span>
            <span>CHORD NOTES <b>{chordNotes(chord)}</b></span>
            <span>CURRENT NOTE <b>{pitch ? `${pitch.note}${pitch.octave}` : "—"}</b></span>
          </div>
          {error && <p className="error">{error}</p>}

          <div className="controls">
            {!cameraOn ? (
              <button className="primary" onClick={() => startCamera()}><span>◉</span> ENABLE CAMERA + MIC</button>
            ) : (
              <button className={recording ? "primary stop" : "primary"} onClick={recording ? stopRecording : startRecording}>
                <span>{recording ? "■" : "●"}</span> {recording ? "STOP & CREATE VIDEO" : "START SONG COVER"}
              </button>
            )}
            <button className="secondary" onClick={demoChords}>PREVIEW CHORD EFFECT</button>
          </div>

          {downloadUrl && (
            <div className="result">
              <div><strong>your cover is ready ✦</strong></div>
              <a href={downloadUrl} download="strumthing.webm">DOWNLOAD COVER ↓</a>
            </div>
          )}
        </div>
      </section>

      <section className="explain">
        <div><strong>WHAT VIEWERS LEARN</strong><span>the chord you played and the individual notes that build that chord.</span></div>
        <div><strong>WHAT THE APP SAVES</strong><span>a ready-to-post cover with lyrics and detected chords already on screen.</span></div>
        <div><strong>HONEST LIMIT</strong><span>vocals and guitar overlap, so chord detection is an estimate. clear strums between lyric phrases work best.</span></div>
      </section>

      <footer>
        <span>LIVE CHORD ESTIMATION · CAPO TRANSPOSITION · LYRIC PROMPTER</span>
        <span>SPEECH RECOGNITION DEPENDS ON YOUR BROWSER</span>
      </footer>
    </main>
  );
}

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function drawRetroTexture(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, now: number) {
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, .04)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 1; y < canvas.height; y += 4) {
    ctx.fillStyle = "rgba(0, 0, 0, .05)";
    ctx.fillRect(0, y, canvas.width, 1.4);
  }

  const shimmerY = (Math.sin(now / 780) * .5 + .5) * canvas.height;
  ctx.fillStyle = "rgba(255, 255, 255, .06)";
  ctx.fillRect(0, shimmerY, canvas.width, 4);
  ctx.fillStyle = "rgba(30, 10, 10, .08)";
  ctx.fillRect(0, shimmerY + 7, canvas.width, 9);

  const trackingY = (now * .17) % canvas.height;
  ctx.fillStyle = "rgba(255, 255, 255, .04)";
  ctx.fillRect(0, trackingY, canvas.width, 16);

  for (let index = 0; index < 520; index++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const light = Math.random() > .5;
    ctx.fillStyle = light ? "rgba(255, 255, 255, .05)" : "rgba(0, 0, 0, .05)";
    ctx.fillRect(x, y, Math.random() * 2.2 + .6, Math.random() * 2.2 + .6);
  }
  ctx.restore();
}