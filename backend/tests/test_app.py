from app import create_app


def test_serves_the_built_frontend_when_configured(tmp_path):
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<h1>PhysioCare</h1>", encoding="utf-8")
    (tmp_path / "assets" / "app.js").write_text("console.log('ok')", encoding="utf-8")
    app = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite://", "FRONTEND_DIST": str(tmp_path)})
    client = app.test_client()
    assert b"PhysioCare" in client.get("/").data
    assert client.get("/assets/app.js").status_code == 200
    assert client.get("/patients").get_json() == {"patients": []}


def test_api_only_without_frontend():
    client = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite://"}).test_client()
    assert client.get("/").status_code == 404
