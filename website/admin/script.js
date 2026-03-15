// API Configuration
const API_URL = window.location.origin;
let adminToken = localStorage.getItem('adminToken');
let adminData = JSON.parse(localStorage.getItem('adminData') || '{}');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    if (adminToken) {
        showDashboard();
        loadDashboardStats();
    } else {
        showLogin();
    }

    // Setup event listeners
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('settingsForm').addEventListener('submit', handleSettingsUpdate);
    document.getElementById('blogForm').addEventListener('submit', handleBlogCreate);
    document.getElementById('dietPlanForm').addEventListener('submit', handleDietPlanCreate);
    document.getElementById('adForm').addEventListener('submit', handleAdCreate);

    // Menu navigation
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', () => {
            const view = item.dataset.view;
            switchView(view);
        });
    });
});

// Authentication
async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');

    try {
        const response = await fetch(`${API_URL}/admin/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        if (!response.ok) {
            throw new Error('Invalid credentials');
        }

        const data = await response.json();
        adminToken = data.token;
        adminData = data.admin;

        localStorage.setItem('adminToken', adminToken);
        localStorage.setItem('adminData', JSON.stringify(adminData));

        showDashboard();
        loadDashboardStats();
    } catch (error) {
        errorEl.textContent = error.message;
    }
}

function logout() {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminData');
    adminToken = null;
    adminData = {};
    showLogin();
}

function showLogin() {
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('dashboardScreen').classList.remove('active');
}

function showDashboard() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('dashboardScreen').classList.add('active');
    document.getElementById('adminName').textContent = adminData.name || 'Admin';
}

// View Switching
function switchView(viewName) {
    // Update menu
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    event.target.classList.add('active');

    // Hide all views
    document.querySelectorAll('.view-content').forEach(view => {
        view.classList.add('hidden');
    });

    // Show selected view
    const selectedView = document.getElementById(`${viewName}View`);
    if (selectedView) {
        selectedView.classList.remove('hidden');

        // Load data for the view
        switch(viewName) {
            case 'dashboard':
                loadDashboardStats();
                break;
            case 'users':
                loadUsers();
                break;
            case 'settings':
                loadSettings();
                break;
            case 'blogs':
                loadBlogs();
                break;
            case 'diet-plans':
                loadDietPlans();
                break;
            case 'ads':
                loadAds();
                break;
            case 'logs':
                loadLogs();
                break;
        }
    }
}

// Dashboard Stats
async function loadDashboardStats() {
    try {
        const response = await fetch(`${API_URL}/admin/dashboard/stats`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to load stats');

        const data = await response.json();
        document.getElementById('statTotalUsers').textContent = data.total_users || 0;
        document.getElementById('statSubscribedUsers').textContent = data.subscribed_users || 0;
        document.getElementById('statTotalPLSC').textContent = (data.total_plsc_circulation || 0).toFixed(2);
        document.getElementById('statTotalSteps').textContent = (data.total_steps_walked || 0).toLocaleString();
    } catch (error) {
        console.error('Failed to load stats:', error);
    }
}

// Users Management
async function loadUsers() {
    const container = document.getElementById('usersTableContainer');
    container.innerHTML = '<div class="loading">Loading users...</div>';

    try {
        const response = await fetch(`${API_URL}/admin/users`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to load users');

        const data = await response.json();
        const users = data.users || [];

        if (users.length === 0) {
            container.innerHTML = '<p style="padding: 20px; text-align: center; color: var(--text-light);">No users found</p>';
            return;
        }

        const table = `
            <table>
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>PLSC Balance</th>
                        <th>Total Steps</th>
                        <th>Subscription</th>
                        <th>Joined</th>
                    </tr>
                </thead>
                <tbody>
                    ${users.map(user => `
                        <tr>
                            <td>${user.name}</td>
                            <td>${user.email}</td>
                            <td>${user.plsc_balance.toFixed(4)}</td>
                            <td>${user.total_steps.toLocaleString()}</td>
                            <td><span class="badge ${user.is_subscribed ? 'badge-success' : 'badge-warning'}">${user.is_subscribed ? 'Premium' : 'Free'}</span></td>
                            <td>${new Date(user.created_at).toLocaleDateString()}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = `<p style="padding: 20px; color: var(--danger);">Error: ${error.message}</p>`;
    }
}

// Settings Management
async function loadSettings() {
    try {
        const response = await fetch(`${API_URL}/admin/settings`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to load settings');

        const data = await response.json();
        document.getElementById('rewardRate').value = data.reward_rate || 100000;
        document.getElementById('subscriptionPrice').value = data.subscription_price || 10;
        document.getElementById('dailyGoalSteps').value = data.daily_goal_steps || 10000;
        document.getElementById('dailyGoalBonus').value = data.daily_goal_bonus || 0.1;
    } catch (error) {
        console.error('Failed to load settings:', error);
    }
}

async function handleSettingsUpdate(e) {
    e.preventDefault();

    const settings = {
        reward_rate: parseInt(document.getElementById('rewardRate').value),
        subscription_price: parseFloat(document.getElementById('subscriptionPrice').value),
        daily_goal_steps: parseInt(document.getElementById('dailyGoalSteps').value),
        daily_goal_bonus: parseFloat(document.getElementById('dailyGoalBonus').value)
    };

    try {
        const response = await fetch(`${API_URL}/admin/settings`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify(settings)
        });

        if (!response.ok) throw new Error('Failed to update settings');

        alert('Settings updated successfully!');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Blog Management
async function loadBlogs() {
    const container = document.getElementById('blogsTableContainer');
    container.innerHTML = '<div class="loading">Loading blogs...</div>';

    try {
        const response = await fetch(`${API_URL}/admin/blogs`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to load blogs');

        const blogs = await response.json();

        if (blogs.length === 0) {
            container.innerHTML = '<p style="padding: 20px; text-align: center; color: var(--text-light);">No blogs found</p>';
            return;
        }

        const table = `
            <table>
                <thead>
                    <tr>
                        <th>Title</th>
                        <th>Author</th>
                        <th>Status</th>
                        <th>Created</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${blogs.map(blog => `
                        <tr>
                            <td>${blog.title}</td>
                            <td>${blog.author}</td>
                            <td><span class="badge ${blog.published ? 'badge-success' : 'badge-warning'}">${blog.published ? 'Published' : 'Draft'}</span></td>
                            <td>${new Date(blog.created_at).toLocaleDateString()}</td>
                            <td>
                                <div class="action-buttons">
                                    <button class="btn btn-danger btn-sm" onclick="deleteBlog('${blog.id}')">Delete</button>
                                </div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = `<p style="padding: 20px; color: var(--danger);">Error: ${error.message}</p>`;
    }
}

function openBlogModal() {
    document.getElementById('blogModal').classList.add('active');
}

function closeBlogModal() {
    document.getElementById('blogModal').classList.remove('active');
    document.getElementById('blogForm').reset();
}

async function handleBlogCreate(e) {
    e.preventDefault();

    const blogData = {
        title: document.getElementById('blogTitle').value,
        author: document.getElementById('blogAuthor').value,
        content: document.getElementById('blogContent').value,
        image_url: document.getElementById('blogImage').value || null,
        published: true
    };

    try {
        const response = await fetch(`${API_URL}/admin/blogs`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify(blogData)
        });

        if (!response.ok) throw new Error('Failed to create blog');

        closeBlogModal();
        loadBlogs();
        alert('Blog created successfully!');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function deleteBlog(blogId) {
    if (!confirm('Are you sure you want to delete this blog?')) return;

    try {
        const response = await fetch(`${API_URL}/admin/blogs/${blogId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to delete blog');

        loadBlogs();
        alert('Blog deleted successfully!');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Diet Plan Management
async function loadDietPlans() {
    const container = document.getElementById('dietPlansTableContainer');
    container.innerHTML = '<div class="loading">Loading diet plans...</div>';

    try {
        const response = await fetch(`${API_URL}/admin/diet-plans`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to load diet plans');

        const plans = await response.json();

        if (plans.length === 0) {
            container.innerHTML = '<p style="padding: 20px; text-align: center; color: var(--text-light);">No diet plans found</p>';
            return;
        }

        const table = `
            <table>
                <thead>
                    <tr>
                        <th>Title</th>
                        <th>Calories</th>
                        <th>Created</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${plans.map(plan => `
                        <tr>
                            <td>${plan.title}</td>
                            <td>${plan.total_calories} kcal</td>
                            <td>${new Date(plan.created_at).toLocaleDateString()}</td>
                            <td>
                                <button class="btn btn-danger btn-sm" onclick="deleteDietPlan('${plan.id}')">Delete</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = `<p style="padding: 20px; color: var(--danger);">Error: ${error.message}</p>`;
    }
}

function openDietPlanModal() {
    document.getElementById('dietPlanModal').classList.add('active');
}

function closeDietPlanModal() {
    document.getElementById('dietPlanModal').classList.remove('active');
    document.getElementById('dietPlanForm').reset();
}

async function handleDietPlanCreate(e) {
    e.preventDefault();

    try {
        const meals = JSON.parse(document.getElementById('dietMeals').value);

        const planData = {
            title: document.getElementById('dietTitle').value,
            description: document.getElementById('dietDescription').value,
            total_calories: parseInt(document.getElementById('dietCalories').value),
            meals: meals
        };

        const response = await fetch(`${API_URL}/admin/diet-plans`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify(planData)
        });

        if (!response.ok) throw new Error('Failed to create diet plan');

        closeDietPlanModal();
        loadDietPlans();
        alert('Diet plan created successfully!');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function deleteDietPlan(planId) {
    if (!confirm('Are you sure you want to delete this diet plan?')) return;

    try {
        const response = await fetch(`${API_URL}/admin/diet-plans/${planId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to delete diet plan');

        loadDietPlans();
        alert('Diet plan deleted successfully!');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Advertisement Management
async function loadAds() {
    const container = document.getElementById('adsTableContainer');
    container.innerHTML = '<div class="loading">Loading advertisements...</div>';

    try {
        const response = await fetch(`${API_URL}/admin/advertisements`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to load advertisements');

        const ads = await response.json();

        if (ads.length === 0) {
            container.innerHTML = '<p style="padding: 20px; text-align: center; color: var(--text-light);">No advertisements found</p>';
            return;
        }

        const table = `
            <table>
                <thead>
                    <tr>
                        <th>Title</th>
                        <th>Status</th>
                        <th>Created</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${ads.map(ad => `
                        <tr>
                            <td>${ad.title}</td>
                            <td><span class="badge ${ad.active ? 'badge-success' : 'badge-warning'}">${ad.active ? 'Active' : 'Inactive'}</span></td>
                            <td>${new Date(ad.created_at).toLocaleDateString()}</td>
                            <td>
                                <button class="btn btn-danger btn-sm" onclick="deleteAd('${ad.id}')">Delete</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = `<p style="padding: 20px; color: var(--danger);">Error: ${error.message}</p>`;
    }
}

function openAdModal() {
    document.getElementById('adModal').classList.add('active');
}

function closeAdModal() {
    document.getElementById('adModal').classList.remove('active');
    document.getElementById('adForm').reset();
}

async function handleAdCreate(e) {
    e.preventDefault();

    const adData = {
        title: document.getElementById('adTitle').value,
        description: document.getElementById('adDescription').value,
        image_url: document.getElementById('adImage').value,
        link_url: document.getElementById('adLink').value || null,
        active: true
    };

    try {
        const response = await fetch(`${API_URL}/admin/advertisements`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify(adData)
        });

        if (!response.ok) throw new Error('Failed to create advertisement');

        closeAdModal();
        loadAds();
        alert('Advertisement created successfully!');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function deleteAd(adId) {
    if (!confirm('Are you sure you want to delete this advertisement?')) return;

    try {
        const response = await fetch(`${API_URL}/admin/advertisements/${adId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to delete advertisement');

        loadAds();
        alert('Advertisement deleted successfully!');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// Activity Logs
async function loadLogs() {
    const container = document.getElementById('logsTableContainer');
    container.innerHTML = '<div class="loading">Loading logs...</div>';

    try {
        const response = await fetch(`${API_URL}/admin/dashboard/activity-logs?limit=50`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });

        if (!response.ok) throw new Error('Failed to load logs');

        const logs = await response.json();

        if (logs.length === 0) {
            container.innerHTML = '<p style="padding: 20px; text-align: center; color: var(--text-light);">No activity logs found</p>';
            return;
        }

        const table = `
            <table>
                <thead>
                    <tr>
                        <th>Type</th>
                        <th>User</th>
                        <th>Amount</th>
                        <th>Description</th>
                        <th>Time</th>
                    </tr>
                </thead>
                <tbody>
                    ${logs.map(log => `
                        <tr>
                            <td><span class="badge badge-${log.type === 'earned' ? 'success' : 'warning'}">${log.type}</span></td>
                            <td>${log.user_name}<br><small style="color: var(--text-light);">${log.user_email}</small></td>
                            <td>${log.amount > 0 ? '+' : ''}${log.amount.toFixed(6)} PLSC</td>
                            <td>${log.description}</td>
                            <td>${new Date(log.timestamp).toLocaleString()}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        container.innerHTML = table;
    } catch (error) {
        container.innerHTML = `<p style="padding: 20px; color: var(--danger);">Error: ${error.message}</p>`;
    }
}
