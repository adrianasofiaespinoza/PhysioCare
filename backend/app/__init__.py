"""PhysioCare API: Flask application factory."""

from __future__ import annotations

import os
from pathlib import Path

from flask import Flask, send_from_directory
from flask_cors import CORS

from .extensions import db
from .routes import BLUEPRINTS

DEFAULT_DATABASE_URL = "sqlite:///physiocare.db"


def create_app(config: dict | None = None) -> Flask:
    """Create the app.

    Configuration (environment variables):
    - DATABASE_URL: SQLAlchemy URL (default: a local SQLite file). For MySQL use
      ``mysql+pymysql://user:password@host:3306/PhysioCare``.
    - FRONTEND_DIST: folder with the built frontend. If it exists, the app also serves
      the web interface at ``/`` (used by the single-service Docker deployment).
    """
    app = Flask(__name__)
    app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)
    app.config["FRONTEND_DIST"] = os.environ.get("FRONTEND_DIST", "")
    if config:
        app.config.update(config)

    CORS(app)
    db.init_app(app)
    for blueprint in BLUEPRINTS:
        app.register_blueprint(blueprint)

    with app.app_context():
        db.create_all()

    _serve_frontend(app)
    return app


def _serve_frontend(app: Flask) -> None:
    dist = Path(app.config["FRONTEND_DIST"]) if app.config["FRONTEND_DIST"] else None
    if dist is None or not (dist / "index.html").is_file():
        return

    @app.get("/")
    def index():
        return send_from_directory(dist, "index.html")

    @app.get("/assets/<path:filename>")
    def assets(filename):
        return send_from_directory(dist / "assets", filename, max_age=31536000)
