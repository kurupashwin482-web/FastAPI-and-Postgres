import os
from contextlib import asynccontextmanager
from datetime import datetime
from math import ceil

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Path, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator
from sqlalchemy import Column, DateTime, Float, Integer, String, case, create_engine, func, or_, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, declarative_base, sessionmaker

load_dotenv()


def normalize_database_url(raw_url: str | None) -> str:
    """Normalize PostgreSQL URLs for SQLAlchemy with the psycopg v3 driver."""
    if not raw_url or not raw_url.strip():
        raise RuntimeError("DATABASE_URL environment variable is not set.")
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


DATABASE_URL = normalize_database_url(os.getenv("DATABASE_URL"))

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=300,
    # Disable server-side prepared statements so PgBouncer / Neon connection pooling works cleanly
    connect_args={"prepare_threshold": None},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class StudentDB(Base):
    __tablename__ = "student_records"

    id = Column(String(10), primary_key=True)
    name = Column(String(50), nullable=False)
    age = Column(Integer, nullable=False)
    course = Column(String(100), nullable=False)
    marks = Column(Float, nullable=False)
    email = Column(String(100), nullable=False, unique=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


def init_db() -> None:
    """Verify DB connectivity, create tables, and safely add new columns if missing."""
    with engine.connect() as connection:
        result = connection.execute(text("SELECT version();"))
        version = result.fetchone()
        if version:
            print(f"PostgreSQL version: {version[0]}")

    Base.metadata.create_all(bind=engine)
    # Safe additive migration for existing student_records tables lacking created_at
    with engine.begin() as connection:
        connection.execute(
            text(
                "ALTER TABLE student_records "
                "ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();"
            )
        )
    print("Database initialized successfully.")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


class StudentsCreate(BaseModel):
    id: str = Field(
        ...,
        min_length=1,
        max_length=10,
        description="This field is used to store the ID of the student",
        examples=["S001"],
    )
    name: str = Field(
        ...,
        min_length=2,
        max_length=50,
        description="This field is used to store the name of the student",
        examples=["John Doe"],
    )
    age: int = Field(
        ...,
        ge=0,
        le=100,
        description="This field is used to store the age of the student",
        examples=[20],
    )
    email: EmailStr = Field(
        ...,
        description="This field is used to store the email of the student",
        examples=["john.doe@example.com"],
    )
    course: str = Field(
        ...,
        min_length=2,
        max_length=100,
        description="This field is used to store the course of the student",
        examples=["Math"],
    )
    marks: float = Field(
        ...,
        ge=0,
        le=100,
        description="This field is used to store the marks of the student",
        examples=[85.5],
    )

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Student ID cannot be empty")
        if len(cleaned) > 10:
            raise ValueError("Student ID must be at most 10 characters")
        return cleaned

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters long")
        if not cleaned.replace(" ", "").isalpha():
            raise ValueError("Name must contain only alphabetic characters and spaces")
        return cleaned.title()

    @field_validator("course")
    @classmethod
    def validate_course(cls, value: str) -> str:
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Course must be at least 2 characters long")
        return cleaned


class StudentUpdate(BaseModel):
    name: str | None = Field(
        None,
        min_length=2,
        max_length=50,
        description="This field is used to store the name of the student",
        examples=["John Doe"],
    )
    age: int | None = Field(
        None,
        ge=0,
        le=100,
        description="This field is used to store the age of the student",
        examples=[20],
    )
    email: EmailStr | None = Field(
        None,
        description="This field is used to store the email of the student",
        examples=["john.doe@example.com"],
    )
    course: str | None = Field(
        None,
        min_length=2,
        max_length=100,
        description="This field is used to store the course of the student",
        examples=["Math"],
    )
    marks: float | None = Field(
        None,
        ge=0,
        le=100,
        description="This field is used to store the marks of the student",
        examples=[85.5],
    )

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters long")
        if not cleaned.replace(" ", "").isalpha():
            raise ValueError("Name must contain only alphabetic characters and spaces")
        return cleaned.title()

    @field_validator("course")
    @classmethod
    def validate_course(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Course must be at least 2 characters long")
        return cleaned


class StudentResponse(StudentsCreate):
    model_config = ConfigDict(from_attributes=True)
    created_at: datetime | None = None

    @computed_field
    @property
    def grade(self) -> str:
        if self.marks >= 90:
            return "A"
        if self.marks >= 80:
            return "B"
        if self.marks >= 70:
            return "C"
        if self.marks >= 60:
            return "D"
        return "F"


class StudentListResponse(BaseModel):
    students: list[StudentResponse]
    total: int
    page: int
    limit: int
    total_pages: int


class CourseSummary(BaseModel):
    course: str
    count: int
    average_marks: float


class StudentStatsResponse(BaseModel):
    total_students: int
    average_marks: float
    highest_marks: float
    lowest_marks: float
    total_courses: int
    courses: list[CourseSummary]
    grade_distribution: dict[str, int]
    recent_students: list[StudentResponse]


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _get_allowed_origins() -> list[str]:
    default_origins = [
        "https://kurupashwin482-web.github.io",
        "http://localhost:3000",
        "http://localhost:5500",
        "http://localhost:8000",
        "http://localhost:8080",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5500",
        "http://127.0.0.1:8000",
        "http://127.0.0.1:8080",
    ]
    env_origins = os.getenv("ALLOWED_ORIGINS", "")
    if not env_origins.strip():
        return default_origins
    parsed = [origin.strip().rstrip("/") for origin in env_origins.split(",") if origin.strip()]
    return list(dict.fromkeys(parsed + default_origins))


app = FastAPI(
    title="Student Management System API",
    description="REST API for managing student records, course analytics, and academic performance.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_allowed_origins(),
    allow_origin_regex=r"https://.*\.github\.io",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["Health"])
def root():
    return {
        "status": "ok",
        "service": "Student Management System API",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {"status": "healthy", "database": "connected"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Database unavailable: {exc}") from exc


@app.get("/students/stats", response_model=StudentStatsResponse, tags=["Get Route"])
def get_student_stats(db: Session = Depends(get_db)):
    aggregates = db.query(
        func.count(StudentDB.id).label("total_students"),
        func.avg(StudentDB.marks).label("average_marks"),
        func.max(StudentDB.marks).label("highest_marks"),
        func.min(StudentDB.marks).label("lowest_marks"),
    ).one()

    total_students = int(aggregates.total_students or 0)
    average_marks = round(float(aggregates.average_marks), 2) if aggregates.average_marks is not None else 0.0
    highest_marks = round(float(aggregates.highest_marks), 2) if aggregates.highest_marks is not None else 0.0
    lowest_marks = round(float(aggregates.lowest_marks), 2) if aggregates.lowest_marks is not None else 0.0

    # Group courses case-insensitively while picking a canonical label
    course_rows = (
        db.query(
            func.min(StudentDB.course).label("course"),
            func.count(StudentDB.id).label("count"),
            func.avg(StudentDB.marks).label("average_marks"),
        )
        .group_by(func.lower(StudentDB.course))
        .order_by(func.count(StudentDB.id).desc(), func.min(StudentDB.course).asc())
        .all()
    )

    courses = [
        CourseSummary(
            course=row.course,
            count=int(row.count),
            average_marks=round(float(row.average_marks), 2) if row.average_marks is not None else 0.0,
        )
        for row in course_rows
    ]

    grade_row = db.query(
        func.coalesce(func.sum(case((StudentDB.marks >= 90, 1), else_=0)), 0).label("A"),
        func.coalesce(func.sum(case(((StudentDB.marks >= 80) & (StudentDB.marks < 90), 1), else_=0)), 0).label("B"),
        func.coalesce(func.sum(case(((StudentDB.marks >= 70) & (StudentDB.marks < 80), 1), else_=0)), 0).label("C"),
        func.coalesce(func.sum(case(((StudentDB.marks >= 60) & (StudentDB.marks < 70), 1), else_=0)), 0).label("D"),
        func.coalesce(func.sum(case((StudentDB.marks < 60, 1), else_=0)), 0).label("F"),
    ).one()

    grade_distribution = {
        "A": int(grade_row.A or 0),
        "B": int(grade_row.B or 0),
        "C": int(grade_row.C or 0),
        "D": int(grade_row.D or 0),
        "F": int(grade_row.F or 0),
    }

    recent_students = (
        db.query(StudentDB)
        .order_by(StudentDB.created_at.desc(), StudentDB.id.desc())
        .limit(5)
        .all()
    )

    return StudentStatsResponse(
        total_students=total_students,
        average_marks=average_marks,
        highest_marks=highest_marks,
        lowest_marks=lowest_marks,
        total_courses=len(courses),
        courses=courses,
        grade_distribution=grade_distribution,
        recent_students=recent_students,
    )


@app.get("/students/{student_id}", response_model=StudentResponse, tags=["Get Route"])
def get_student(
    student_id: str = Path(..., description="The ID of the student to retrieve", examples=["S001"]),
    db: Session = Depends(get_db),
):
    student = db.get(StudentDB, student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


@app.post("/students", response_model=StudentResponse, status_code=201, tags=["Post Route"])
def create_student(
    student: StudentsCreate,
    db: Session = Depends(get_db),
):
    if db.get(StudentDB, student.id):
        raise HTTPException(status_code=400, detail="Student with this ID already exists")

    new_student = StudentDB(**student.model_dump())
    db.add(new_student)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Student with this email already exists")

    db.refresh(new_student)
    return new_student


@app.put("/UpdateStudent/{student_id}", response_model=StudentResponse, tags=["Put Route"])
def update_student(
    student: StudentUpdate,
    student_id: str = Path(..., description="The ID of the student to update", examples=["S001"]),
    db: Session = Depends(get_db),
):
    student_update = db.get(StudentDB, student_id)
    if student_update is None:
        raise HTTPException(status_code=404, detail="Student not found")

    changes = {
        key: value
        for key, value in student.model_dump(exclude_unset=True).items()
        if value is not None
    }

    for key, value in changes.items():
        setattr(student_update, key, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Student with this email already exists")

    db.refresh(student_update)
    return student_update


@app.delete("/students/{student_id}", response_model=dict, tags=["Delete Route"])
def delete_student(
    student_id: str,
    db: Session = Depends(get_db),
):
    student = db.get(StudentDB, student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    db.delete(student)
    db.commit()
    return {"detail": "Student deleted successfully"}


Sort_fields = ["id", "name", "age", "marks", "course", "created_at"]
Sort_order = ["asc", "desc"]


@app.get("/students", response_model=StudentListResponse, tags=["Get Route"])
def get_all(
    search: str | None = Query(None, description="Search by student ID, name, email, or course", examples=["John"]),
    course: str | None = Query(None, description="Show only students enrolled in a specific course", examples=["Math"]),
    sort_by: str | None = Query(None, description="Sort students by field", examples=["name"]),
    sort_order: str | None = Query(None, description="Sort order", examples=["asc"]),
    page: int = Query(1, ge=1, description="Page number for pagination", examples=[1]),
    limit: int = Query(10, ge=1, le=100, description="Number of records per page", examples=[10]),
    db: Session = Depends(get_db),
):
    if sort_by is not None and sort_by not in Sort_fields:
        raise HTTPException(status_code=400, detail=f"Invalid sort_by value. Must be one of {Sort_fields}")
    if sort_order is not None and sort_order not in Sort_order:
        raise HTTPException(status_code=400, detail=f"Invalid sort_order value. Must be one of {Sort_order}")

    query = db.query(StudentDB)

    if course and course.strip():
        query = query.filter(func.lower(StudentDB.course) == course.strip().lower())

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                StudentDB.id.ilike(term),
                StudentDB.name.ilike(term),
                StudentDB.email.ilike(term),
                StudentDB.course.ilike(term),
            )
        )

    total_students = query.count()

    if sort_by:
        column = getattr(StudentDB, sort_by)
        if sort_order == "desc":
            query = query.order_by(column.desc(), StudentDB.id.asc())
        else:
            query = query.order_by(column.asc(), StudentDB.id.asc())
    else:
        if sort_order == "desc":
            query = query.order_by(StudentDB.id.desc())
        else:
            query = query.order_by(StudentDB.id.asc())

    start = (page - 1) * limit
    students = query.offset(start).limit(limit).all()
    total_pages = ceil(total_students / limit) if total_students > 0 else 1

    return StudentListResponse(
        students=students,
        total=total_students,
        page=page,
        limit=limit,
        total_pages=total_pages,
    )
