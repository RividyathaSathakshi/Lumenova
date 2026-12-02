"""Image validation, preprocessing and quality metrics. Runs on the server so stored
reports can carry the quality the analysis was based on."""
from __future__ import annotations

import base64
import io
from dataclasses import asdict, dataclass

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from ..errors import AppError

MAX_SIDE = 1280
ALLOWED = {"JPEG", "PNG", "WEBP"}


@dataclass
class Quality:
    width: int
    height: int
    brightness: float  # mean luma 0..255
    sharpness: float  # variance of the Laplacian on a 256 px greyscale copy
    clipped_share: float  # share of pixels blown out to white
    issues: list[str]

    def dict(self) -> dict:
        return asdict(self)


def load_image(data: bytes, max_bytes: int) -> Image.Image:
    if len(data) > max_bytes:
        raise AppError(413, "image_too_large", f"Images must be under {max_bytes // (1024 * 1024)} MB.")
    try:
        img = Image.open(io.BytesIO(data))
        fmt = img.format
        img.load()
    except (UnidentifiedImageError, OSError):
        raise AppError(415, "unsupported_image", "That file is not a readable JPEG, PNG or WebP image.")
    if fmt not in ALLOWED:
        raise AppError(415, "unsupported_image", "Please upload a JPEG, PNG or WebP image.")
    # Respect phone camera orientation, drop alpha, cap the size.
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    return img


def to_jpeg_base64(img: Image.Image, quality: int = 88) -> str:
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality)
    return base64.b64encode(buf.getvalue()).decode()


def assess(img: Image.Image) -> Quality:
    small = img.copy()
    small.thumbnail((256, 256))
    g = np.asarray(small.convert("L"), dtype=np.float32)
    rgb = np.asarray(small, dtype=np.uint8)
    brightness = float(g.mean())
    lap = g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:] - 4 * g[1:-1, 1:-1]
    sharpness = float(lap.var())
    clipped = float((rgb >= 252).all(axis=2).mean())
    issues = []
    if brightness < 45:
        issues.append("dark")
    if clipped > 0.3:
        issues.append("bright")
    if sharpness < 8:
        issues.append("blur")
    return Quality(img.width, img.height, round(brightness, 1), round(sharpness, 1), round(clipped, 3), issues)


def darkness_at(img: Image.Image, x: float, y: float, radius_share: float = 0.008) -> float:
    """Mean of (1 - luminance) in a square around a point given as fractions of the image."""
    arr = np.asarray(img, dtype=np.float32) / 255.0
    h, w = arr.shape[:2]
    r = max(3, round(max(w, h) * radius_share))
    cx, cy = round(x * w), round(y * h)
    patch = arr[max(0, cy - r) : min(h, cy + r + 1), max(0, cx - r) : min(w, cx + r + 1)]
    lum = 0.2126 * patch[..., 0] + 0.7152 * patch[..., 1] + 0.0722 * patch[..., 2]
    return float((1 - lum).mean())
