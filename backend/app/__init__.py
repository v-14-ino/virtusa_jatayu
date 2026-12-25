from flask import Flask, jsonify
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from werkzeug.exceptions import HTTPException

from app.extensions import cors, db
from app.routes import register_blueprints
from config import Config


def _error_response(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


def create_app(config_object: type[Config] = Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_object)

    db.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": "*"}})
    register_blueprints(app)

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
