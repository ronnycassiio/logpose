import os
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = make_url(os.environ["DATABASE_URL"])
if DATABASE_URL.drivername in ("postgres", "postgresql"):
    DATABASE_URL = DATABASE_URL.set(drivername="postgresql+psycopg2")

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
