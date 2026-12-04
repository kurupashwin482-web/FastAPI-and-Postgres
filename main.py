import os
from dotenv import load_dotenv
from psycopg import IntegrityError
from sqlalchemy import Column, Float, Integer, String, create_engine, text, func 
from sqlalchemy.orm import Session, declarative_base, sessionmaker
from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator
from fastapi import FastAPI, Depends, HTTPException, Path, Query

load_dotenv()
Database_URL = os.getenv("DATABASE_URL")

engine = create_engine(Database_URL)
with engine.connect() as connection:
    result = connection.execute(text("SELECT version();"))
    version = result.fetchone()
    print(f"PostgreSQL version: {version[0]}")


SessionLocal = sessionmaker(bind=engine)
db=SessionLocal()

Base = declarative_base()

class StudentDB(Base):
    __tablename__ = "student_records"
    
    id = Column(String(10), primary_key=True)
    name = Column(String(50), nullable=False)
    age = Column(Integer, nullable=False)
    course = Column(String(100), nullable=False)
    marks = Column(Float, nullable=False)
    email = Column(String(100), nullable=False, unique=True)
    
Base.metadata.create_all(bind=engine)
print("Table created successfully.")

class StudentsCreate(BaseModel):
    id: str = Field(..., description="This field is used to store the ID of the student", example="S001")
    name: str = Field(..., min_length=2, max_length=50, description="This field is used to store the name of the student", example="John Doe")
    age: int = Field(..., ge=0, le=100, description="This field is used to store the age of the student", example=20)
    email: EmailStr = Field(..., description="This field is used to store the email of the student", example="john.doe@example.com")
    course: str = Field(..., min_length=2, max_length=100, description="This field is used to store the course of the student", example="Math")
    marks: float = Field(..., ge=0, le=100, description="This field is used to store the marks of the student", example=85.5)
    
    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        if not value.replace(" ", "").isalpha():
            raise ValueError("Name must contain only alphabetic characters and spaces")
        return value.title()  # Capitalize the first letter of each word
    
class StudentUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=50, description="This field is used to store the name of the student", example="John Doe")
    age: int | None = Field(None, ge=0, le=100, description="This field is used to store the age of the student", example=20)
    email: EmailStr | None = Field(None, description="This field is used to store the email of the student", example="john.doe@example.com")
    course: str | None = Field(None, min_length=2, max_length=100, description="This field is used to store the course of the student", example="Math")
    marks: float | None = Field(None, ge=0, le=100, description="This field is used to store the marks of the student", example=85.5)
    
    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        if not value.replace(" ", "").isalpha():
            raise ValueError("Name must contain only alphabetic characters and spaces")
        return value.title()  # Capitalize the first letter of each word
    

class StudentResponse(StudentsCreate):
    model_config = ConfigDict(from_attributes=True)
    @computed_field
    @property
    def grade(self)->str:
        if self.marks >= 90:
            return "A"
        elif self.marks >= 80:
            return "B"
        elif self.marks >= 70:
            return "C"
        elif self.marks >= 60:
            return "D"
        else:
            return "F"



def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
        
        
app = FastAPI()

@app.get("/students/{student_id}", response_model=StudentResponse, tags=["Get Route"])
def get_student(
    student_id: str = Path(..., description="The ID of the student to retrieve", example="S001"),
    db: Session = Depends(get_db)
):
    student = db.get(StudentDB, student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return student

@app.post("/students", response_model=StudentResponse, status_code=201, tags=["Post Route"])
def create_student(
    student: StudentsCreate,
    db : Session = Depends(get_db)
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
    student : StudentUpdate,
    student_id : str = Path(..., description="The ID of the student to update", example="S001"),
    db : Session = Depends(get_db)
):
    if not db.get(StudentDB, student_id):
        raise HTTPException(status_code=404, detail="Student not found")
    
    student_update = db.get(StudentDB, student_id)
    changes = student.model_dump(exclude_unset=True)
    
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
    student_id : str,
    db: Session = Depends(get_db)
):
    student = db.get(StudentDB, student_id)
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    db.delete(student)
    db.commit()
    return {"detail": "Student deleted successfully"}

Sort_fields = [ "name", "age", "marks"]
Sort_order = ["asc", "desc"]
@app.get("/students", tags=["Get Route"])
def get_all(
    course : str | None = Query(None, description="Show only students enrolled in a specific course", example="Math"),
    sort_by : str | None = Query(None, description="Sort students by field", example="name"),
    sort_order : str | None = Query(None, description="Sort order", example="asc"),
    page : int = Query(1, ge=1, description="Page number for pagination", example=1),
    limit : int = Query(10, ge=1, le=100, description="Number of records per page", example=10),
    db: Session = Depends(get_db)
):
    if sort_by is None or sort_by not in Sort_fields:
        raise HTTPException(status_code=400, detail=f"Invalid sort_by value. Must be one of {Sort_fields}")
    if sort_order is None or sort_order not in Sort_order:
        raise HTTPException(status_code=400, detail=f"Invalid sort_order value. Must be one of {Sort_order}")
    query = db.query(StudentDB)
    if course:
        query = query.filter(func.lower(StudentDB.course)== course.lower())
        
    total_students = query.count()
    
    if sort_by:
        column = getattr(StudentDB, sort_by)
        if sort_order == "desc":
            query = query.order_by(column.desc())
        else:
            query = query.order_by(column.asc())
    else:
        query = query.order_by(StudentDB.id.asc())
        
    start = (page-1)*limit
    students = query.offset(start).limit(limit).all()
    return{
        "students": students,
        "total": total_students,
        "page": page,
        "limit": limit 
    }