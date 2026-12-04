"""End-to-end API integration tests for the Student Management System."""

import os
import uuid
import httpx

BASE_URL = os.getenv("API_BASE_URL", "http://localhost:8000").rstrip("/")


def make_student(suffix: str, **overrides):
    data = {
        "id": f"T{suffix[:8]}",
        "name": "Alice Johnson",
        "age": 21,
        "email": f"alice.{suffix}@example.com",
        "course": "Computer Science",
        "marks": 92.5,
    }
    data.update(overrides)
    return data


def run_all_tests():
    run_id = uuid.uuid4().hex[:6].upper()
    created_ids = []

    with httpx.Client(base_url=BASE_URL, timeout=15.0) as client:
        # 1. Health & root
        r = client.get("/")
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "ok"

        r = client.get("/health")
        assert r.status_code == 200, r.text
        assert r.json() == {"status": "healthy", "database": "connected"}

        # 2. CORS preflight for GitHub Pages origin
        r = client.options(
            "/students",
            headers={
                "Origin": "https://kurupashwin482-web.github.io",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert r.status_code == 200, r.text
        assert r.headers.get("access-control-allow-origin") == "https://kurupashwin482-web.github.io"

        # 3. Create students (POST /students)
        s1 = make_student(f"{run_id}1", name="alice johnson", age=21, course="Computer Science", marks=94.0)
        s2 = make_student(f"{run_id}2", name="bob smith", age=23, course="Mathematics", marks=78.5)
        s3 = make_student(f"{run_id}3", name="charlie brown", age=19, course="Computer Science", marks=55.0)

        for payload in (s1, s2, s3):
            res = client.post("/students", json=payload)
            assert res.status_code == 201, f"Failed creating {payload}: {res.text}"
            body = res.json()
            created_ids.append(body["id"])
            assert body["name"] == payload["name"].title()
            assert body["grade"] in {"A", "B", "C", "D", "F"}

        try:
            # 4. Duplicate ID & Duplicate Email handling
            dup_id = dict(s1, email=f"other.{run_id}@example.com")
            r = client.post("/students", json=dup_id)
            assert r.status_code == 400, r.text
            assert "ID already exists" in r.json()["detail"]

            dup_email = make_student(f"{run_id}4", email=s1["email"])
            r = client.post("/students", json=dup_email)
            assert r.status_code == 400, r.text
            assert "email already exists" in r.json()["detail"]

            # 5. Invalid inputs (422)
            bad_name = make_student(f"{run_id}5", name="A1ice!")
            assert client.post("/students", json=bad_name).status_code == 422

            bad_age = make_student(f"{run_id}6", age=150)
            assert client.post("/students", json=bad_age).status_code == 422

            bad_marks = make_student(f"{run_id}7", marks=-5)
            assert client.post("/students", json=bad_marks).status_code == 422

            bad_email = make_student(f"{run_id}8", email="not-an-email")
            assert client.post("/students", json=bad_email).status_code == 422

            # 6. GET /students/{student_id}
            r = client.get(f"/students/{s1['id']}")
            assert r.status_code == 200, r.text
            assert r.json()["grade"] == "A"

            r = client.get("/students/NONEXISTENT")
            assert r.status_code == 404

            # 7. GET /students (no params, search, filter, sort, pagination)
            r = client.get("/students")
            assert r.status_code == 200, r.text
            data = r.json()
            assert "students" in data and "total" in data

            # Search by name / email / id / course
            r = client.get("/students", params={"search": s2["email"]})
            assert r.status_code == 200
            assert any(st["id"] == s2["id"] for st in r.json()["students"])

            # Filter by course (case-insensitive)
            r = client.get("/students", params={"course": "computer science"})
            assert r.status_code == 200
            for st in r.json()["students"]:
                assert st["course"].lower() == "computer science"

            # Sort by marks desc
            r = client.get("/students", params={"sort_by": "marks", "sort_order": "desc", "limit": 50})
            assert r.status_code == 200
            marks_list = [st["marks"] for st in r.json()["students"]]
            assert marks_list == sorted(marks_list, reverse=True)

            # Invalid sort_by / sort_order
            assert client.get("/students", params={"sort_by": "invalid"}).status_code == 400
            assert client.get("/students", params={"sort_order": "sideways"}).status_code == 400

            # Pagination
            r = client.get("/students", params={"page": 1, "limit": 2})
            assert r.status_code == 200
            assert len(r.json()["students"]) <= 2

            # 8. PUT /UpdateStudent/{student_id}
            r = client.put(f"/UpdateStudent/{s2['id']}", json={"marks": 88.0, "name": "robert smith"})
            assert r.status_code == 200, r.text
            updated = r.json()
            assert updated["marks"] == 88.0
            assert updated["name"] == "Robert Smith"
            assert updated["grade"] == "B"

            # Duplicate email on update
            r = client.put(f"/UpdateStudent/{s2['id']}", json={"email": s1["email"]})
            assert r.status_code == 400

            # Not found on update
            r = client.put("/UpdateStudent/UNKNOWN99", json={"marks": 75})
            assert r.status_code == 404

            # 9. GET /students/stats
            r = client.get("/students/stats")
            assert r.status_code == 200, r.text
            stats = r.json()
            assert stats["total_students"] >= 3
            assert stats["highest_marks"] >= 94.0
            assert stats["lowest_marks"] <= 55.0
            assert stats["total_courses"] >= 2
            assert sum(stats["grade_distribution"].values()) == stats["total_students"]

        finally:
            # 10. DELETE /students/{student_id} cleanup
            for sid in created_ids:
                r = client.delete(f"/students/{sid}")
                assert r.status_code == 200, f"Cleanup delete failed for {sid}: {r.text}"
            assert client.delete(f"/students/{s1['id']}").status_code == 404

    print("ALL BACKEND INTEGRATION TESTS PASSED!")


if __name__ == "__main__":
    run_all_tests()
