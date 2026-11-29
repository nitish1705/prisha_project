from typing import Optional
from pydantic import BaseModel, EmailStr, Field

class UserLoginRequest(BaseModel):
    email: EmailStr = Field(..., description="Clinician or researcher email address")
    password: str = Field(..., min_length=6, description="Account password")

class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100, description="Full name and title")
    email: EmailStr = Field(..., description="Clinical or research organizational email")
    password: str = Field(..., min_length=6, max_length=100, description="Account password")
    role: str = Field(default="clinician", description="Role: clinician, researcher, or admin")

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    name: str
    email: str
    user_id: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    created_at: Optional[str] = None
