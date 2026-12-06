import os

from tools.build_voice import load_env_file


def test_load_env_file_strips_inline_comments_and_preserves_hashes(tmp_path, monkeypatch):
    for name in ("VOICE_ENV_UNQUOTED", "VOICE_ENV_LITERAL_HASH", "VOICE_ENV_SINGLE", "VOICE_ENV_DOUBLE"):
        monkeypatch.delenv(name, raising=False)
    env_file = tmp_path / ".env"
    env_file.write_text(
        "VOICE_ENV_UNQUOTED=fixture-key # copied from the dashboard\n"
        "VOICE_ENV_LITERAL_HASH=fixture#variant\n"
        "VOICE_ENV_SINGLE='voice # with hash' # note\n"
        'VOICE_ENV_DOUBLE="voice # with hash" # note\n',
        encoding="utf-8",
    )

    load_env_file(env_file)

    assert os.environ["VOICE_ENV_UNQUOTED"] == "fixture-key"
    assert os.environ["VOICE_ENV_LITERAL_HASH"] == "fixture#variant"
    assert os.environ["VOICE_ENV_SINGLE"] == "voice # with hash"
    assert os.environ["VOICE_ENV_DOUBLE"] == "voice # with hash"
