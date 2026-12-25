from flask import Flask, jsonify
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

    return app
