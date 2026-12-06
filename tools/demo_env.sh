# Safely load the app's supported voice settings from a dotenv-style file.
# Only the allowlisted variable names are imported; file contents are never evaluated.
load_demo_voice_env() {
  local env_file="${1:-.env}" line key value
  [[ -r "$env_file" ]] || return 0

  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line#"${line%%[![:space:]]*}"}"
    line="${line%"${line##*[![:space:]]}"}"
    [[ -z "$line" || "$line" == \#* ]] && continue

    if [[ "$line" == export[[:space:]]* ]]; then
      line="${line#export}"
      line="${line#"${line%%[![:space:]]*}"}"
    fi
    [[ "$line" == *=* ]] || continue
    key="${line%%=*}"
    value="${line#*=}"
    key="${key%"${key##*[![:space:]]}"}"
    value="${value#"${value%%[![:space:]]*}"}"
    value="${value%"${value##*[![:space:]]}"}"

    case "$key" in
      ELEVENLABS_API_KEY|BOOKLET_VOICE_ID|BOOKLET_KIOSK_VOICE_ID) ;;
      *) continue ;;
    esac
    [[ -n "${!key:-}" ]] && continue

    local double_quoted_re single_quoted_re
    double_quoted_re='^"([^"]*)"[[:space:]]*(#.*)?$'
    single_quoted_re="^'([^']*)'[[:space:]]*(#.*)?$"
    if [[ "$value" =~ $double_quoted_re || "$value" =~ $single_quoted_re ]]; then
      # Preserve quoted # characters and remove only a trailing dotenv comment.
      value="${BASH_REMATCH[1]}"
    else
      # In unquoted values, a # begins a comment only when preceded by whitespace.
      value="${value%%[[:space:]]#*}"
      value="${value%"${value##*[![:space:]]}"}"
      if [[ "$value" == \"* ]]; then
        value="${value#\"}"
        value="${value%\"}"
      elif [[ "$value" == \'* ]]; then
        value="${value#\'}"
        value="${value%\'}"
      fi
    fi

    printf -v "$key" '%s' "$value"
    export "$key"
  done < "$env_file"
}
