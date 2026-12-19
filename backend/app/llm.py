"""
Cohere client wrapper (v2 API) used by every module.

- Per-call timeout (20 s by default) and 2 retries with exponential backoff (longer after a 429).
- If the configured model is unknown to the API (404 "model ... not found"), the failure is logged and
  the call is retried once with the previous-generation fallback model; that choice then sticks.
- Optional client-side rate limit (config.COHERE_CALLS_PER_MIN) for trial keys: calls wait instead of
  failing with 429.
- Any remaining failure raises CohereUnavailable, which the API turns into HTTP 503.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from collections import deque
from typing import Any, Callable

import cohere
from cohere.core.api_error import ApiError

from . import config

log = logging.getLogger("mi_watch.llm")

_client: cohere.ClientV2 | None = None
_lock = threading.Lock()

# The model actually in use per kind (switches to the fallback after an unknown-model error).
ACTIVE: dict[str, str] = {
    "chat": config.CHAT_MODEL,
    "embed": config.EMBED_MODEL,
    "rerank": config.RERANK_MODEL,
    "translate": config.TRANSLATE_MODEL,
}
FALLBACK_EVENTS: list[dict] = []
_last = threading.local()


def last_model() -> str | None:
    """The model that produced the most recent successful call on this thread."""
    return getattr(_last, "model", None)


class CohereUnavailable(RuntimeError):
    """Cohere could not be reached or kept failing; the API answers 503 with this message."""


def client() -> cohere.ClientV2:
    global _client
    with _lock:
        if _client is None:
            if not config.COHERE_API_KEY:
                raise CohereUnavailable("COHERE_API_KEY is not set. Put it in backend/.env.")
            _client = cohere.ClientV2(api_key=config.COHERE_API_KEY, timeout=config.EXTRACTION_TIMEOUT_S)
        return _client


def _status(e: Exception) -> int | None:
    return getattr(e, "status_code", None) if isinstance(e, ApiError) else None


def _unknown_model(e: Exception) -> bool:
    if _status(e) != 404:
        return False
    body = getattr(e, "body", None)
    msg = body.get("message", "") if isinstance(body, dict) else str(body)
    return "model" in msg.lower() and "not found" in msg.lower()


def _message(e: Exception) -> str:
    body = getattr(e, "body", None)
    return str(body.get("message", "")) if isinstance(body, dict) else ""


def _retryable(e: Exception) -> bool:
    status = _status(e)
    if status is None:  # timeouts and connection errors from httpx
        return True
    if status == 422 and "no valid response" in _message(e).lower():  # intermittent generation failure
        return True
    return status == 429 or status >= 500


_rate_lock = threading.Lock()
_recent_calls: deque[float] = deque()


def _throttle() -> None:
    """Wait until another call fits in config.COHERE_CALLS_PER_MIN (rolling 60 s window)."""
    limit = config.COHERE_CALLS_PER_MIN
    if limit <= 0:
        return
    with _rate_lock:  # held while waiting, so callers go out in order
        while True:
            now = time.monotonic()
            while _recent_calls and now - _recent_calls[0] >= 60:
                _recent_calls.popleft()
            if len(_recent_calls) < limit:
                _recent_calls.append(now)
                return
            wait = 60 - (now - _recent_calls[0]) + 0.1
            log.info("Cohere rate limit (%d calls/min): waiting %.1f s", limit, wait)
            time.sleep(wait)


def call(kind: str, fn: Callable[[str, dict], Any], timeout: float | None = None, model: str | None = None) -> Any:
    """Run fn(model, request_options) with timeout, retries and the unknown-model fallback."""
    timeout = timeout or config.COHERE_TIMEOUT_S
    opts = {"timeout_in_seconds": int(timeout), "max_retries": 0}
    chosen = model or ACTIVE[kind]
    tried_fallback = False
    attempt = 0
    while True:
        try:
            _throttle()
            result = fn(chosen, opts)
            _last.model = chosen
            return result
        except Exception as e:  # noqa: BLE001 - classified below
            if _unknown_model(e) and not tried_fallback and model is None:
                fallback = config.FALLBACK_MODELS[kind]
                log.warning("Cohere %s model %r unknown (%s); falling back to %r", kind, chosen, e, fallback)
                FALLBACK_EVENTS.append({"kind": kind, "from": chosen, "to": fallback, "at": time.time()})
                ACTIVE[kind] = chosen = fallback
                tried_fallback = True
                continue
            if attempt < config.COHERE_RETRIES and _retryable(e):
                attempt += 1
                delay = (4.0 if _status(e) == 429 else 1.0) * 2 ** (attempt - 1)
                log.warning("Cohere %s call failed (%s); retry %d in %.0f s", kind, e, attempt, delay)
                time.sleep(delay)
                continue
            if (not tried_fallback and model is None and kind in ("chat", "translate")
                    and chosen != config.FALLBACK_MODELS[kind]):
                # Persistent failure on this model (e.g. repeated 422 "no valid response"): try the
                # previous-generation model once for this call only.
                log.warning("Cohere %s on %r keeps failing (%s); trying %r for this call",
                            kind, chosen, _message(e) or type(e).__name__, config.FALLBACK_MODELS[kind])
                FALLBACK_EVENTS.append({"kind": kind, "from": chosen, "to": config.FALLBACK_MODELS[kind],
                                        "at": time.time(), "sticky": False})
                chosen = config.FALLBACK_MODELS[kind]
                tried_fallback = True
                attempt = config.COHERE_RETRIES  # no further retries on the fallback
                continue
            log.error("Cohere %s call failed: %s", kind, e)
            status = _status(e)
            reason = (
                "API key rejected; check COHERE_API_KEY in backend/.env" if status in (401, 403)  # never echo key text
                else "rate limit reached" if status == 429
                else f"HTTP {status} ({_message(e) or 'no detail'})" if status
                else f"{type(e).__name__}: timed out or unreachable"
            )
            raise CohereUnavailable(f"Cohere {kind} ({chosen}) is unavailable: {reason}. Try again shortly.") from e


# --------------------------------------------------------------------------- typed helpers


def _thinks(model: str) -> bool:
    return "plus" in model or "reasoning" in model


def chat(messages: list[dict], timeout: float | None = None, kind: str = "chat",
         thinking_budget: int | None = None, **kw) -> Any:
    def fn(m, o):
        extra = {"thinking": {"type": "enabled", "token_budget": thinking_budget}} if thinking_budget and _thinks(m) else {}
        return client().chat(model=m, messages=messages, request_options=o, **kw, **extra)

    return call(kind, fn, timeout)


def chat_json(system: str, user: str, schema: dict | None = None, timeout: float | None = None,
              thinking_budget: int | None = None) -> dict:
    """Chat call that must return a JSON object (optionally constrained by a JSON schema)."""
    fmt: dict = {"type": "json_object"}
    if schema:
        fmt["json_schema"] = schema
    res = chat(
        [{"role": "system", "content": system}, {"role": "user", "content": user}],
        timeout=timeout,
        thinking_budget=thinking_budget,
        response_format=fmt,
        temperature=0,
    )
    text = text_of(res)  # command-a-plus puts a "thinking" item before the text
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        raise CohereUnavailable(f"Cohere chat returned invalid JSON ({e.msg}). Try again.") from e


def text_of(res: Any) -> str:
    return "".join(c.text for c in res.message.content if getattr(c, "type", "text") == "text").strip()


def embed(texts: list[str], input_type: str, model: str) -> list[list[float]]:
    """Embed with an explicit model: queries must use the model the index was built with."""
    res = call(
        "embed",
        lambda m, o: client().embed(texts=texts, model=m, input_type=input_type, embedding_types=["float"], request_options=o),
        model=model,
    )
    return res.embeddings.float_


def embed_any(texts: list[str], input_type: str) -> tuple[list[list[float]], str]:
    """Embed with the active model (falling back if unknown). Returns vectors and the model used."""
    used: dict[str, str] = {}

    def fn(m, o):
        used["model"] = m
        return client().embed(texts=texts, model=m, input_type=input_type, embedding_types=["float"], request_options=o)

    res = call("embed", fn)
    return res.embeddings.float_, used["model"]


def rerank(query: str, documents: list[str], top_n: int) -> Any:
    return call("rerank", lambda m, o: client().rerank(model=m, query=query, documents=documents, top_n=top_n, request_options=o))


def models() -> dict:
    return {"configured": {"chat": config.CHAT_MODEL, "embed": config.EMBED_MODEL, "rerank": config.RERANK_MODEL,
                           "translate": config.TRANSLATE_MODEL},
            "active": dict(ACTIVE), "fallbacks_used": FALLBACK_EVENTS[-5:]}
