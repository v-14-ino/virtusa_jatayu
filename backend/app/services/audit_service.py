import json
from typing import Any

from app.extensions import db
from app.models import AuditLog


def log_action(
    actor_user_id: int | None,
    action: str,
    entity_type: str,
    entity_id: int | None = None,
    details: str | dict[str, Any] | None = None,
) -> AuditLog:
    details_text: str | None
    if details is None:
        details_text = None
    elif isinstance(details, str):
        details_text = details
    else:
        details_text = json.dumps(details, default=str)

    entry = AuditLog(
        actor_user_id=actor_user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details_text,
    )
    db.session.add(entry)
    return entry
