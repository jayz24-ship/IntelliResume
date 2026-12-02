from dataclasses import dataclass
import json
import os
from typing import List

from app.config.settings import settings


@dataclass(frozen=True)
class CompanySeed:
    provider: str  # greenhouse | lever | ashby
    slug: str
    company_name: str
    india_focus: bool = False


# Verified India-centric and global tech companies with strong Indian engineering hubs.
INDIA_TECH_COMPANIES: List[CompanySeed] = [
    # Greenhouse — India-first & major India engineering hubs
    CompanySeed("greenhouse", "groww", "Groww", india_focus=True),
    CompanySeed("greenhouse", "druva", "Druva", india_focus=True),
    CompanySeed("greenhouse", "rubrik", "Rubrik", india_focus=True),
    CompanySeed("greenhouse", "zscaler", "Zscaler", india_focus=True),
    CompanySeed("greenhouse", "databricks", "Databricks", india_focus=True),
    CompanySeed("greenhouse", "stripe", "Stripe", india_focus=True),
    CompanySeed("greenhouse", "mongodb", "MongoDB", india_focus=True),
    CompanySeed("greenhouse", "elastic", "Elastic", india_focus=True),
    CompanySeed("greenhouse", "coinbase", "Coinbase", india_focus=True),
    # Lever — India startups & global engineering centers
    CompanySeed("lever", "meesho", "Meesho", india_focus=True),
    CompanySeed("lever", "spotify", "Spotify", india_focus=False),
    CompanySeed("lever", "palantir", "Palantir", india_focus=False),
    # Ashby — Indian AI/SaaS startups & global AI companies
    CompanySeed("ashby", "sarvam", "Sarvam AI", india_focus=True),
    CompanySeed("ashby", "atlan", "Atlan", india_focus=True),
    CompanySeed("ashby", "ashby", "Ashby", india_focus=False),
    CompanySeed("ashby", "linear", "Linear", india_focus=False),
    CompanySeed("ashby", "cohere", "Cohere", india_focus=False),
    CompanySeed("ashby", "perplexity", "Perplexity", india_focus=False),
    CompanySeed("ashby", "replit", "Replit", india_focus=False),
    CompanySeed("ashby", "elevenlabs", "ElevenLabs", india_focus=False),
    CompanySeed("ashby", "supabase", "Supabase", india_focus=False),
    CompanySeed("ashby", "ramp", "Ramp", india_focus=False),
]


def get_company_seeds() -> List[CompanySeed]:
    """Return built-in company seeds merged with optional EXTRA_ATS_COMPANIES_JSON env overrides."""
    seeds = list(INDIA_TECH_COMPANIES)
    raw_extra = settings.EXTRA_ATS_COMPANIES_JSON or os.getenv("EXTRA_ATS_COMPANIES_JSON")
    if not raw_extra:
        return seeds

    try:
        parsed = json.loads(raw_extra)
        if isinstance(parsed, list):
            seen = {(s.provider, s.slug) for s in seeds}
            for item in parsed:
                if not isinstance(item, dict):
                    continue
                prov = str(item.get("provider", "")).strip().lower()
                slug = str(item.get("slug", "")).strip()
                name = str(item.get("company_name") or slug).strip()
                if prov in {"greenhouse", "lever", "ashby"} and slug and (prov, slug) not in seen:
                    seen.add((prov, slug))
                    seeds.append(
                        CompanySeed(
                            provider=prov,
                            slug=slug,
                            company_name=name,
                            india_focus=bool(item.get("india_focus", False)),
                        )
                    )
    except Exception:
        pass
    return seeds
