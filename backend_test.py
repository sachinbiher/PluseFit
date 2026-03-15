#!/usr/bin/env python3
"""
PlusFit Backend API Test Suite
Tests all backend endpoints according to the specified flow
"""

import requests
import json
import sys
from datetime import datetime
from typing import Dict, Any, Optional

class PlusFitAPITest:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip('/')
        self.api_url = f"{self.base_url}/api"
        self.session = requests.Session()
        self.tokens = {}
        self.users = {}
        
    def log(self, message: str, level: str = "INFO"):
        """Log test messages"""
        print(f"[{level}] {message}")
        
    def make_request(self, method: str, endpoint: str, data: Optional[Dict] = None, 
                    headers: Optional[Dict] = None, token: Optional[str] = None) -> Dict[str, Any]:
        """Make API request with proper error handling"""
        url = f"{self.api_url}{endpoint}"
        
        if headers is None:
            headers = {"Content-Type": "application/json"}
            
        if token:
            headers["Authorization"] = f"Bearer {token}"
            
        try:
            if method.upper() == "GET":
                response = self.session.get(url, headers=headers, timeout=30)
            elif method.upper() == "POST":
                response = self.session.post(url, json=data, headers=headers, timeout=30)
            elif method.upper() == "PUT":
                response = self.session.put(url, json=data, headers=headers, timeout=30)
            elif method.upper() == "DELETE":
                response = self.session.delete(url, headers=headers, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")
                
            self.log(f"{method.upper()} {url} -> {response.status_code}")
            
            result = {
                "status_code": response.status_code,
                "success": 200 <= response.status_code < 300,
                "data": None,
                "error": None
            }
            
            try:
                result["data"] = response.json()
            except:
                result["data"] = {"raw_response": response.text}
                
            if not result["success"]:
                result["error"] = result["data"]
                
            return result
            
        except Exception as e:
            self.log(f"Request failed: {str(e)}", "ERROR")
            return {
                "status_code": 0,
                "success": False,
                "data": None,
                "error": str(e)
            }
    
    def test_user_authentication(self) -> bool:
        """Test authentication flow: register, login, me"""
        self.log("=== Testing User Authentication ===")
        
        # Test Registration
        self.log("Testing user registration...")
        register_data = {
            "name": "Test User",
            "email": "test@example.com",
            "password": "password123"
        }
        
        result = self.make_request("POST", "/auth/register", register_data)
        
        if not result["success"]:
            self.log(f"Registration failed: {result['error']}", "ERROR")
            return False
            
        self.log("Registration successful!")
        
        # Verify registration response
        data = result["data"]
        if not all(key in data for key in ["token", "user", "message"]):
            self.log("Registration response missing required fields", "ERROR")
            return False
            
        user_data = data["user"]
        if user_data["plsc_balance"] != 0.25:
            self.log(f"Expected 0.25 PLSC bonus, got {user_data['plsc_balance']}", "ERROR")
            return False
            
        self.tokens["user1"] = data["token"]
        self.users["user1"] = user_data
        self.log(f"User registered with 0.25 PLSC bonus")
        
        # Test Login
        self.log("Testing user login...")
        login_data = {
            "email": "test@example.com",
            "password": "password123"
        }
        
        result = self.make_request("POST", "/auth/login", login_data)
        
        if not result["success"]:
            self.log(f"Login failed: {result['error']}", "ERROR")
            return False
            
        self.log("Login successful!")
        
        # Test /auth/me
        self.log("Testing /auth/me endpoint...")
        result = self.make_request("GET", "/auth/me", token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"/auth/me failed: {result['error']}", "ERROR")
            return False
            
        me_data = result["data"]
        if me_data["email"] != "test@example.com":
            self.log("User data mismatch in /auth/me", "ERROR")
            return False
            
        self.log("Authentication flow completed successfully!")
        return True
    
    def test_step_tracking(self) -> bool:
        """Test step tracking and PLSC earning"""
        self.log("=== Testing Step Tracking & PLSC Earning ===")
        
        today = datetime.now().strftime("%Y-%m-%d")
        
        # Test first step update (50,000 steps = 0.5 PLSC)
        self.log("Testing step update (50,000 steps)...")
        step_data = {
            "steps": 50000,
            "date": today
        }
        
        result = self.make_request("POST", "/steps/update", step_data, token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"Step update failed: {result['error']}", "ERROR")
            return False
            
        data = result["data"]
        expected_plsc = 50000 / 100000  # 0.5 PLSC
        
        if abs(data["plsc_earned"] - expected_plsc) > 0.001:
            self.log(f"Expected {expected_plsc} PLSC, got {data['plsc_earned']}", "ERROR")
            return False
            
        self.log(f"First step update: {data['plsc_earned']} PLSC earned")
        
        # Test incremental update (150,000 total steps = additional 100,000 steps = 1 PLSC)
        self.log("Testing incremental step update (150,000 total steps)...")
        step_data = {
            "steps": 150000,
            "date": today
        }
        
        result = self.make_request("POST", "/steps/update", step_data, token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"Incremental step update failed: {result['error']}", "ERROR")
            return False
            
        data = result["data"]
        expected_additional = 100000 / 100000  # 1.0 PLSC for additional 100,000 steps
        
        if abs(data["plsc_earned"] - expected_additional) > 0.001:
            self.log(f"Expected {expected_additional} additional PLSC, got {data['plsc_earned']}", "ERROR")
            return False
            
        self.log(f"Incremental update: {data['plsc_earned']} additional PLSC earned")
        
        # Test step history
        self.log("Testing step history...")
        result = self.make_request("GET", "/steps/history", token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"Step history failed: {result['error']}", "ERROR")
            return False
            
        history = result["data"]
        if not isinstance(history, list) or len(history) == 0:
            self.log("Step history should return a non-empty list", "ERROR")
            return False
            
        self.log("Step tracking completed successfully!")
        return True
    
    def test_transaction_system(self) -> bool:
        """Test transaction system including transfers"""
        self.log("=== Testing Transaction System ===")
        
        # Register second user
        self.log("Registering second user...")
        register_data = {
            "name": "User Two",
            "email": "test2@example.com",
            "password": "password123"
        }
        
        result = self.make_request("POST", "/auth/register", register_data)
        
        if not result["success"]:
            self.log(f"Second user registration failed: {result['error']}", "ERROR")
            return False
            
        self.tokens["user2"] = result["data"]["token"]
        self.users["user2"] = result["data"]["user"]
        self.log("Second user registered successfully!")
        
        # Test transaction history for first user
        self.log("Testing transaction history...")
        result = self.make_request("GET", "/transactions", token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"Transaction history failed: {result['error']}", "ERROR")
            return False
            
        transactions = result["data"]
        if not isinstance(transactions, list):
            self.log("Transaction history should return a list", "ERROR")
            return False
            
        self.log(f"Transaction history: {len(transactions)} transactions found")
        
        # Test coin transfer
        self.log("Testing coin transfer (0.5 PLSC)...")
        transfer_data = {
            "to_email": "test2@example.com",
            "amount": 0.5
        }
        
        result = self.make_request("POST", "/transactions/transfer", transfer_data, token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"Coin transfer failed: {result['error']}", "ERROR")
            return False
            
        transfer_result = result["data"]
        self.log(f"Transfer successful: {transfer_result['amount']} PLSC to {transfer_result['to']}")
        
        # Verify transaction history updated
        self.log("Verifying transaction history updated...")
        result = self.make_request("GET", "/transactions", token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"Transaction history verification failed: {result['error']}", "ERROR")
            return False
            
        new_transactions = result["data"]
        if len(new_transactions) <= len(transactions):
            self.log("Transaction history should show new transfer", "ERROR")
            return False
            
        self.log("Transaction system completed successfully!")
        return True
    
    def test_leaderboard(self) -> bool:
        """Test leaderboard functionality"""
        self.log("=== Testing Leaderboard ===")
        
        # Test steps leaderboard
        self.log("Testing steps leaderboard...")
        result = self.make_request("GET", "/leaderboard/steps")
        
        if not result["success"]:
            self.log(f"Steps leaderboard failed: {result['error']}", "ERROR")
            return False
            
        steps_leaderboard = result["data"]
        if not isinstance(steps_leaderboard, list):
            self.log("Steps leaderboard should return a list", "ERROR")
            return False
            
        self.log(f"Steps leaderboard: {len(steps_leaderboard)} users")
        
        # Test coins leaderboard
        self.log("Testing coins leaderboard...")
        result = self.make_request("GET", "/leaderboard/coins")
        
        if not result["success"]:
            self.log(f"Coins leaderboard failed: {result['error']}", "ERROR")
            return False
            
        coins_leaderboard = result["data"]
        if not isinstance(coins_leaderboard, list):
            self.log("Coins leaderboard should return a list", "ERROR")
            return False
            
        self.log(f"Coins leaderboard: {len(coins_leaderboard)} users")
        
        # Verify leaderboard structure
        if steps_leaderboard and "rank" not in steps_leaderboard[0]:
            self.log("Leaderboard entries should have rank field", "ERROR")
            return False
            
        self.log("Leaderboard testing completed successfully!")
        return True
    
    def test_subscription(self) -> bool:
        """Test subscription system"""
        self.log("=== Testing Subscription System ===")
        
        # Test subscription
        self.log("Testing subscription...")
        result = self.make_request("POST", "/subscription/subscribe", token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"Subscription failed: {result['error']}", "ERROR")
            return False
            
        sub_result = result["data"]
        if not sub_result.get("is_subscribed"):
            self.log("Subscription should set is_subscribed to true", "ERROR")
            return False
            
        self.log("Subscription successful!")
        
        # Test subscription status
        self.log("Testing subscription status...")
        result = self.make_request("GET", "/subscription/status", token=self.tokens["user1"])
        
        if not result["success"]:
            self.log(f"Subscription status failed: {result['error']}", "ERROR")
            return False
            
        status = result["data"]
        if not status.get("is_subscribed"):
            self.log("Subscription status should show subscribed", "ERROR")
            return False
            
        self.log("Subscription system completed successfully!")
        return True
    
    def run_all_tests(self) -> Dict[str, bool]:
        """Run all tests and return results"""
        results = {}
        
        self.log(f"Starting PlusFit API tests against: {self.api_url}")
        
        # Test authentication
        results["authentication"] = self.test_user_authentication()
        
        # Only proceed if authentication works
        if results["authentication"]:
            results["step_tracking"] = self.test_step_tracking()
            results["transaction_system"] = self.test_transaction_system()
            results["leaderboard"] = self.test_leaderboard()
            results["subscription"] = self.test_subscription()
        else:
            self.log("Skipping other tests due to authentication failure", "ERROR")
            results.update({
                "step_tracking": False,
                "transaction_system": False,
                "leaderboard": False,
                "subscription": False
            })
        
        return results

def main():
    # Get backend URL from environment
    backend_url = "https://plusfit-rewards.preview.emergentagent.com"
    
    print(f"Testing PlusFit Backend API at: {backend_url}")
    print("=" * 60)
    
    # Initialize test suite
    test_suite = PlusFitAPITest(backend_url)
    
    # Run all tests
    results = test_suite.run_all_tests()
    
    # Print summary
    print("\n" + "=" * 60)
    print("TEST SUMMARY:")
    print("=" * 60)
    
    all_passed = True
    for test_name, passed in results.items():
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{test_name.replace('_', ' ').title()}: {status}")
        if not passed:
            all_passed = False
    
    print("=" * 60)
    overall_status = "✅ ALL TESTS PASSED" if all_passed else "❌ SOME TESTS FAILED"
    print(f"Overall: {overall_status}")
    
    return 0 if all_passed else 1

if __name__ == "__main__":
    sys.exit(main())