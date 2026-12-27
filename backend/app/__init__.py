import json
import logging
import sys
import time
import uuid
from datetime import datetime, timezone

from flask import Flask, g, jsonify, request
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from werkzeug.exceptions import HTTPException

from app.extensions import cors, db, jwt
from app.models import User
from app.routes import register_blueprints
from config import Config


def _error_response(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


def create_app(config_object: type[Config] = Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_object)

    db.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": "*"}})
    jwt.init_app(app)
    register_blueprints(app)

    @jwt.user_lookup_loader
    def load_active_user(_jwt_header, jwt_data):
        raw_identity = jwt_data.get("sub")
        if raw_identity is None:
            return None
        try:
            user_id = int(raw_identity)
        except (TypeError, ValueError):
            return None
        user = db.session.get(User, user_id)
        if user is None or not user.is_active:
            return None
        return user

    @jwt.user_lookup_error_loader
    def handle_user_lookup_error(_jwt_header, _jwt_data):
        return _error_response(
            "UNAUTHORIZED", "Account is inactive or no longer exists.", 401
        )

    @jwt.unauthorized_loader
    def handle_missing_token(reason: str):
        return _error_response("UNAUTHORIZED", reason, 401)

    @jwt.invalid_token_loader
    def handle_invalid_token(reason: str):
        return _error_response("UNAUTHORIZED", reason, 401)

    @jwt.expired_token_loader
    def handle_expired_token(_jwt_header, _jwt_payload):
        return _error_response("UNAUTHORIZED", "Authentication token has expired.", 401)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"}), 200

    @app.errorhandler(ValidationError)
    def handle_validation_error(err: ValidationError):
        return _error_response("VALIDATION_ERROR", str(err.errors()), 400)

    @app.errorhandler(IntegrityError)
    def handle_integrity_error(_err: IntegrityError):
        db.session.rollback()
        return _error_response("CONFLICT", "Database constraint violation.", 409)

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        code = err.name.upper().replace(" ", "_")
        return _error_response(code, err.description or err.name, err.code or 500)

    @app.errorhandler(Exception)
    def handle_unexpected_error(_err: Exception):
        db.session.rollback()
        return _error_response(
            "INTERNAL_SERVER_ERROR", "An unexpected server error occurred.", 500
        )

    access_logger = logging.getLogger("smartlms.access")
    if not access_logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(logging.Formatter("%(message)s"))
        access_logger.addHandler(handler)
    access_logger.setLevel(logging.INFO)
    access_logger.propagate = False

    @app.before_request
    def _attach_request_id():
        rid = (request.headers.get("X-Request-Id") or "").strip()[:64]
        if not rid or not all(c.isalnum() or c in "-_" for c in rid):
            rid = uuid.uuid4().hex
        g.request_id = rid
        g._start_perf = time.perf_counter()

    @app.after_request
    def _log_request(response):
        try:
            rid = getattr(g, "request_id", uuid.uuid4().hex)
            start_perf = getattr(g, "_start_perf", time.perf_counter())
            dur_ms = max(0, int((time.perf_counter() - start_perf) * 1000))
            user_id = None
            try:
                from flask_jwt_extended import get_jwt_identity

                user_id = get_jwt_identity()
            except Exception:
                user_id = None
            access_logger.info(
                json.dumps(
                    {
                        "ts": datetime.now(timezone.utc).isoformat(
                            timespec="milliseconds"
                        ),
                        "request_id": rid,
                        "method": request.method,
                        "path": request.path,
                        "status": response.status_code,
                        "duration_ms": dur_ms,
                        "user_id": user_id,
                    }
                )
            )
            response.headers["X-Request-Id"] = rid
        except Exception:
            pass
        return response

    return app
