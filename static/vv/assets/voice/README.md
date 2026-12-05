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

For local demo runtime, put `ELEVENLABS_API_KEY=...` and `BOOKLET_KIOSK_VOICE_ID=...` in the project `.env`; add `BOOKLET_VOICE_ID=...` to choose a separate learning-mode voice. `run-demo.sh` imports only these three variable names, without evaluating the file as shell code. Non-empty exported variables take precedence. Never commit `.env` (it is gitignored).

For the offline voice-pack build, `tools/build_voice.py` accepts `ELEVENLABS_VOICE_ID` (default: ElevenLabs "Sarah"). The pack contains about 16,000 characters across all four languages.
