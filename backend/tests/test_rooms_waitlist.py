from tests.conftest import PATIENT, make_appointment


def test_rooms_crud(client):
    created = client.post("/room", json={"name": "Room 1"})
    assert created.status_code == 201
    assert created.get_json() == {"room_id": 1, "name": "Room 1", "active": True}
    assert client.put("/room/1", json={"active": False}).status_code == 200
    assert client.get("/rooms").get_json()["rooms"][0]["active"] is False
    assert client.post("/room", json={"name": ""}).status_code == 400


def test_a_room_cannot_be_booked_twice_at_the_same_time(client, people):
    client.post("/room", json={"name": "Room 1"})
    first = make_appointment(client, people, room_id=1)
    assert first.status_code == 201
    assert first.get_json()["room_id"] == 1
    clash = make_appointment(client, people, room_id=1)
    assert clash.status_code == 409
    assert make_appointment(client, people, room_id=1, app_time="11:00:00").status_code == 201
    # Moving the second appointment onto the first one's slot is rejected too.
    assert client.put("/appointment/2", json={"app_time": "10:00:00"}).status_code == 409
    assert client.put("/appointment/1", json={"notes": "Same slot, same appointment"}).status_code == 200


def test_deleting_a_room_keeps_its_appointments(client, people):
    client.post("/room", json={"name": "Room 1"})
    make_appointment(client, people, room_id=1)
    assert client.delete("/room/1").status_code == 200
    assert client.get("/appointments").get_json()["appointments"][0]["room_id"] is None


def test_waitlist_is_ordered_by_priority(client, people):
    second = client.post("/patient", json={**PATIENT, "first_name": "María"}).get_json()
    client.post("/waitlist", json={"patient_id": people["patient_id"], "reason": "Back pain", "priority": "low"})
    added = client.post("/waitlist", json={"patient_id": second["patient_id"], "reason": "Knee", "priority": "high"})
    assert added.status_code == 201
    assert added.get_json()["created_on"]
    waitlist = client.get("/waitlist").get_json()["waitlist"]
    assert [e["patient_name"] for e in waitlist] == ["María Vega", "Carlos Vega"]


def test_waitlist_rejects_unknown_priority(client, people):
    response = client.post("/waitlist", json={"patient_id": people["patient_id"], "reason": "X", "priority": "urgent"})
    assert response.status_code == 400


def test_deleting_a_patient_removes_them_from_the_waitlist(client, people):
    client.post("/waitlist", json={"patient_id": people["patient_id"], "reason": "Back pain", "priority": "low"})
    client.delete(f"/patient/{people['patient_id']}")
    assert client.get("/waitlist").get_json() == {"waitlist": []}
