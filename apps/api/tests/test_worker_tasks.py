from __future__ import annotations

from app.workers.celery_app import celery_app


def test_worker_registers_every_task_used_by_the_api() -> None:
    """El worker no importa `app.main`; `include` debe registrar todas las tareas."""
    celery_app.loader.import_default_modules()
    registered = set(celery_app.tasks)

    assert {
        "documents.extract",
        "automation.execute_run",
        "agents.resume_workflow",
        "agents.purge_old_events",
        "integrations.deliver_webhook",
        "integrations.process_webhook_event",
    } <= registered
