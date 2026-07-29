# strumthing

A Netlify-ready React and Vite song-cover recorder with:

- camera and microphone recording
- floating lyric teleprompter
- live guitar note and chord estimation
- optional capo reference
- clean and saturated VHS video modes
- embedded Departure Mono typography

## Run locally

```bash
npm install
npm run dev
```

Open the localhost URL shown in the terminal. Use the latest Chrome and allow
camera and microphone access.

## Change the name

- Browser tab: edit `<title>` in `index.html`
- Page logo and main heading: edit `src/App.tsx`
- Downloaded filename: search for `strumthing.webm` in
  `src/App.tsx`
- Package/repository name: edit the `name` field in `package.json`

## Deploy with Netlify

Push this folder to GitHub, then import the repository into Netlify. The included
`netlify.toml` supplies the correct build command and publish directory.

Departure Mono was designed by Helena Zhang and is licensed under the SIL Open
Font License.
# strumthing
