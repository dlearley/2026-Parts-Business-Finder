"""
Core authentication and authorization functionality.
"""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
import os
from typing import Optional

# Security configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-super-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# HTTP Bearer token
security = HTTPBearer()

class TokenData:
    """Token data for authentication."""
    def __init__(self, user_id: Optional[str] = None, email: Optional[str] = None):
        self.user_id = user_id
        self.email = email

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash."""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Hash a password."""
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)) -> TokenData:
    """Verify JWT token and extract user data."""
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        email: str = payload.get("email")
        
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        return TokenData(user_id=user_id, email=email)
    
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

def get_current_user(token_data: TokenData = Depends(verify_token)) -> dict:
    """Get current authenticated user."""
    # This would typically fetch user from database
    # For now, return token data
    return {
        "id": token_data.user_id,
        "email": token_data.email,
        "authenticated": True
    }

def get_current_active_user(current_user: dict = Depends(get_current_user)):
    """Get current active user (with additional checks)."""
    # Add checks for active status, etc.
    if not current_user.get("authenticated"):
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

# Mock user database for development
MOCK_USERS = {
    "test@example.com": {
        "id": "user-123",
        "email": "test@example.com", 
        "hashed_password": get_password_hash("password123"),
        "full_name": "Test User",
        "is_active": True
    }
}

def authenticate_user(email: str, password: str) -> Optional[dict]:
    """Authenticate user with email and password."""
    user = MOCK_USERS.get(email)
    if not user or not verify_password(password, user["hashed_password"]):
        return None
    return user

def create_user_token(user: dict) -> str:
    """Create access token for user."""
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user["id"], "email": user["email"]},
        expires_delta=access_token_expires
    )
    return access_token