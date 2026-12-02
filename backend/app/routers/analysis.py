"""Image upload, quality, urine strip detection, OPK line measurement and explanations."""
import hashlib

from fastapi import APIRouter, Depends, File, Form, UploadFile

from ..config import get_settings
from ..errors import AppError
from ..schemas import ExplainIn
from ..security import rate_limit, require_csrf_header
from ..services import gemini, imaging, roboflow

router = APIRouter(tags=["analysis"], dependencies=[Depends(require_csrf_header)])

ALL_PARAMETERS = ["glucose", "ketone", "protein", "blood", "leukocytes", "nitrite", "ph", "sg", "bilirubin", "urobilinogen"]
RISING_AT, PEAK_AT = 0.8, 1.0


async def _read(file: UploadFile):
    s = get_settings()
    data = await file.read()
    img = imaging.load_image(data, int(s.max_upload_mb * 1024 * 1024))
    return img, hashlib.sha256(data).hexdigest()


@router.post("/images/quality", summary="Check an image for light, glare and blur")
async def image_quality(file: UploadFile = File(...)):
    img, sha = await _read(file)
    return {"image_sha256": sha, "quality": imaging.assess(img).dict()}


@router.post(
    "/analysis/urine",
    summary="Detect glucose and ketone pads with the YOLO26s model",
    dependencies=[Depends(rate_limit("detect", 20))],
)
async def analyse_urine(file: UploadFile = File(...)):
    img, sha = await _read(file)
    quality = imaging.assess(img)
    detections, meta = roboflow.infer(imaging.to_jpeg_base64(img), img.width, img.height)
    min_conf = get_settings().min_pad_confidence
    by_label: dict[str, dict] = {}
    low: dict[str, float] = {}
    for d in detections:
        key = d.label.lower()
        param = next((p for p in roboflow.SUPPORTED_PARAMETERS if p in key), None)
        if not param:
            continue
        if d.confidence < min_conf:
            low[param] = max(low.get(param, 0.0), round(d.confidence, 4))
        elif param not in by_label or d.confidence > by_label[param]["confidence"]:
            by_label[param] = d.dict()
    found = [p for p in roboflow.SUPPORTED_PARAMETERS if p in by_label]
    low = {k: v for k, v in low.items() if k not in by_label}
    return {
        "image_sha256": sha,
        "image": {"width": img.width, "height": img.height},
        "quality": quality.dict(),
        "model": {**roboflow.model_info(), **meta},
        "detections": [d.dict() for d in detections],
        "pads": by_label,
        "supported_parameters": roboflow.SUPPORTED_PARAMETERS,
        "unsupported_parameters": [p for p in ALL_PARAMETERS if p not in roboflow.SUPPORTED_PARAMETERS],
        "status": "ok" if found else ("low_confidence" if low else "no_pads"),
        "min_pad_confidence": min_conf,
        "low_confidence_pads": low,
        "missing_pads": [p for p in roboflow.SUPPORTED_PARAMETERS if p not in by_label],
        "notes": [
            "Confidence is how sure the model is that it found a pad, not medical accuracy.",
            "Pad colours are matched in the browser with Culori (CIELAB, CIEDE2000).",
        ],
    }


@router.post("/analysis/opk", summary="Measure control and test line darkness on an OPK photo")
async def analyse_opk(
    file: UploadFile = File(...),
    c_x: float = Form(..., ge=0, le=1),
    c_y: float = Form(..., ge=0, le=1),
    t_x: float = Form(..., ge=0, le=1),
    t_y: float = Form(..., ge=0, le=1),
):
    img, sha = await _read(file)
    c = imaging.darkness_at(img, c_x, c_y)
    t = imaging.darkness_at(img, t_x, t_y)
    if c < 0.04:
        raise AppError(422, "control_line_not_found", "The C marker is on a blank area, so no ratio can be calculated.")
    ratio = t / c
    category = "Peak" if ratio >= PEAK_AT else "Rising" if ratio >= RISING_AT else "Low"
    return {
        "image_sha256": sha,
        "quality": imaging.assess(img).dict(),
        "c": round(c, 4),
        "t": round(t, 4),
        "ratio": round(ratio, 4),
        "category": category,
        "thresholds": {"rising": RISING_AT, "peak": PEAK_AT, "validated": False},
    }


@router.post(
    "/analysis/explain",
    summary="Plain language explanation of measured results (Gemini)",
    dependencies=[Depends(rate_limit("explain", 10))],
)
def explain(body: ExplainIn):
    return gemini.explain(body.test_type, [m.model_dump() for m in body.measurements], body.quality, body.language)
