import asyncio
from dataclasses import dataclass
import logging
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import httpx

from app.ingestion.config_companies import CompanySeed, INDIA_TECH_COMPANIES
from app.ingestion.location_normalizer import normalize_location

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

BASE_CANDIDATE_SLUGS: List[str] = [
    "razorpay",
    "postman",
    "browserstack",
    "cred",
    "chargebee",
    "clevertap",
    "zepto",
    "sharechat",
    "lenskart",
    "darwinbox",
    "whatfix",
    "moengage",
    "freshworks",
    "phonepe",
    "swiggy",
    "groww",
    "meesho",
    "myntra",
    "druva",
    "rubrik",
    "rubrik-india",
    "atlassian",
    "databricks",
    "datadog",
    "okta",
    "twilio",
    "cloudflare",
    "gitlab",
    "figma",
    "intercom",
    "stripe",
    "coinbase",
    "linear",
    "vercel",
    "cohere",
    "perplexity",
    "replit",
    "supabase",
    "elevenlabs",
    "visa",
    "bosch",
    "sap",
    "servicenow",
    "adobe",
    "uber",
    "zomato",
    "paytm",
    "nykaa",
    "ola",
    "dream11",
    "urbancompany",
]

PROVIDERS = ("greenhouse", "lever", "ashby", "smartrecruiters", "workable")

SPECIAL_DISPLAY_NAMES: Dict[str, str] = {
    "cred": "CRED",
    "okta": "Okta",
    "gitlab": "GitLab",
    "browserstack": "BrowserStack",
    "clevertap": "CleverTap",
    "whatfix": "Whatfix",
    "moengage": "MoEngage",
    "sharechat": "ShareChat",
    "phonepe": "PhonePe",
    "elevenlabs": "ElevenLabs",
    "datadog": "Datadog",
    "cloudflare": "Cloudflare",
    "rubrik-india": "Rubrik India",
    "sap": "SAP",
    "servicenow": "ServiceNow",
    "dream11": "Dream11",
    "urbancompany": "Urban Company",
}


@dataclass
class ProbeResult:
    provider: str
    slug: str
    company_name: str
    status_code: Optional[int]
    total_jobs: int
    india_jobs: int
    valid: bool


def expand_candidate_slugs(base_slugs: Sequence[str] = BASE_CANDIDATE_SLUGS) -> List[Tuple[str, str]]:
    """Return deduplicated (slug, display_name) pairs including {slug}india and {slug}-india variants."""
    seen: set[str] = set()
    expanded: List[Tuple[str, str]] = []

    def _display_name(raw_slug: str) -> str:
        if raw_slug in SPECIAL_DISPLAY_NAMES:
            return SPECIAL_DISPLAY_NAMES[raw_slug]
        return " ".join(part.capitalize() for part in raw_slug.replace("_", "-").split("-") if part)

    for base in base_slugs:
        slug = base.strip().lower()
        if not slug:
            continue
        variants = [slug]
        if not slug.endswith("india"):
            variants.extend([f"{slug}india", f"{slug}-india"])
        for variant in variants:
            if variant not in seen:
                seen.add(variant)
                expanded.append((variant, _display_name(variant)))

    return expanded


def _board_url(provider: str, slug: str) -> str:
    if provider == "greenhouse":
        return f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs"
    if provider == "lever":
        return f"https://api.lever.co/v0/postings/{slug}?mode=json"
    if provider == "ashby":
        return f"https://api.ashbyhq.com/posting-api/job-board/{slug}"
    if provider == "smartrecruiters":
        return f"https://api.smartrecruiters.com/v1/companies/{slug}/postings?limit=100"
    if provider == "workable":
        return f"https://apply.workable.com/api/v1/widget/accounts/{slug}"
    raise ValueError(f"Unsupported provider: {provider}")


def _extract_job_locations(provider: str, payload: object) -> List[str]:
    if provider == "greenhouse" and isinstance(payload, dict):
        items = payload.get("jobs", []) or []
        return [
            str(((item.get("location") or {}).get("name") or ""))
            for item in items
            if isinstance(item, dict)
        ]
    if provider == "lever" and isinstance(payload, list):
        return [
            str(((item.get("categories") or {}).get("location") or ""))
            for item in payload
            if isinstance(item, dict)
        ]
    if provider == "ashby" and isinstance(payload, dict):
        items = payload.get("jobs", []) or []
        return [
            str(item.get("location") or "")
            for item in items
            if isinstance(item, dict)
        ]
    if provider == "smartrecruiters" and isinstance(payload, dict):
        items = payload.get("content", []) or []
        locs = []
        for item in items:
            if not isinstance(item, dict):
                continue
            loc = item.get("location") or {}
            locs.append(", ".join(str(loc.get(k) or "").strip() for k in ("city", "region", "country") if loc.get(k)))
        return locs
    if provider == "workable" and isinstance(payload, dict):
        items = payload.get("jobs", []) or []
        locs = []
        for item in items:
            if not isinstance(item, dict):
                continue
            locs.append(", ".join(str(item.get(k) or "").strip() for k in ("city", "state", "country") if item.get(k)))
        return locs
    return []


async def probe_single_board(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    provider: str,
    slug: str,
    company_name: str,
) -> ProbeResult:
    url = _board_url(provider, slug)
    async with sem:
        try:
            resp = await client.get(url)
            if resp.status_code != 200:
                return ProbeResult(provider, slug, company_name, resp.status_code, 0, 0, False)
            payload = resp.json()
            locations = _extract_job_locations(provider, payload)
            total = len(locations)
            if total == 0:
                return ProbeResult(provider, slug, company_name, 200, 0, 0, False)
            india_count = sum(
                1 for loc in locations if normalize_location(loc, source=provider).is_india_job
            )
            return ProbeResult(provider, slug, company_name, 200, total, india_count, True)
        except Exception:
            return ProbeResult(provider, slug, company_name, None, 0, 0, False)


def render_config_companies(seeds: Sequence[CompanySeed]) -> str:
    lines = [
        "from dataclasses import dataclass",
        "import json",
        "import os",
        "from typing import List",
        "",
        "from app.config.settings import settings",
        "",
        "",
        "@dataclass(frozen=True)",
        "class CompanySeed:",
        "    provider: str  # greenhouse | lever | ashby",
        "    slug: str",
        "    company_name: str",
        "    india_focus: bool = False",
        "",
        "",
        "# Verified India-centric and global tech companies with strong Indian engineering hubs.",
        "INDIA_TECH_COMPANIES: List[CompanySeed] = [",
    ]

    for provider in PROVIDERS:
        group = sorted(
            [s for s in seeds if s.provider == provider],
            key=lambda s: s.slug.lower(),
        )
        if not group:
            continue
        lines.append(f"    # {provider.capitalize()}")
        for seed in group:
            lines.append(
                f'    CompanySeed("{seed.provider}", "{seed.slug}", "{seed.company_name}", india_focus={seed.india_focus}),'
            )

    lines.extend([
        "]",
        "",
        "",
        "def get_company_seeds() -> List[CompanySeed]:",
        '    """Return built-in company seeds merged with optional EXTRA_ATS_COMPANIES_JSON env overrides."""',
        "    seeds = list(INDIA_TECH_COMPANIES)",
        '    raw_extra = settings.EXTRA_ATS_COMPANIES_JSON or os.getenv("EXTRA_ATS_COMPANIES_JSON")',
        "    if not raw_extra:",
        "        return seeds",
        "",
        "    try:",
        "        parsed = json.loads(raw_extra)",
        "        if isinstance(parsed, list):",
        "            seen = {(s.provider, s.slug) for s in seeds}",
        "            for item in parsed:",
        "                if not isinstance(item, dict):",
        "                    continue",
        '                prov = str(item.get("provider", "")).strip().lower()',
        '                slug = str(item.get("slug", "")).strip()',
        '                name = str(item.get("company_name") or slug).strip()',
        '                if prov in {"greenhouse", "lever", "ashby", "smartrecruiters", "workable"} and slug and (prov, slug) not in seen:',
        "                    seen.add((prov, slug))",
        "                    seeds.append(",
        "                        CompanySeed(",
        "                            provider=prov,",
        "                            slug=slug,",
        "                            company_name=name,",
        '                            india_focus=bool(item.get("india_focus", False)),',
        "                        )",
        "                    )",
        "    except Exception:",
        "        pass",
        "    return seeds",
        "",
    ])
    return "\n".join(lines)


async def run_probe_and_merge() -> None:
    existing_seeds = list(INDIA_TECH_COMPANIES)
    existing_map: Dict[Tuple[str, str], CompanySeed] = {
        (s.provider, s.slug.lower()): s for s in existing_seeds
    }

    candidates = expand_candidate_slugs()
    sem = asyncio.Semaphore(10)

    probe_providers = ("smartrecruiters", "workable")
    probe_targets: List[Tuple[str, str, str]] = []
    for slug, display_name in candidates:
        for provider in probe_providers:
            if (provider, slug.lower()) not in existing_map:
                probe_targets.append((provider, slug, display_name))

    logger.info(
        "Preserving %d existing slugs; probing %d new (provider, slug) combinations...",
        len(existing_map),
        len(probe_targets),
    )

    async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
        results = await asyncio.gather(
            *(
                probe_single_board(client, sem, provider, slug, name)
                for provider, slug, name in probe_targets
            )
        )

    valid_new: List[ProbeResult] = [r for r in results if r.valid]
    invalid_or_empty: List[ProbeResult] = [r for r in results if not r.valid]

    merged_map: Dict[Tuple[str, str], CompanySeed] = dict(existing_map)
    for res in valid_new:
        key = (res.provider, res.slug.lower())
        if key not in merged_map:
            india_focus = res.india_jobs > 0 or res.slug.endswith("india")
            merged_map[key] = CompanySeed(
                provider=res.provider,
                slug=res.slug,
                company_name=res.company_name,
                india_focus=india_focus,
            )

    config_path = Path(__file__).resolve().parents[1] / "app" / "ingestion" / "config_companies.py"
    config_path.write_text(render_config_companies(list(merged_map.values())), encoding="utf-8")

    logger.info("=== ATS Slug Probe Summary ===")
    logger.info("Existing slugs preserved: %d", len(existing_map))
    logger.info("New valid slugs added: %d", len(valid_new))
    for res in sorted(valid_new, key=lambda r: (r.provider, r.slug)):
        logger.info(
            "  + [%s] %s (%s): %d total jobs (%d India jobs)",
            res.provider,
            res.slug,
            res.company_name,
            res.total_jobs,
            res.india_jobs,
        )

    not_found_404 = sum(1 for r in invalid_or_empty if r.status_code == 404)
    zero_jobs = sum(1 for r in invalid_or_empty if r.status_code == 200 and r.total_jobs == 0)
    other_err = len(invalid_or_empty) - not_found_404 - zero_jobs
    logger.info(
        "Skipped probes: %d total (%d HTTP 404, %d HTTP 200 with 0 jobs, %d other/timeout)",
        len(invalid_or_empty),
        not_found_404,
        zero_jobs,
        other_err,
    )
    logger.info("Total merged company seeds in config_companies.py: %d", len(merged_map))


if __name__ == "__main__":
    asyncio.run(run_probe_and_merge())
