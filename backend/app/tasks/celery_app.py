import os
from celery import Celery
from dotenv import load_dotenv

load_dotenv()

redis_url = os.getenv("REDIS_URL", "redis://localhost:6379/0")

celery_app = Celery(
    "intelliresume_worker",
    broker=redis_url,
    backend=redis_url,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "sync-all-job-sources-every-6-hours": {
            "task": "app.worker.job_sync_tasks.sync_all_job_sources",
            "schedule": 6 * 60 * 60,
        }
    },
)

import app.tasks.workers  # noqa: E402, F401
import app.worker.job_sync_tasks  # noqa: E402, F401
