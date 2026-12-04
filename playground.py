import os
from dotenv import load_dotenv
from sqlalchemy import Column, Float, Integer, String, create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()
Database_URL = os.getenv("DATABASE_URL")
print(Database_URL)

engine = create_engine(Database_URL)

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

