import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from config import get_llm_settings


def _clean_env(value: str | None) -> str:
    return (value or "").strip()


def _normalize_openai_base_url(raw_url: str) -> str:
    cleaned = raw_url.strip().rstrip("/")
    parsed = urllib.parse.urlsplit(cleaned)
    if cleaned.endswith("/v1"):
        return cleaned
    if not parsed.path or parsed.path == "/":
        return f"{cleaned}/v1"
    return cleaned


def resolve_provider() -> tuple[str, str, str, str] | None:
    cfg = get_llm_settings()
    explicit = _clean_env(cfg.get("provider")).lower() or "auto"
    llm_key = _clean_env(cfg.get("api_key"))
    llm_model = _clean_env(cfg.get("model"))
    llm_base = _clean_env(cfg.get("base_url"))
    openai_key = _clean_env(cfg.get("openai_api_key"))
    gemini_key = _clean_env(cfg.get("gemini_api_key"))
    ollama_base = _clean_env(cfg.get("ollama_base_url"))

    if explicit == "none":
        return None

    if explicit == "openai":
        api_key = llm_key or openai_key
        if not api_key:
            return None
        base_url = _normalize_openai_base_url(llm_base or "https://api.openai.com/v1")
        model = llm_model or "gpt-4o-mini"
        return ("openai", model, base_url, api_key)

    if explicit == "gemini":
        api_key = gemini_key or llm_key
        if not api_key:
            return None
        base_url = (
            llm_base.rstrip("/")
            or "https://generativelanguage.googleapis.com/v1beta"
        )
        model = llm_model or "gemini-2.0-flash"
        return ("gemini", model, base_url, api_key)

    if explicit == "ollama":
        raw_base = ollama_base or llm_base or "http://host.docker.internal:11434/v1"
        base_url = _normalize_openai_base_url(raw_base)
        model = llm_model or "llama3.1"
        return ("ollama", model, base_url, "ollama")

    # Auto mode: first configured provider
    if openai_key:
        base_url = _normalize_openai_base_url(llm_base or "https://api.openai.com/v1")
        model = llm_model or "gpt-4o-mini"
        return ("openai", model, base_url, openai_key)

    if gemini_key:
        base_url = (
            llm_base.rstrip("/")
            or "https://generativelanguage.googleapis.com/v1beta"
        )
        model = llm_model or "gemini-2.0-flash"
        return ("gemini", model, base_url, gemini_key)

    if ollama_base:
        base_url = _normalize_openai_base_url(ollama_base)
        model = llm_model or "llama3.1"
        return ("ollama", model, base_url, "ollama")

    return None


def is_configured() -> tuple[bool, str, str | None]:
    resolved = resolve_provider()
    if resolved is None:
        return (False, "local", None)
    provider_name, model, _base_url, _api_key = resolved
    return (True, provider_name, model)


def call_llm(
    system_prompt: str,
    history: list[dict[str, str]],
    user_message: str,
    timeout: int | None = None,
) -> str:
    resolved = resolve_provider()
    if resolved is None:
        raise RuntimeError("No LLM provider configured.")

    provider_name, model, base_url, api_key = resolved
    effective_timeout = timeout
    if effective_timeout is None:
        raw_timeout = get_llm_settings().get("timeout", 12)
        effective_timeout = int(raw_timeout) if int(raw_timeout) > 0 else 12

    try:
        if provider_name in ("openai", "ollama"):
            messages: list[dict[str, str]] = [
                {"role": "system", "content": system_prompt}
            ]
            for item in history[-6:]:
                role = item.get("role", "")
                content = item.get("content", "")
                if role in ("user", "assistant") and content:
                    messages.append({"role": role, "content": content})
            messages.append({"role": "user", "content": user_message})

            payload = {
                "model": model,
                "temperature": 0.2,
                "max_tokens": 500,
                "messages": messages,
            }
            req = urllib.request.Request(
                f"{base_url}/chat/completions",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {api_key}",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=effective_timeout) as resp:
                body: dict[str, Any] = json.loads(resp.read().decode("utf-8"))
            text = (
                str(
                    body.get("choices", [{}])[0]
                    .get("message", {})
                    .get("content", "")
                ).strip()
            )
            if not text:
                raise RuntimeError("LLM returned an empty response.")
            return text

        # Gemini REST API (never include URL or key in raised errors)
        contents: list[dict[str, Any]] = []
        for item in history[-6:]:
            role = item.get("role", "")
            content = item.get("content", "")
            if role in ("user", "assistant") and content:
                gemini_role = "model" if role == "assistant" else "user"
                contents.append(
                    {"role": gemini_role, "parts": [{"text": content}]}
                )
        contents.append({"role": "user", "parts": [{"text": user_message}]})

        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.2, "maxOutputTokens": 500},
        }
        url = f"{base_url}/models/{model}:generateContent?key={urllib.parse.quote(api_key, safe='')}"
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=effective_timeout) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        parts = (
            body.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])
        )
        text = str(parts[0].get("text", "")).strip() if parts else ""
        if not text:
            raise RuntimeError("LLM returned an empty response.")
        return text
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"LLM call failed: HTTP {exc.code}") from None
    except (urllib.error.URLError, TimeoutError, OSError):
        raise RuntimeError("LLM call failed: network error") from None
    except (ValueError, KeyError, IndexError, TypeError):
        raise RuntimeError("LLM call failed: invalid response") from None
