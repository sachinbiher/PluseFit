from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime
import bcrypt
import jwt
from bson import ObjectId
import os

# Router for admin endpoints
admin_router = APIRouter(prefix="/admin")
security = HTTPBearer()

def get_secret_key():
    return os.environ['JWT_SECRET']

ALGORITHM = "HS256"

# ==================== ADMIN MODELS ====================

class AdminLogin(BaseModel):
    email: EmailStr
    password: str

class AdminCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "admin"

class BlogCreate(BaseModel):
    title: str
    content: str
    author: str
    image_url: Optional[str] = None
    published: bool = True

class BlogUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    image_url: Optional[str] = None
    published: Optional[bool] = None

class DietPlanCreate(BaseModel):
    title: str
    description: str
    meals: List[dict]
    total_calories: int
    image_url: Optional[str] = None

class DietPlanUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    meals: Optional[List[dict]] = None
    total_calories: Optional[int] = None
    image_url: Optional[str] = None

class AdvertisementCreate(BaseModel):
    title: str
    description: str
    image_url: str
    link_url: Optional[str] = None
    active: bool = True

class AdvertisementUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    link_url: Optional[str] = None
    active: Optional[bool] = None

class SettingsUpdate(BaseModel):
    reward_rate: Optional[int] = None  # steps per 1 PLSC
    subscription_price: Optional[float] = None  # price in rupees
    subscription_duration_days: Optional[int] = None
    daily_goal_steps: Optional[int] = None
    daily_goal_bonus: Optional[float] = None

# ==================== HELPER FUNCTIONS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_admin_token(admin_id: str) -> str:
    payload = {"sub": admin_id, "type": "admin"}
    return jwt.encode(payload, get_secret_key(), algorithm=ALGORITHM)

async def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security), db = None):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, get_secret_key(), algorithms=[ALGORITHM])
        admin_id = payload.get("sub")
        token_type = payload.get("type")
        
        if token_type != "admin":
            raise HTTPException(status_code=403, detail="Admin access required")
        
        admin = await db.admins.find_one({"_id": ObjectId(admin_id)})
        if admin is None:
            raise HTTPException(status_code=401, detail="Admin not found")
        return admin
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid token")

# ==================== ADMIN AUTH ENDPOINTS ====================

def add_admin_auth_routes(router: APIRouter, db):
    
    @router.post("/auth/login")
    async def admin_login(credentials: AdminLogin):
        admin = await db.admins.find_one({"email": credentials.email})
        if not admin or not verify_password(credentials.password, admin["password"]):
            raise HTTPException(status_code=401, detail="Invalid credentials")
        
        token = create_admin_token(str(admin["_id"]))
        return {
            "token": token,
            "admin": {
                "id": str(admin["_id"]),
                "name": admin["name"],
                "email": admin["email"],
                "role": admin["role"]
            }
        }
    
    @router.post("/auth/create")
    async def create_admin(admin_data: AdminCreate):
        # Check if admin exists
        existing = await db.admins.find_one({"email": admin_data.email})
        if existing:
            raise HTTPException(status_code=400, detail="Admin already exists")
        
        new_admin = {
            "name": admin_data.name,
            "email": admin_data.email,
            "password": hash_password(admin_data.password),
            "role": admin_data.role,
            "created_at": datetime.utcnow()
        }
        
        result = await db.admins.insert_one(new_admin)
        return {"message": "Admin created", "id": str(result.inserted_id)}

# ==================== USER MANAGEMENT ====================

def add_user_management_routes(router: APIRouter, db):
    
    @router.get("/users")
    async def get_all_users(
        skip: int = 0,
        limit: int = 50,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        users = await db.users.find(
            {},
            {"password": 0}
        ).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
        
        total = await db.users.count_documents({})
        
        return {
            "users": [{
                "id": str(u["_id"]),
                "name": u["name"],
                "email": u["email"],
                "plsc_balance": u["plsc_balance"],
                "total_steps": u["total_steps"],
                "is_subscribed": u.get("is_subscribed", False),
                "created_at": u["created_at"].isoformat()
            } for u in users],
            "total": total
        }
    
    @router.get("/users/{user_id}")
    async def get_user_details(
        user_id: str,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        user = await db.users.find_one({"_id": ObjectId(user_id)}, {"password": 0})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        # Get user's location history
        locations = await db.user_locations.find(
            {"user_id": user_id}
        ).sort("timestamp", -1).limit(20).to_list(20)
        
        # Get recent activity
        steps_history = await db.steps_history.find(
            {"user_id": user_id}
        ).sort("date", -1).limit(10).to_list(10)
        
        # Get transactions
        transactions = await db.transactions.find(
            {"user_id": user_id}
        ).sort("timestamp", -1).limit(10).to_list(10)
        
        return {
            "user": {
                "id": str(user["_id"]),
                "name": user["name"],
                "email": user["email"],
                "plsc_balance": user["plsc_balance"],
                "total_steps": user["total_steps"],
                "is_subscribed": user.get("is_subscribed", False),
                "created_at": user["created_at"].isoformat()
            },
            "locations": [{
                "latitude": loc["latitude"],
                "longitude": loc["longitude"],
                "timestamp": loc["timestamp"].isoformat(),
                "steps": loc.get("steps", 0)
            } for loc in locations],
            "recent_activity": [{
                "date": h["date"],
                "steps": h["steps"],
                "plsc_earned": h["plsc_earned"]
            } for h in steps_history],
            "recent_transactions": [{
                "type": t["type"],
                "amount": t["amount"],
                "description": t["description"],
                "timestamp": t["timestamp"].isoformat()
            } for t in transactions]
        }
    
    @router.get("/users/locations/all")
    async def get_all_user_locations(
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        # Get latest location for each user
        pipeline = [
            {"$sort": {"timestamp": -1}},
            {"$group": {
                "_id": "$user_id",
                "latest_location": {"$first": "$$ROOT"}
            }}
        ]
        
        locations = await db.user_locations.aggregate(pipeline).to_list(None)
        
        result = []
        for loc_data in locations:
            loc = loc_data["latest_location"]
            user = await db.users.find_one(
                {"_id": ObjectId(loc["user_id"])},
                {"name": 1, "email": 1}
            )
            if user:
                result.append({
                    "user_id": loc["user_id"],
                    "user_name": user["name"],
                    "user_email": user["email"],
                    "latitude": loc["latitude"],
                    "longitude": loc["longitude"],
                    "timestamp": loc["timestamp"].isoformat(),
                    "steps": loc.get("steps", 0)
                })
        
        return result

# ==================== SETTINGS MANAGEMENT ====================

def add_settings_routes(router: APIRouter, db):
    
    @router.get("/settings")
    async def get_settings(
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        settings = await db.settings.find_one({"type": "app_settings"})
        if not settings:
            # Create default settings
            settings = {
                "type": "app_settings",
                "reward_rate": 100000,
                "subscription_price": 10,
                "subscription_duration_days": 365,
                "daily_goal_steps": 10000,
                "daily_goal_bonus": 0.1,
                "updated_at": datetime.utcnow()
            }
            await db.settings.insert_one(settings)
        
        return {
            "reward_rate": settings.get("reward_rate", 100000),
            "subscription_price": settings.get("subscription_price", 10),
            "subscription_duration_days": settings.get("subscription_duration_days", 365),
            "daily_goal_steps": settings.get("daily_goal_steps", 10000),
            "daily_goal_bonus": settings.get("daily_goal_bonus", 0.1)
        }
    
    @router.put("/settings")
    async def update_settings(
        settings_update: SettingsUpdate,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        update_data = settings_update.dict(exclude_unset=True)
        update_data["updated_at"] = datetime.utcnow()
        
        await db.settings.update_one(
            {"type": "app_settings"},
            {"$set": update_data},
            upsert=True
        )
        
        return {"message": "Settings updated successfully"}

# ==================== BLOG MANAGEMENT ====================

def add_blog_routes(router: APIRouter, db):
    
    @router.post("/blogs")
    async def create_blog(
        blog: BlogCreate,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        blog_data = blog.dict()
        blog_data["created_at"] = datetime.utcnow()
        blog_data["updated_at"] = datetime.utcnow()
        
        result = await db.blogs.insert_one(blog_data)
        return {"message": "Blog created", "id": str(result.inserted_id)}
    
    @router.get("/blogs")
    async def get_all_blogs(
        skip: int = 0,
        limit: int = 20,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        blogs = await db.blogs.find().sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
        return [{
            "id": str(b["_id"]),
            "title": b["title"],
            "content": b["content"],
            "author": b["author"],
            "image_url": b.get("image_url"),
            "published": b["published"],
            "created_at": b["created_at"].isoformat()
        } for b in blogs]
    
    @router.put("/blogs/{blog_id}")
    async def update_blog(
        blog_id: str,
        blog_update: BlogUpdate,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        update_data = blog_update.dict(exclude_unset=True)
        update_data["updated_at"] = datetime.utcnow()
        
        result = await db.blogs.update_one(
            {"_id": ObjectId(blog_id)},
            {"$set": update_data}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Blog not found")
        
        return {"message": "Blog updated"}
    
    @router.delete("/blogs/{blog_id}")
    async def delete_blog(
        blog_id: str,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        result = await db.blogs.delete_one({"_id": ObjectId(blog_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Blog not found")
        return {"message": "Blog deleted"}

# ==================== DIET PLAN MANAGEMENT ====================

def add_diet_plan_routes(router: APIRouter, db):
    
    @router.post("/diet-plans")
    async def create_diet_plan(
        plan: DietPlanCreate,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        plan_data = plan.dict()
        plan_data["created_at"] = datetime.utcnow()
        
        result = await db.diet_plans.insert_one(plan_data)
        return {"message": "Diet plan created", "id": str(result.inserted_id)}
    
    @router.get("/diet-plans")
    async def get_all_diet_plans(
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        plans = await db.diet_plans.find().sort("created_at", -1).to_list(100)
        return [{
            "id": str(p["_id"]),
            "title": p["title"],
            "description": p["description"],
            "meals": p["meals"],
            "total_calories": p["total_calories"],
            "image_url": p.get("image_url"),
            "created_at": p["created_at"].isoformat()
        } for p in plans]
    
    @router.put("/diet-plans/{plan_id}")
    async def update_diet_plan(
        plan_id: str,
        plan_update: DietPlanUpdate,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        update_data = plan_update.dict(exclude_unset=True)
        result = await db.diet_plans.update_one(
            {"_id": ObjectId(plan_id)},
            {"$set": update_data}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Diet plan not found")
        
        return {"message": "Diet plan updated"}
    
    @router.delete("/diet-plans/{plan_id}")
    async def delete_diet_plan(
        plan_id: str,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        result = await db.diet_plans.delete_one({"_id": ObjectId(plan_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Diet plan not found")
        return {"message": "Diet plan deleted"}

# ==================== ADVERTISEMENT MANAGEMENT ====================

def add_advertisement_routes(router: APIRouter, db):
    
    @router.post("/advertisements")
    async def create_advertisement(
        ad: AdvertisementCreate,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        ad_data = ad.dict()
        ad_data["created_at"] = datetime.utcnow()
        
        result = await db.advertisements.insert_one(ad_data)
        return {"message": "Advertisement created", "id": str(result.inserted_id)}
    
    @router.get("/advertisements")
    async def get_all_advertisements(
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        ads = await db.advertisements.find().sort("created_at", -1).to_list(100)
        return [{
            "id": str(a["_id"]),
            "title": a["title"],
            "description": a["description"],
            "image_url": a["image_url"],
            "link_url": a.get("link_url"),
            "active": a["active"],
            "created_at": a["created_at"].isoformat()
        } for a in ads]
    
    @router.put("/advertisements/{ad_id}")
    async def update_advertisement(
        ad_id: str,
        ad_update: AdvertisementUpdate,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        update_data = ad_update.dict(exclude_unset=True)
        result = await db.advertisements.update_one(
            {"_id": ObjectId(ad_id)},
            {"$set": update_data}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Advertisement not found")
        
        return {"message": "Advertisement updated"}
    
    @router.delete("/advertisements/{ad_id}")
    async def delete_advertisement(
        ad_id: str,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        result = await db.advertisements.delete_one({"_id": ObjectId(ad_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Advertisement not found")
        return {"message": "Advertisement deleted"}

# ==================== DASHBOARD STATS ====================

def add_dashboard_routes(router: APIRouter, db):
    
    @router.get("/dashboard/stats")
    async def get_dashboard_stats(
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        total_users = await db.users.count_documents({})
        subscribed_users = await db.users.count_documents({"is_subscribed": True})
        
        # Total PLSC in circulation
        pipeline = [{"$group": {"_id": None, "total": {"$sum": "$plsc_balance"}}}]
        plsc_result = await db.users.aggregate(pipeline).to_list(1)
        total_plsc = plsc_result[0]["total"] if plsc_result else 0
        
        # Total steps
        pipeline = [{"$group": {"_id": None, "total": {"$sum": "$total_steps"}}}]
        steps_result = await db.users.aggregate(pipeline).to_list(1)
        total_steps = steps_result[0]["total"] if steps_result else 0
        
        # Recent signups (last 7 days)
        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        recent_signups = await db.users.count_documents({"created_at": {"$gte": seven_days_ago}})
        
        total_blogs = await db.blogs.count_documents({})
        total_diet_plans = await db.diet_plans.count_documents({})
        active_ads = await db.advertisements.count_documents({"active": True})
        
        return {
            "total_users": total_users,
            "subscribed_users": subscribed_users,
            "total_plsc_circulation": total_plsc,
            "total_steps_walked": total_steps,
            "recent_signups_7days": recent_signups,
            "total_blogs": total_blogs,
            "total_diet_plans": total_diet_plans,
            "active_advertisements": active_ads
        }
    
    @router.get("/dashboard/activity-logs")
    async def get_activity_logs(
        limit: int = 100,
        admin = Depends(lambda cred=Depends(security): get_current_admin(cred, db))
    ):
        # Get recent transactions
        transactions = await db.transactions.find().sort("timestamp", -1).limit(limit).to_list(limit)
        
        logs = []
        for t in transactions:
            user = await db.users.find_one({"_id": ObjectId(t["user_id"])}, {"name": 1, "email": 1})
            logs.append({
                "type": t["type"],
                "amount": t["amount"],
                "description": t["description"],
                "timestamp": t["timestamp"].isoformat(),
                "user_name": user["name"] if user else "Unknown",
                "user_email": user["email"] if user else "Unknown"
            })
        
        return logs

# Initialize all routes
def init_admin_routes(db):
    add_admin_auth_routes(admin_router, db)
    add_user_management_routes(admin_router, db)
    add_settings_routes(admin_router, db)
    add_blog_routes(admin_router, db)
    add_diet_plan_routes(admin_router, db)
    add_advertisement_routes(admin_router, db)
    add_dashboard_routes(admin_router, db)
    
    return admin_router
