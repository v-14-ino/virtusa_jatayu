from flask import Flask

from app.routes.admin import admin_bp
from app.routes.ai import ai_bp
from app.routes.auth import auth_bp
from app.routes.catalog import catalog_bp
from app.routes.learners import learners_bp
from app.routes.learning import learning_bp
from app.routes.quiz import quiz_bp
from app.routes.roadmap import roadmap_bp
from app.routes.trainer import trainer_bp


def register_blueprints(app: Flask) -> None:
    app.register_blueprint(auth_bp)
    app.register_blueprint(catalog_bp)
    app.register_blueprint(learners_bp)
    app.register_blueprint(learning_bp)
    app.register_blueprint(roadmap_bp)
    app.register_blueprint(trainer_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(ai_bp)
    app.register_blueprint(quiz_bp)
