from dataclasses import dataclass
import re
from typing import Optional


@dataclass(frozen=True)
class NormalizedLocation:
    location: str
    city: Optional[str]
    country: str
    is_india_job: bool
    remote_type: str  # remote | hybrid | onsite | unspecified


INDIA_CITY_ALIASES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(?:bengaluru|bangalore|blr)\b", re.IGNORECASE), "Bengaluru"),
    (
        re.compile(
            r"\b(?:delhi\s*ncr|new\s*delhi|delhi|gurgaon|gurugram|noida|greater\s*noida|faridabad|ghaziabad)\b",
            re.IGNORECASE,
        ),
        "Delhi NCR",
    ),
    (re.compile(r"\b(?:hyderabad|hyd|secunderabad)\b", re.IGNORECASE), "Hyderabad"),
    (re.compile(r"\b(?:pune|pune,\s*maharashtra)\b", re.IGNORECASE), "Pune"),
    (re.compile(r"\b(?:mumbai|navi\s*mumbai|thane)\b", re.IGNORECASE), "Mumbai"),
    (re.compile(r"\b(?:chennai|madras)\b", re.IGNORECASE), "Chennai"),
    (re.compile(r"\b(?:kolkata|calcutta)\b", re.IGNORECASE), "Kolkata"),
    (re.compile(r"\b(?:ahmedabad)\b", re.IGNORECASE), "Ahmedabad"),
    (re.compile(r"\b(?:jaipur)\b", re.IGNORECASE), "Jaipur"),
    (re.compile(r"\b(?:kochi|cochin)\b", re.IGNORECASE), "Kochi"),
    (re.compile(r"\b(?:indore)\b", re.IGNORECASE), "Indore"),
]

INDIA_REGION_RE = re.compile(
    r"(?:\bindia\b|\bapac\s*[-–/]\s*india\b|\bremote\s*[-–/,]\s*india\b|,\s*IND\b|\bIND\b)",
    re.IGNORECASE,
)
US_FALSE_INDIA_RE = re.compile(r"\b(?:indiana|indianapolis)\b", re.IGNORECASE)

US_HINT_RE = re.compile(
    r"(?:\bunited\s+states\b|\busa\b|\bu\.s\.\b|,\s*(?:CA|NY|WA|TX|MA|CO|IL|GA|NC|VA|OR|AZ|UT|PA|FL)\b|\bsan\s+francisco\b|\bnew\s+york\b|\bseattle\b|\baustin\b|\bboston\b)",
    re.IGNORECASE,
)
EU_HINT_RE = re.compile(
    r"(?:\beurope\b|\bemea\b|\bgermany\b|\bberlin\b|\bmunich\b|\bunited\s+kingdom\b|\blondon\b|\bfrance\b|\bparis\b|\bnetherlands\b|\bamsterdam\b|\bireland\b|\bdublin\b|\bstockholm\b|\bsweden\b)",
    re.IGNORECASE,
)
WORLDWIDE_APAC_RE = re.compile(
    r"(?:\bworldwide\b|\bglobal\b|\banywhere\b|\bapac\b|\bindia\b)",
    re.IGNORECASE,
)


def infer_remote_type(
    raw_location: str,
    workplace_type: Optional[str] = None,
    remote_hint: Optional[bool] = None,
    description: str = "",
) -> str:
    wp = (workplace_type or "").strip().lower()
    loc_lower = raw_location.lower()
    desc_sample = description[:1000].lower()

    if "hybrid" in wp or "hybrid" in loc_lower:
        return "hybrid"
    if remote_hint is True or "remote" in wp or "remote" in loc_lower or "work from home" in loc_lower or "work from anywhere" in loc_lower or "wfh" in loc_lower:
        return "remote"
    if wp in {"onsite", "on-site", "in-office", "office"} or "on-site" in loc_lower or "onsite" in loc_lower:
        return "onsite"
    if remote_hint is False:
        return "onsite"
    if "hybrid" in desc_sample:
        return "hybrid"
    if "fully remote" in desc_sample or "100% remote" in desc_sample:
        return "remote"
    return "unspecified"


def normalize_location(
    raw_location: Optional[str],
    description: str = "",
    remote_hint: Optional[bool] = None,
    workplace_type: Optional[str] = None,
    source: str = "",
) -> NormalizedLocation:
    cleaned_raw = re.sub(r"\s+", " ", (raw_location or "").strip()) or "Unspecified"
    remote_type = infer_remote_type(
        cleaned_raw,
        workplace_type=workplace_type,
        remote_hint=remote_hint,
        description=description,
    )
    if source in {"remotive", "remoteok", "jobicy"} and remote_type == "unspecified":
        remote_type = "remote"

    matched_city: Optional[str] = None
    for pattern, canonical_city in INDIA_CITY_ALIASES:
        if pattern.search(cleaned_raw):
            matched_city = canonical_city
            break

    # Guard against US state Indiana / Indianapolis matching IND
    cleaned_for_india = US_FALSE_INDIA_RE.sub("", cleaned_raw)
    mentions_india = bool(INDIA_REGION_RE.search(cleaned_for_india))

    if matched_city or mentions_india:
        city = matched_city or ("Remote" if remote_type == "remote" else None)
        return NormalizedLocation(
            location=cleaned_raw,
            city=city,
            country="India",
            is_india_job=True,
            remote_type=remote_type,
        )

    # Global remote feeds (Remotive / Arbeitnow / RemoteOK / Jobicy) sometimes allow Worldwide / APAC / India
    if source in {"remotive", "arbeitnow", "remoteok", "jobicy"}:
        combined_text = f"{cleaned_raw} {description[:600]}"
        if WORLDWIDE_APAC_RE.search(US_FALSE_INDIA_RE.sub("", combined_text)):
            allows_india = bool(
                re.search(r"\b(?:india|worldwide|anywhere|apac|global)\b", US_FALSE_INDIA_RE.sub("", combined_text), re.IGNORECASE)
            )
            city = "Remote" if remote_type == "remote" else None
            if US_HINT_RE.search(cleaned_raw) and not allows_india:
                return NormalizedLocation(cleaned_raw, city, "US", False, remote_type)
            return NormalizedLocation(
                location=cleaned_raw,
                city=city,
                country="Global / Remote",
                is_india_job=allows_india,
                remote_type=remote_type if remote_type != "unspecified" else "remote",
            )

    if US_HINT_RE.search(cleaned_raw):
        return NormalizedLocation(
            location=cleaned_raw,
            city="Remote" if remote_type == "remote" else None,
            country="US",
            is_india_job=False,
            remote_type=remote_type,
        )

    if EU_HINT_RE.search(cleaned_raw):
        return NormalizedLocation(
            location=cleaned_raw,
            city="Remote" if remote_type == "remote" else None,
            country="EU",
            is_india_job=False,
            remote_type=remote_type,
        )

    return NormalizedLocation(
        location=cleaned_raw,
        city="Remote" if remote_type == "remote" else None,
        country="Global / Remote",
        is_india_job=False,
        remote_type=remote_type,
    )
