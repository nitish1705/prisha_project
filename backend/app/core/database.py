import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from backend.app.core.config import settings
from backend.app.models.base import Base

logger = logging.getLogger(__name__)

# Determine database engine (PostgreSQL primary with seamless SQLite fallback)
def get_engine():
    db_url = settings.DATABASE_URL
    try:
        if db_url.startswith("postgresql"):
            # Test quick connection without blocking indefinitely
            test_engine = create_engine(db_url, connect_args={"connect_timeout": 2}, pool_pre_ping=True)
            with test_engine.connect() as conn:
                logger.info("Successfully connected to PostgreSQL database.")
                return test_engine
    except Exception as e:
        logger.warning(
            f"PostgreSQL connection failed ({e}). Falling back to local SQLite database at {settings.SQLITE_FALLBACK_URL}."
        )
    
    # SQLite fallback
    fallback_url = settings.SQLITE_FALLBACK_URL
    return create_engine(fallback_url, connect_args={"check_same_thread": False})

engine = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    """FastAPI dependency for yielding database session with automatic cleanup."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    """Initializes all registered SQLAlchemy tables."""
    # Ensure all models are imported before creating tables
    import backend.app.models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    logger.info("Database schema initialized.")
