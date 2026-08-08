import { useEffect, useRef, useState } from "react";

const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const DEMO_LYRICS = `Almost heaven, West Virginia
Blue Ridge Mountains, Shenandoah River
Life is old there, older than the trees
Younger than the mountains, growing like a breeze`;
const DEMO_TRANSLATIONS = `Almost heaven, West Virginia
The Blue Ridge Mountains and Shenandoah River
Life there is older than the trees
Young as the mountains, free as the breeze`;

type Pitch = { note: string; octave: number; frequency: number; midi: number };
type NoteDot = { id: number; label: string; lane: number; born: number };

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
  const translationsRef = useRef(DEMO_TRANSLATIONS);
  const lyricTimingsRef = useRef<number[]>([]);
  const syncStartedAtRef = useRef(0);
  const syncingRef = useRef(false);
  const capoRef = useRef(0);
  const speedRef = useRef(24);
  const retroRef = useRef(true);
  const lyricLineRef = useRef(0);
  const lastMidiRef = useRef<number | null>(null);
  const lastNoteAtRef = useRef(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [recording, setRecording] = useState(false);
  const [pitch, setPitch] = useState<Pitch | null>(null);
  const [chord, setChord] = useState("—");
  const [capo, setCapo] = useState(0);
  const [lyrics, setLyrics] = useState(DEMO_LYRICS);
  const [translations, setTranslations] = useState(DEMO_TRANSLATIONS);
  const [lyricTimings, setLyricTimings] = useState<number[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncLine, setSyncLine] = useState(0);
  const [scrollSpeed, setScrollSpeed] = useState(24);
  const [retro, setRetro] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadFilename, setDownloadFilename] = useState("strumthing-cover.webm");
  const [error, setError] = useState("");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  useEffect(() => {
    rafRef.current = requestAnimationFrame(drawScene);
    return () => shutdown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" && syncingRef.current) {
        event.preventDefault();
        tapNextLyric();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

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
      ctx.fillStyle = "#f5efe9";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (retroRef.current) drawRetroTexture(ctx, canvas, now);
    drawLyrics(ctx, canvas, now);

    const panelX = 24;
    const panelWidth = canvas.width * .38;
    const top = canvas.height * 0.76;
    const laneHeight = 19;
    ctx.fillStyle = "rgba(95, 24, 45, 0.83)";
    ctx.beginPath();
    ctx.roundRect(panelX, top - 62, panelWidth, 152, 20);
    ctx.fill();
    ctx.strokeStyle = "rgba(169, 34, 65, 0.82)";
    ctx.lineWidth = 1;
    ctx.stroke();
    for (let index = 0; index < 5; index++) {
      const y = top + index * laneHeight;
      ctx.strokeStyle = "rgba(255, 236, 239, 0.72)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(panelX + 12, y);
      ctx.lineTo(panelX + panelWidth - 12, y);
      ctx.stroke();
    }
    const playX = panelX + 82;
    ctx.strokeStyle = "#b85563";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(playX, top - 22);
    ctx.lineTo(playX, top + laneHeight * 4 + 22);
    ctx.stroke();
    const sounding = chordRef.current;
    const notes = chordNotes(sounding);
    ctx.fillStyle = "#fff2f2";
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
      ctx.shadowColor = "#7f172e";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "rgba(59, 9, 25, .94)";
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#b85563";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#fffaf7";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "15px 'Departure Mono', monospace";
      ctx.fillText(dot.label, x, y + 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }

    if (recordingRef.current) {
      ctx.fillStyle = "#7f172e";
      ctx.beginPath();
      ctx.arc(canvas.width - 118, 45, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "13px 'Departure Mono', monospace";
      ctx.fillText(`REC ${formatTime((now - startedAtRef.current) / 1000)}`, canvas.width - 98, 50);
      setElapsed((now - startedAtRef.current) / 1000);
    }
    rafRef.current = requestAnimationFrame(drawScene);
  }

  function drawLyrics(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, now: number) {
    const lines = lyricsRef.current.split("\n").map((line) => line.trim()).filter(Boolean);
    const translations = translationsRef.current
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const seconds = recordingRef.current ? (now - startedAtRef.current) / 1000 : 0;
    if (recordingRef.current) {
      if (lyricTimingsRef.current.length > 1) {
        let syncedIndex = 0;
        lyricTimingsRef.current.forEach((time, index) => {
          if (seconds >= time) syncedIndex = index;
        });
        lyricLineRef.current = Math.min(lines.length - 1, syncedIndex);
      } else {
        lyricLineRef.current = Math.min(
          lines.length - 1,
          Math.floor(seconds / (72 / speedRef.current)),
        );
      }
    }
    const lineIndex = Math.min(lines.length - 1, lyricLineRef.current);
    const previous = lines[lineIndex - 1];
    const current = lines[lineIndex];
    const translation = translations[lineIndex];
    const next = lines[lineIndex + 1];
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(92, 20, 35, .74)";
    ctx.shadowBlur = 5;

    if (previous) {
      ctx.font = "19px 'Departure Mono', monospace";
      ctx.fillStyle = "rgba(138, 29, 51, .42)";
      ctx.fillText(previous, canvas.width / 2, canvas.height * .05, canvas.width * .88);
    }

    ctx.font = "27px 'Departure Mono', 'Noto Sans Mono', sans-serif";
    ctx.fillStyle = "rgba(126, 28, 43, .96)";
    ctx.shadowBlur = 7;
    ctx.fillText(current, canvas.width / 2, canvas.height * .10, canvas.width * .88);

    if (translation) {
      ctx.font = "17px 'Departure Mono', 'Noto Sans Mono', sans-serif";
      ctx.fillStyle = "rgba(116, 31, 45, .86)";
      ctx.shadowBlur = 5;
      ctx.fillText(translation, canvas.width / 2, canvas.height * .14, canvas.width * .84);
    }

    if (next) {
      ctx.font = "19px 'Departure Mono', monospace";
      ctx.fillStyle = "rgba(116, 42, 59, .58)";
      ctx.shadowBlur = 5;
      ctx.fillText(next, canvas.width / 2, canvas.height * .19, canvas.width * .88);
    }

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(105, 21, 42, .34)";
    ctx.fillRect(canvas.width * .34, canvas.height * .155, canvas.width * .32, 2);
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
    const captureStream = canvas.captureStream(60);
    const combined = new MediaStream([
      ...captureStream.getVideoTracks(),
      ...original.getAudioTracks(),
    ]);
    const candidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4",
    ];
    const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "video/webm";
    const downloadExtension = mimeType.startsWith("video/mp4") ? "mp4" : "webm";
    const downloadName = `strumthing-cover.${downloadExtension}`;
    try {
      const recorder = mimeType
        ? new MediaRecorder(combined, {
            mimeType,
            videoBitsPerSecond: 24_000_000,
          })
        : new MediaRecorder(combined);
      recorder.ondataavailable = (event) => event.data.size && chunksRef.current.push(event.data);
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType });
        const newUrl = URL.createObjectURL(blob);
        setDownloadUrl(newUrl);
        setDownloadFilename(downloadName);
      };
      recorderRef.current = recorder;
      startedAtRef.current = performance.now();
      recordingRef.current = true;
      lyricLineRef.current = 0;
      setElapsed(0);
      setRecording(true);
      recorder.start(500);
    } catch {
      setError("This browser cannot create the combined video. Try the latest Chrome.");
    }
  }

  function stopRecording() {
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
    setLyrics(value);
    clearLyricSync();
  }

  function updateTranslations(value: string) {
    translationsRef.current = value;
    setTranslations(value);
  }

  function startLyricSync() {
    const lines = lyricsRef.current.split("\n").map((line) => line.trim()).filter(Boolean);
    if (!lines.length || recordingRef.current) return;
    const initialTimings = [0];
    lyricTimingsRef.current = initialTimings;
    syncStartedAtRef.current = performance.now();
    syncingRef.current = true;
    lyricLineRef.current = 0;
    setLyricTimings(initialTimings);
    setSyncLine(0);
    setSyncing(true);
  }

  function tapNextLyric() {
    if (!syncingRef.current) {
      startLyricSync();
      return;
    }
    const lines = lyricsRef.current.split("\n").map((line) => line.trim()).filter(Boolean);
    const nextIndex = lyricTimingsRef.current.length;
    if (nextIndex >= lines.length) return;
    const elapsedSeconds = (performance.now() - syncStartedAtRef.current) / 1000;
    const nextTimings = [...lyricTimingsRef.current, elapsedSeconds];
    lyricTimingsRef.current = nextTimings;
    lyricLineRef.current = nextIndex;
    setLyricTimings(nextTimings);
    setSyncLine(nextIndex);
    if (nextTimings.length === lines.length) {
      syncingRef.current = false;
      setSyncing(false);
    }
  }

  function clearLyricSync() {
    syncingRef.current = false;
    lyricTimingsRef.current = [];
    lyricLineRef.current = 0;
    setSyncing(false);
    setSyncLine(0);
    setLyricTimings([]);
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
    syncingRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioRef.current?.close();
  }

  const lyricLineCount = lyrics.split("\n").map((line) => line.trim()).filter(Boolean).length;
  const translationLineCount = translations
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean).length;
  const syncReady = lyricLineCount > 0 && lyricTimings.length === lyricLineCount;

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
            <span>ORIGINAL LYRICS · ONE LINE AT A TIME</span>
            <textarea value={lyrics} onChange={(event) => updateLyrics(event.target.value)} rows={7} placeholder="Paste your lyrics here…" />
          </label>

          <label className="field">
            <span>TRANSLATION · MATCH THE SAME LINE ORDER</span>
            <textarea
              value={translations}
              onChange={(event) => updateTranslations(event.target.value)}
              rows={7}
              placeholder="Paste one translated line for each original line…"
            />
          </label>

          <div className="controls" style={{ padding: "16px 0 0" }}>
            <button
              type="button"
              className="primary"
              onClick={
                syncReady
                  ? () => {
                      clearLyricSync();
                      startLyricSync();
                    }
                  : syncing
                    ? tapNextLyric
                    : startLyricSync
              }
            >
              {syncReady
                ? "SYNC COMPLETE ✓ · TAP TO REDO"
                : syncing
                  ? `TAP FOR NEXT LINE · ${Math.min(syncLine + 2, lyricLineCount)}/${lyricLineCount}`
                  : "START TAP SYNC"}
            </button>
            <button type="button" className="secondary" onClick={clearLyricSync}>
              RESET
            </button>
          </div>

          <p className="capo-help">
            <strong>{syncReady ? "lyrics synced ✓" : "how to sync the lyrics"}</strong>
            play the song for rehearsal. press start when line one begins, then
            tap the button or spacebar whenever the next lyric line starts.
            {translationLineCount !== lyricLineCount
              ? ` translation has ${translationLineCount} lines; original has ${lyricLineCount}.`
              : " original and translation line counts match."}
          </p>

          <div className="field-grid">
            <label className="field">
              <span>CAPO POSITION</span>
              <select value={capo} onChange={(event) => updateCapo(Number(event.target.value))}>
                {Array.from({ length: 13 }, (_, index) => <option value={index} key={index}>{index === 0 ? "no capo" : `fret ${index}`}</option>)}
              </select>
            </label>
            <label className="field">
              <span>FALLBACK SPEED</span>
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
            synced lyric timings work with any language; fallback speed is used
            only when tap sync has not been completed.
          </p>
        </aside>

        <div className="recorder-shell">
          <div className="recorder-bar">
            <span>{recording ? `● RECORDING ${formatTime(elapsed)}` : cameraOn ? "● CAMERA READY" : "○ READY TO SET UP"}</span>
            <button onClick={flipCamera} disabled={recording}>FLIP CAMERA ↻</button>
          </div>

          <div className="stage">
            <video ref={videoRef} muted playsInline aria-hidden="true" />
            <canvas ref={canvasRef} width={1920} height={1080} aria-label="Song-cover camera with lyrics and detected guitar chords" />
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
              <a href={downloadUrl} download={downloadFilename}>DOWNLOAD COVER ↓</a>
            </div>
          )}
        </div>
      </section>

      <section className="explain">
        <div><strong>WHAT VIEWERS LEARN</strong><span>the chord you played and the individual notes that build that chord.</span></div>
        <div><strong>WHAT THE APP SAVES</strong><span>a ready-to-post cover with original lyrics, translation and detected chords already on screen.</span></div>
        <div><strong>WHY TAP SYNC</strong><span>it follows your song timing reliably in Chinese, French, Russian or any other language.</span></div>
      </section>

      <footer>
        <span>LIVE CHORD ESTIMATION · MULTILINGUAL LYRICS · TRANSLATION</span>
        <span>REHEARSE · SYNC · RECORD · POST</span>
      </footer>
    </main>
  );
}

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function drawRetroTexture(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, now: number) {
  ctx.save();
  ctx.fillStyle = "rgba(75,175,225,.045)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 1; y < canvas.height; y += 4) {
    ctx.fillStyle = "rgba(5,10,20,.05)";
    ctx.fillRect(0, y, canvas.width, 1.4);
  }

  const shimmerY = (Math.sin(now / 780) * .5 + .5) * canvas.height;
  ctx.fillStyle = "rgba(214,240,255,.17)";
  ctx.fillRect(0, shimmerY, canvas.width, 4);
  ctx.fillStyle = "rgba(8,16,28,.11)";
  ctx.fillRect(0, shimmerY + 7, canvas.width, 9);

  const trackingY = (now * .17) % canvas.height;
  ctx.fillStyle = "rgba(231,246,255,.09)";
  ctx.fillRect(0, trackingY, canvas.width, 16);

  for (let index = 0; index < 520; index++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const light = Math.random() > .5;
    ctx.fillStyle = light ? "rgba(245,250,255,.085)" : "rgba(6,12,22,.075)";
    ctx.fillRect(x, y, Math.random() * 2.2 + .6, Math.random() * 2.2 + .6);
  }
  ctx.restore();
}
