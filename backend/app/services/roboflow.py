"""Roboflow hosted inference for the Lumenova YOLO26s strip model.

The key stays on the server. Predictions are passed through as returned: nothing is
added, renamed into other parameters, or invented when the model finds nothing."""
from __future__ import annotations

import logging
from dataclasses import dataclass

import httpx

from ..config import get_settings
from ..errors import AppError

log = logging.getLogger("lumenova.roboflow")

# Classes the current model is trained on, and the urine parameters it can read.
SUPPORTED_PARAMETERS = ["glucose", "ketone"]

_transport: httpx.BaseTransport | None = None


def set_transport(t: httpx.BaseTransport | None) -> None:
    """Tests inject a mock transport here."""
    global _transport
    _transport = t


@dataclass
class Detection:
    label: str
    confidence: float
    x: float  # left, fraction of width
    y: float  # top, fraction of height
    w: float
    h: float

    def dict(self) -> dict:
        return {"label": self.label, "confidence": round(self.confidence, 4), "box": {"x": self.x, "y": self.y, "w": self.w, "h": self.h}}


def model_info() -> dict:
    s = get_settings()
    return {"id": s.roboflow_model, "fallback": s.roboflow_fallback_model or None, "configured": s.roboflow_configured}


def _call(model: str, jpeg_base64: str, width: int, height: int) -> tuple[list[Detection], dict]:
    s = get_settings()
    url = f"{s.roboflow_url.rstrip('/')}/{model}"
    try:
        with httpx.Client(timeout=s.roboflow_timeout, transport=_transport) as client:
            res = client.post(
                url,
                params={"api_key": s.roboflow_api_key, "confidence": round(s.roboflow_confidence * 100)},
                content=jpeg_base64,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
    except httpx.TimeoutException:
        raise AppError(504, "roboflow_timeout", "The detection model took too long to answer. Please try again.")
    except httpx.HTTPError:
        raise AppError(502, "roboflow_unreachable", "Could not reach the detection model. Check the internet connection.")

    if res.status_code in (401, 403):
        raise AppError(502, "roboflow_auth", "The detection model rejected the server's API key.")
    if res.status_code == 429:
        raise AppError(429, "roboflow_rate_limited", "The detection model is busy. Please wait a moment and try again.")
    if res.status_code >= 400:
        log.warning("Roboflow returned %s for %s", res.status_code, model)
        raise AppError(502, "roboflow_error", "The detection model returned an error.")

    data = res.json()
    preds = data.get("predictions")
    if not isinstance(preds, list):
        raise AppError(502, "roboflow_bad_response", "The detection model returned an unexpected response.")

    # Roboflow reports centre x, y in pixels of the image it received.
    iw = float((data.get("image") or {}).get("width") or width)
    ih = float((data.get("image") or {}).get("height") or height)
    out: list[Detection] = []
    for p in preds:
        try:
            w, h = float(p["width"]) / iw, float(p["height"]) / ih
            out.append(
                Detection(
                    label=str(p["class"]),
                    confidence=float(p["confidence"]),
                    x=max(0.0, float(p["x"]) / iw - w / 2),
                    y=max(0.0, float(p["y"]) / ih - h / 2),
                    w=w,
                    h=h,
                )
            )
        except (KeyError, TypeError, ValueError):
            continue
    resolved = (data.get("resolved_model") or {}).get("model_id")
    return out, {"used": model, "resolved": resolved, "inference_id": data.get("inference_id")}


def infer(jpeg_base64: str, width: int, height: int) -> tuple[list[Detection], dict]:
    """Our model first. If it fails (error, timeout, bad response), the public backup model
    is tried once, and the response says which one answered."""
    s = get_settings()
    if not s.roboflow_configured:
        raise AppError(503, "roboflow_not_configured", "Strip detection is not configured on this server (ROBOFLOW_API_KEY).")
    try:
        dets, meta = _call(s.roboflow_model, jpeg_base64, width, height)
        return dets, {**meta, "fallback_used": False}
    except AppError as primary:
        # A rejected key fails the same way for both models, so do not retry it.
        if not s.roboflow_fallback_model or primary.code == "roboflow_auth":
            raise
        log.warning("Primary model failed (%s), trying the backup model", primary.code)
        dets, meta = _call(s.roboflow_fallback_model, jpeg_base64, width, height)
        return dets, {**meta, "fallback_used": True, "primary_error": primary.code}
