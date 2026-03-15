from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime, timedelta
import bcrypt
import jwt
from bson import ObjectId
from admin_routes import init_admin_routes

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ['JWT_SECRET']
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24 * 30  # 30 days

# Create the main app
app = FastAPI(title="PlusFit API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# ==================== MODELS ====================

class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    plsc_balance: float
    total_steps: int
    is_subscribed: bool
    created_at: str

class StepUpdate(BaseModel):
    steps: int
    date: str  # YYYY-MM-DD format
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class TransferRequest(BaseModel):
    to_email: str
    amount: float

class TransactionResponse(BaseModel):
    id: str
    type: str
    amount: float
    description: str
    timestamp: str
    balance_after: float

class LeaderboardUser(BaseModel):
    name: str
    total_steps: int
    plsc_balance: float
    rank: int

# ==================== HELPER FUNCTIONS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(user_id: str) -> str:
    expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode = {"sub": user_id, "exp": expire}
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one(
            {"_id": ObjectId(user_id)},
            {"_id": 1, "name": 1, "email": 1, "plsc_balance": 1, "total_steps": 1, "is_subscribed": 1, "password": 1, "subscription_end": 1, "created_at": 1}
        )
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid token")

async def create_transaction(user_id: str, trans_type: str, amount: float, description: str, balance_after: float):
    transaction = {
        "user_id": user_id,
        "type": trans_type,
        "amount": amount,
        "description": description,
        "balance_after": balance_after,
        "timestamp": datetime.utcnow()
    }
    await db.transactions.insert_one(transaction)

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register")
async def register(user: UserRegister):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create new user with 0.25 PLSC bonus
    new_user = {
        "name": user.name,
        "email": user.email,
        "password": hash_password(user.password),
        "plsc_balance": 0.25,
        "total_steps": 0,
        "is_subscribed": False,
        "subscription_end": None,
        "created_at": datetime.utcnow()
    }
    
    result = await db.users.insert_one(new_user)
    user_id = str(result.inserted_id)
    
    # Create registration bonus transaction
    await create_transaction(
        user_id=user_id,
        trans_type="bonus",
        amount=0.25,
        description="Registration bonus",
        balance_after=0.25
    )
    
    token = create_access_token(user_id)
    
    return {
        "message": "Registration successful",
        "token": token,
        "user": {
            "id": user_id,
            "name": new_user["name"],
            "email": new_user["email"],
            "plsc_balance": 0.25,
            "total_steps": 0,
            "is_subscribed": False
        }
    }

@api_router.post("/auth/login")
async def login(user: UserLogin):
    # Find user
    db_user = await db.users.find_one({"email": user.email})
    if not db_user or not verify_password(user.password, db_user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    user_id = str(db_user["_id"])
    token = create_access_token(user_id)
    
    return {
        "message": "Login successful",
        "token": token,
        "user": {
            "id": user_id,
            "name": db_user["name"],
            "email": db_user["email"],
            "plsc_balance": db_user["plsc_balance"],
            "total_steps": db_user["total_steps"],
            "is_subscribed": db_user.get("is_subscribed", False)
        }
    }

@api_router.get("/auth/me")
async def get_me(current_user = Depends(get_current_user)):
    return {
        "id": str(current_user["_id"]),
        "name": current_user["name"],
        "email": current_user["email"],
        "plsc_balance": current_user["plsc_balance"],
        "total_steps": current_user["total_steps"],
        "is_subscribed": current_user.get("is_subscribed", False),
        "created_at": current_user["created_at"].isoformat()
    }

# ==================== STEPS ENDPOINTS ====================

@api_router.post("/steps/update")
async def update_steps(step_data: StepUpdate, current_user = Depends(get_current_user)):
    user_id = str(current_user["_id"])
    
    # Check if steps already recorded for this date
    existing = await db.steps_history.find_one({
        "user_id": user_id,
        "date": step_data.date
    })
    
    if existing:
        # Update existing record
        old_steps = existing["steps"]
        new_steps = step_data.steps
        step_difference = new_steps - old_steps
        
        if step_difference > 0:
            # Calculate PLSC earned (100,000 steps = 1 PLSC)
            plsc_earned = step_difference / 100000
            
            # Update user's balance and total steps
            new_balance = current_user["plsc_balance"] + plsc_earned
            new_total_steps = current_user["total_steps"] + step_difference
            
            await db.users.update_one(
                {"_id": ObjectId(user_id)},
                {"$set": {
                    "plsc_balance": new_balance,
                    "total_steps": new_total_steps
                }}
            )
            
            # Update steps history
            await db.steps_history.update_one(
                {"_id": existing["_id"]},
                {"$set": {
                    "steps": new_steps,
                    "plsc_earned": existing["plsc_earned"] + plsc_earned,
                    "updated_at": datetime.utcnow()
                }}
            )
            
            # Create transaction
            if plsc_earned > 0:
                await create_transaction(
                    user_id=user_id,
                    trans_type="earned",
                    amount=plsc_earned,
                    description=f"Earned from {step_difference} steps",
                    balance_after=new_balance
                )
            
            # Save location if provided
            if step_data.latitude is not None and step_data.longitude is not None:
                await db.user_locations.insert_one({
                    "user_id": user_id,
                    "latitude": step_data.latitude,
                    "longitude": step_data.longitude,
                    "steps": new_steps,
                    "timestamp": datetime.utcnow()
                })
            
            return {
                "message": "Steps updated",
                "steps_added": step_difference,
                "plsc_earned": plsc_earned,
                "new_balance": new_balance,
                "total_steps": new_total_steps
            }
    else:
        # Create new record
        plsc_earned = step_data.steps / 100000
        new_balance = current_user["plsc_balance"] + plsc_earned
        new_total_steps = current_user["total_steps"] + step_data.steps
        
        await db.users.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {
                "plsc_balance": new_balance,
                "total_steps": new_total_steps
            }}
        )
        
        # Create steps history
        await db.steps_history.insert_one({
            "user_id": user_id,
            "date": step_data.date,
            "steps": step_data.steps,
            "plsc_earned": plsc_earned,
            "created_at": datetime.utcnow()
        })
        
        # Create transaction
        if plsc_earned > 0:
            await create_transaction(
                user_id=user_id,
                trans_type="earned",
                amount=plsc_earned,
                description=f"Earned from {step_data.steps} steps",
                balance_after=new_balance
            )
        
        # Save location if provided
        if step_data.latitude is not None and step_data.longitude is not None:
            await db.user_locations.insert_one({
                "user_id": user_id,
                "latitude": step_data.latitude,
                "longitude": step_data.longitude,
                "steps": step_data.steps,
                "timestamp": datetime.utcnow()
            })
        
        return {
            "message": "Steps recorded",
            "steps": step_data.steps,
            "plsc_earned": plsc_earned,
            "new_balance": new_balance,
            "total_steps": new_total_steps
        }
    
    return {"message": "No changes"}

@api_router.get("/steps/history")
async def get_steps_history(current_user = Depends(get_current_user)):
    user_id = str(current_user["_id"])
    history = await db.steps_history.find(
        {"user_id": user_id}
    ).sort("date", -1).limit(30).to_list(30)
    
    return [{
        "date": h["date"],
        "steps": h["steps"],
        "plsc_earned": h["plsc_earned"]
    } for h in history]

# ==================== TRANSACTION ENDPOINTS ====================

@api_router.get("/transactions")
async def get_transactions(current_user = Depends(get_current_user)):
    user_id = str(current_user["_id"])
    transactions = await db.transactions.find(
        {"user_id": user_id}
    ).sort("timestamp", -1).limit(50).to_list(50)
    
    return [{
        "id": str(t["_id"]),
        "type": t["type"],
        "amount": t["amount"],
        "description": t["description"],
        "timestamp": t["timestamp"].isoformat(),
        "balance_after": t["balance_after"]
    } for t in transactions]

@api_router.post("/transactions/transfer")
async def transfer_coins(transfer: TransferRequest, current_user = Depends(get_current_user)):
    user_id = str(current_user["_id"])
    
    # Validate amount
    if transfer.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")
    
    if current_user["plsc_balance"] < transfer.amount:
        raise HTTPException(status_code=400, detail="Insufficient balance")
    
    # Find recipient
    recipient = await db.users.find_one({"email": transfer.to_email})
    if not recipient:
        raise HTTPException(status_code=404, detail="Recipient not found")
    
    if str(recipient["_id"]) == user_id:
        raise HTTPException(status_code=400, detail="Cannot transfer to yourself")
    
    # Update sender balance
    new_sender_balance = current_user["plsc_balance"] - transfer.amount
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"plsc_balance": new_sender_balance}}
    )
    
    # Update recipient balance
    new_recipient_balance = recipient["plsc_balance"] + transfer.amount
    await db.users.update_one(
        {"_id": recipient["_id"]},
        {"$set": {"plsc_balance": new_recipient_balance}}
    )
    
    # Create transactions
    await create_transaction(
        user_id=user_id,
        trans_type="transfer_out",
        amount=-transfer.amount,
        description=f"Transferred to {recipient['name']}",
        balance_after=new_sender_balance
    )
    
    await create_transaction(
        user_id=str(recipient["_id"]),
        trans_type="transfer_in",
        amount=transfer.amount,
        description=f"Received from {current_user['name']}",
        balance_after=new_recipient_balance
    )
    
    return {
        "message": "Transfer successful",
        "amount": transfer.amount,
        "to": recipient["name"],
        "new_balance": new_sender_balance
    }

# ==================== LEADERBOARD ====================

@api_router.get("/leaderboard/steps")
async def get_steps_leaderboard():
    users = await db.users.find(
        {},
        {"name": 1, "total_steps": 1, "plsc_balance": 1}
    ).sort("total_steps", -1).limit(50).to_list(50)
    
    leaderboard = []
    for idx, user in enumerate(users):
        leaderboard.append({
            "name": user["name"],
            "total_steps": user["total_steps"],
            "plsc_balance": user["plsc_balance"],
            "rank": idx + 1
        })
    
    return leaderboard

@api_router.get("/leaderboard/coins")
async def get_coins_leaderboard():
    users = await db.users.find(
        {},
        {"name": 1, "total_steps": 1, "plsc_balance": 1}
    ).sort("plsc_balance", -1).limit(50).to_list(50)
    
    leaderboard = []
    for idx, user in enumerate(users):
        leaderboard.append({
            "name": user["name"],
            "total_steps": user["total_steps"],
            "plsc_balance": user["plsc_balance"],
            "rank": idx + 1
        })
    
    return leaderboard

# ==================== SUBSCRIPTION ====================

@api_router.post("/subscription/subscribe")
async def subscribe(current_user = Depends(get_current_user)):
    user_id = str(current_user["_id"])
    
    # Mock payment - in production, integrate with Razorpay
    subscription_end = datetime.utcnow() + timedelta(days=365)
    
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {
            "is_subscribed": True,
            "subscription_end": subscription_end
        }}
    )
    
    return {
        "message": "Subscription successful",
        "is_subscribed": True,
        "subscription_end": subscription_end.isoformat()
    }

@api_router.get("/subscription/status")
async def get_subscription_status(current_user = Depends(get_current_user)):
    return {
        "is_subscribed": current_user.get("is_subscribed", False),
        "subscription_end": current_user.get("subscription_end").isoformat() if current_user.get("subscription_end") else None
    }

# ==================== PUBLIC CONTENT ENDPOINTS ====================

@api_router.get("/content/blogs")
async def get_published_blogs(limit: int = 10):
    blogs = await db.blogs.find(
        {"published": True}
    ).sort("created_at", -1).limit(limit).to_list(limit)
    
    return [{
        "id": str(b["_id"]),
        "title": b["title"],
        "content": b["content"],
        "author": b["author"],
        "image_url": b.get("image_url"),
        "created_at": b["created_at"].isoformat()
    } for b in blogs]

@api_router.get("/content/diet-plans")
async def get_diet_plans():
    plans = await db.diet_plans.find().sort("created_at", -1).limit(20).to_list(20)
    
    return [{
        "id": str(p["_id"]),
        "title": p["title"],
        "description": p["description"],
        "meals": p["meals"],
        "total_calories": p["total_calories"],
        "image_url": p.get("image_url")
    } for p in plans]

@api_router.get("/content/advertisements")
async def get_active_advertisements():
    ads = await db.advertisements.find(
        {"active": True}
    ).sort("created_at", -1).limit(10).to_list(10)
    
    return [{
        "id": str(a["_id"]),
        "title": a["title"],
        "description": a["description"],
        "image_url": a["image_url"],
        "link_url": a.get("link_url")
    } for a in ads]

@api_router.get("/content/settings")
async def get_public_settings():
    settings = await db.settings.find_one({"type": "app_settings"})
    if not settings:
        return {
            "reward_rate": 100000,
            "daily_goal_steps": 10000,
            "subscription_price": 10
        }
    
    return {
        "reward_rate": settings.get("reward_rate", 100000),
        "daily_goal_steps": settings.get("daily_goal_steps", 10000),
        "subscription_price": settings.get("subscription_price", 10)
    }

# Include the router
app.include_router(api_router)

# Include admin router
admin_router_instance = init_admin_routes(db)
app.include_router(admin_router_instance)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Mount static files for landing page
WEBSITE_DIR = Path(__file__).parent.parent / "website"
if WEBSITE_DIR.exists():
    app.mount("/static/landing", StaticFiles(directory=str(WEBSITE_DIR / "landing")), name="landing")
    app.mount("/static/admin", StaticFiles(directory=str(WEBSITE_DIR / "admin")), name="admin")

# Serve landing page
@app.get("/")
async def serve_landing_page():
    landing_file = WEBSITE_DIR / "landing" / "index.html"
    if landing_file.exists():
        return FileResponse(landing_file)
    return {"message": "PlusFit API", "version": "1.0.0"}

# Serve admin dashboard
@app.get("/admin")
async def serve_admin_dashboard():
    admin_file = WEBSITE_DIR / "admin" / "index.html"
    if admin_file.exists():
        return FileResponse(admin_file)
    return {"message": "Admin dashboard not found"}

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
