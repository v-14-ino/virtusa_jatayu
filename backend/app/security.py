from functools import wraps
from typing import Any, Callable

from flask import jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

from app.extensions import db
from app.models import User


def _json_error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


def get_active_current_user() -> User | None:
    raw_id = get_jwt_identity()
    if raw_id is None:
        return None
    try:
        user_id = int(raw_id)
    except (TypeError, ValueError):
        return None
    user = db.session.get(User, user_id)
    if user is None or not user.is_active:
        return None
    return user


def roles_required(*allowed_roles: str) -> Callable[..., Any]:
    def decorator(fn: Callable[..., Any]) -> Callable[..., Any]:
        @wraps(fn)
        def wrapper(*args: Any, **kwargs: Any):
            verify_jwt_in_request()
            user = get_active_current_user()
            if user is None:
                return _json_error(
                    "UNAUTHORIZED",
                    "Account is inactive or no longer exists.",
                    401,
                )
            if allowed_roles and user.role not in allowed_roles:
                return _json_error(
                    "FORBIDDEN",
                    "Insufficient permissions for this action.",
                    403,
                )
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def trainer_only(fn: Callable[..., Any]) -> Callable[..., Any]:
    return roles_required("trainer")(fn)


def admin_only(fn: Callable[..., Any]) -> Callable[..., Any]:
    return roles_required("admin")(fn)


def learner_or_staff(fn: Callable[..., Any]) -> Callable[..., Any]:
    return roles_required("learner", "trainer", "admin")(fn)
