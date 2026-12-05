# Dosi's offline voice (learning section)

Dosi's fixed lines (greeting, quiz questions, answer numbers, "correct / not quite", every rule text)
are recorded once with ElevenLabs and shipped here as mp3 files. The app plays these files locally.
If a recording is missing and ElevenLabs is configured on the server, the app may synthesize only
exact fixed phrases from `phrases.json`; free-question answers always use the browser's voice.
The kiosk audio endpoint accepts fixed cue names and synthesizes only its built-in instructions.
Neither voice path accepts patient answers or free-form text for external synthesis.

Rebuild after changing the rule sheet or Dosi's texts:

    node tools/voice_phrases.js                                  # 1. list the lines -> phrases.json
    python3 tools/build_voice.py --env-file ~/path/to/.env       # 2. record what is missing -> */*.mp3 + manifest.json

The `.env` file holds one line, `ELEVENLABS_API_KEY=...`. Never commit it (`.env` is gitignored).
Voice: `ELEVENLABS_VOICE_ID` (default: ElevenLabs "Sarah"). About 16,000 characters for all four languages.
