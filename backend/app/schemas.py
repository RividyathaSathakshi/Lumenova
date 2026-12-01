"""Request and response models. Shapes mirror the frontend types in src/lib/records.ts
and src/lib/journal.ts so the browser cache and the server store the same thing."""
from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
ParamKey = Literal["glucose", "ketone", "protein", "blood", "leukocytes", "nitrite", "ph", "sg", "bilirubin", "urobilinogen"]
Tone = Literal["normal", "borderline", "flagged", "neutral"]
Id = Annotated[str, Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------- auth and profile ----------


def _email(v: str) -> str:
    v = v.strip().lower()
    if len(v) > 254 or not EMAIL_RE.match(v):
        raise ValueError("Enter a valid email address.")
    return v


def _password(v: str) -> str:
    if len(v) < 10:
        raise ValueError("Use at least 10 characters.")
    if len(v) > 128:
        raise ValueError("Use at most 128 characters.")
    return v


class RegisterIn(Strict):
    email: str
    password: str
    display_name: str = Field(default="", max_length=80)
    consent_health_data: bool

    _e = field_validator("email")(_email)
    _p = field_validator("password")(_password)


class LoginIn(Strict):
    email: str
    password: str = Field(max_length=128)
    _e = field_validator("email")(_email)


class ForgotIn(Strict):
    email: str
    _e = field_validator("email")(_email)


class ResetIn(Strict):
    token: str = Field(min_length=20, max_length=200)
    password: str
    _p = field_validator("password")(_password)


class ProfileOut(BaseModel):
    id: str
    email: str
    display_name: str
    consent_health_data: bool
    consent_images: bool
    preferences: dict
    created_at: datetime


class ProfilePatch(Strict):
    display_name: str | None = Field(default=None, max_length=80)
    consent_health_data: bool | None = None
    consent_images: bool | None = None
    preferences: dict | None = None

    @field_validator("preferences")
    @classmethod
    def small_prefs(cls, v: dict | None) -> dict | None:
        if v is not None and len(str(v)) > 2000:
            raise ValueError("Preferences are too large.")
        return v


# ---------- records ----------


class Box(Strict):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    w: float = Field(ge=0, le=1)
    h: float = Field(ge=0, le=1)
    label: str = Field(max_length=40)
    confidence: float = Field(ge=0, le=1)


class ColourMatch(Strict):
    """How one pad colour was matched. `chart_validated` is false for illustrative charts."""

    sample_hex: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    lab: list[float] = Field(min_length=3, max_length=3)
    matched_level: str = Field(max_length=20)
    delta_e: float = Field(ge=0, le=200)
    runner_up_delta_e: float | None = Field(default=None, ge=0, le=200)
    chart_id: str = Field(max_length=60)
    chart_validated: bool
    pixels_used: int = Field(ge=0)


class Reading(Strict):
    key: ParamKey
    level: str = Field(max_length=20)
    tone: Tone
    source: Literal["camera", "manual"]
    confidence: float | None = Field(default=None, ge=0, le=1)
    sampleHex: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    colour: ColourMatch | None = None
    # The level the camera read, kept when a person corrects it.
    corrected_from: str | None = Field(default=None, max_length=20)


class Point(Strict):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)


class Marks(Strict):
    c: Point
    t: Point


class Explanation(Strict):
    summary: str = Field(max_length=4000)
    items: list[dict] = Field(default_factory=list, max_length=20)
    next_steps: list[str] = Field(default_factory=list, max_length=10)
    uncertainty: str = Field(default="", max_length=2000)
    model: str = Field(max_length=80)
    source: Literal["gemini"]
    checks: dict = Field(default_factory=dict)


class RecordIn(Strict):
    id: Id
    type: Literal["urine", "ovulation"]
    method: Literal["camera", "manual"]
    createdAt: datetime
    notes: str | None = Field(default=None, max_length=1000)
    image: str | None = Field(default=None, max_length=400_000)
    # urine
    model: str | None = Field(default=None, max_length=120)
    boxes: list[Box] | None = Field(default=None, max_length=40)
    readings: list[Reading] | None = Field(default=None, max_length=10)
    quality: dict | None = None
    explanation: Explanation | None = None
    # ovulation
    c: float | None = Field(default=None, ge=0, le=1)
    t: float | None = Field(default=None, ge=0, le=1)
    ratio: float | None = Field(default=None, ge=0, le=20)
    category: Literal["Low", "Rising", "Peak"] | None = None
    marks: Marks | None = None

    @field_validator("image")
    @classmethod
    def jpeg_data_url(cls, v: str | None) -> str | None:
        if v is not None and not re.match(r"^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$", v):
            raise ValueError("Image must be a base64 data URL.")
        return v

    @model_validator(mode="after")
    def by_type(self) -> "RecordIn":
        if self.type == "urine":
            if self.readings is None:
                raise ValueError("Urine records need readings.")
            if any(v is not None for v in (self.c, self.t, self.ratio, self.category, self.marks)):
                raise ValueError("Urine records cannot carry ovulation fields.")
            keys = [r.key for r in self.readings]
            if len(keys) != len(set(keys)):
                raise ValueError("Each parameter can appear once.")
        else:
            if self.category is None:
                raise ValueError("Ovulation records need a category.")
            if self.readings or self.boxes:
                raise ValueError("Ovulation records cannot carry urine fields.")
            if self.ratio is not None and (self.c is None or self.t is None):
                raise ValueError("A T/C ratio needs both line measurements.")
        return self


class RecordPatch(Strict):
    notes: str | None = Field(default=None, max_length=1000)
    readings: list[Reading] | None = Field(default=None, max_length=10)
    explanation: Explanation | None = None


# ---------- journal (calendar and lifestyle) ----------

Kind = Literal["period", "symptom", "sleep", "hydration", "mood", "activity", "note"]


class JournalIn(Strict):
    id: Id
    date: date
    kind: Kind
    createdAt: datetime | None = None
    note: str | None = Field(default=None, max_length=500)
    flow: Literal["spotting", "light", "medium", "heavy"] | None = None
    symptoms: list[Annotated[str, Field(max_length=60)]] | None = Field(default=None, max_length=20)
    hours: float | None = Field(default=None, gt=0, le=24)
    quality: int | None = Field(default=None, ge=1, le=5)
    glasses: int | None = Field(default=None, ge=0, le=40)
    mood: int | None = Field(default=None, ge=1, le=5)
    stress: int | None = Field(default=None, ge=1, le=5)
    energy: int | None = Field(default=None, ge=1, le=5)
    minutes: int | None = Field(default=None, gt=0, le=1440)
    activity: str | None = Field(default=None, max_length=60)
    text: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def fields_for_kind(self) -> "JournalIn":
        need = {
            "period": ["flow"],
            "symptom": ["symptoms"],
            "sleep": ["hours", "quality"],
            "hydration": ["glasses"],
            "mood": ["mood", "stress"],
            "activity": ["minutes", "activity"],
            "note": ["text"],
        }[self.kind]
        missing = [f for f in need if getattr(self, f) in (None, [], "")]
        if missing:
            raise ValueError(f"A {self.kind} entry needs: {', '.join(missing)}.")
        if self.date > date.today():
            raise ValueError("Entries cannot be in the future.")
        return self

    def payload(self) -> dict:
        skip = {"id", "date", "kind", "createdAt", "note"}
        return {k: v for k, v in self.model_dump().items() if k not in skip and v is not None}


# ---------- analysis, chat, comparison ----------


class Measurement(Strict):
    parameter: str = Field(max_length=40)
    value: str = Field(max_length=40)
    source: Literal["camera", "manual", "calculated"]
    status: str | None = Field(default=None, max_length=20)


class ExplainIn(Strict):
    test_type: Literal["urine", "ovulation"]
    measurements: list[Measurement] = Field(min_length=1, max_length=12)
    quality: dict | None = None
    language: Literal["en", "kn", "hi"] = "en"


class ChatMessage(Strict):
    role: Literal["user", "model"]
    text: str = Field(min_length=1, max_length=2000)


class ChatIn(Strict):
    messages: list[ChatMessage] = Field(min_length=1, max_length=20)
    language: Literal["en", "kn", "hi"] = "en"
    record_ids: list[Id] = Field(default_factory=list, max_length=5)
    share_records: bool = False
    # Guests have no server records; they may send a plain text summary instead.
    context: str | None = Field(default=None, max_length=4000)

    @model_validator(mode="after")
    def last_is_user(self) -> "ChatIn":
        if self.messages[-1].role != "user":
            raise ValueError("The last message must be from the user.")
        return self


class RefBox(Strict):
    label: str = Field(max_length=40)
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    w: float = Field(ge=0, le=1)
    h: float = Field(ge=0, le=1)


class ComparisonIn(Strict):
    image_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    model: str = Field(max_length=120)
    detections: list[Box] = Field(max_length=40)
    colour: list[Reading] = Field(default_factory=list, max_length=10)
    gemini: Explanation | None = None
    reference: list[RefBox] | None = Field(default=None, max_length=40)
    iou_threshold: float = Field(default=0.5, ge=0.1, le=0.95)
