from typing import Optional
from sqlalchemy.orm import Session

from backend.app.models.user import User
from backend.app.core.security import hash_password, verify_password

class AuthService:
    """Authentication and user management service."""

    @staticmethod
    def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
        """Authenticates user by email and plaintext password verification."""
        user = db.query(User).filter(User.email == email.lower().strip()).first()
        if not user:
            return None
        if not verify_password(password, user.password_hash):
            return None
        return user

    @staticmethod
    def register_user(
        db: Session,
        name: str,
        email: str,
        password: str,
        role: str = "clinician"
    ) -> User:
        """Registers a new user record with securely hashed password."""
        email_clean = email.lower().strip()
        existing = db.query(User).filter(User.email == email_clean).first()
        if existing:
            raise ValueError(f"An account with email '{email_clean}' already exists.")

        valid_roles = ["clinician", "researcher", "admin"]
        user_role = role.lower() if role.lower() in valid_roles else "clinician"

        user = User(
            name=name.strip(),
            email=email_clean,
            password_hash=hash_password(password),
            role=user_role
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def seed_default_users(db: Session) -> None:
        """Seeds standard demo credentials for clinicians, researchers, and administrators."""
        if db.query(User).count() > 0:
            return

        demo_accounts = [
            ("Dr. Sarah Chen, MD", "clinician@sepsis.org", "Clinician123!", "clinician"),
            ("Prof. Alex Rivera, PhD", "researcher@sepsis.org", "Research123!", "researcher"),
            ("System Administrator", "admin@sepsis.org", "Admin123!", "admin")
        ]

        for name, email, pwd, role in demo_accounts:
            user = User(
                name=name,
                email=email,
                password_hash=hash_password(pwd),
                role=role
            )
            db.add(user)

        db.commit()
