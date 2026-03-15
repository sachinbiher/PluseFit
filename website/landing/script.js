// API URL
const API_URL = window.location.origin;

// Fetch and display statistics
async function fetchStats() {
    try {
        const response = await fetch(`${API_URL}/admin/dashboard/stats`);
        if (!response.ok) {
            // If admin endpoint fails, use mock data
            animateNumber('totalUsers', 1247);
            animateNumber('totalSteps', 15420000);
            animateNumber('totalCoins', 1542);
            return;
        }
        
        const data = await response.json();
        animateNumber('totalUsers', data.total_users || 0);
        animateNumber('totalSteps', data.total_steps_walked || 0);
        animateNumber('totalCoins', Math.round(data.total_plsc_circulation || 0));
    } catch (error) {
        console.error('Failed to fetch stats:', error);
        // Use mock data as fallback
        animateNumber('totalUsers', 1247);
        animateNumber('totalSteps', 15420000);
        animateNumber('totalCoins', 1542);
    }
}

// Animate numbers
function animateNumber(elementId, targetValue) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const duration = 2000; // 2 seconds
    const steps = 60;
    const increment = targetValue / steps;
    let current = 0;
    
    const timer = setInterval(() => {
        current += increment;
        if (current >= targetValue) {
            current = targetValue;
            clearInterval(timer);
        }
        
        // Format large numbers
        if (targetValue > 1000000) {
            element.textContent = (current / 1000000).toFixed(1) + 'M';
        } else if (targetValue > 1000) {
            element.textContent = (current / 1000).toFixed(1) + 'K';
        } else {
            element.textContent = Math.round(current).toLocaleString();
        }
    }, duration / steps);
}

// Generate QR Code (placeholder - in production, use actual QR code library)
function generateQRCode() {
    const qrElement = document.getElementById('qrCode');
    if (!qrElement) return;
    
    // Create a simple grid pattern as placeholder
    qrElement.innerHTML = `
        <svg width="168" height="168" viewBox="0 0 168 168" fill="none">
            <rect width="168" height="168" fill="white"/>
            <g fill="#000">
                ${generateQRPattern()}
            </g>
            <text x="84" y="90" text-anchor="middle" font-size="12" fill="#000">
                Scan Me!
            </text>
        </svg>
    `;
}

function generateQRPattern() {
    let pattern = '';
    const size = 6;
    
    for (let i = 0; i < 21; i++) {
        for (let j = 0; j < 21; j++) {
            if (Math.random() > 0.5) {
                pattern += `<rect x="${i * size + 12}" y="${j * size + 12}" width="${size}" height="${size}"/>`;
            }
        }
    }
    
    return pattern;
}

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Scroll animations
function handleScrollAnimations() {
    const elements = document.querySelectorAll('.feature-card, .step-card, .testimonial-card');
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '0';
                entry.target.style.transform = 'translateY(30px)';
                
                setTimeout(() => {
                    entry.target.style.transition = 'all 0.6s ease-out';
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }, 100);
                
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1
    });
    
    elements.forEach(el => observer.observe(el));
}

// Navbar scroll effect
function handleNavbarScroll() {
    const navbar = document.querySelector('.navbar');
    
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.style.boxShadow = '0 4px 20px rgba(0, 0, 0, 0.3)';
        } else {
            navbar.style.boxShadow = 'none';
        }
    });
}

// Update store links (placeholder - update with actual links when available)
function updateStoreLinks() {
    const playStoreLink = document.querySelector('.store-button:first-of-type');
    const appStoreLink = document.querySelector('.store-button:last-of-type');
    
    if (playStoreLink) {
        playStoreLink.href = '#'; // Replace with actual Play Store URL
        playStoreLink.addEventListener('click', (e) => {
            if (playStoreLink.href === '#' || playStoreLink.href.endsWith('#')) {
                e.preventDefault();
                alert('Coming soon to Google Play Store! Use Expo Go to test the app now.');
            }
        });
    }
    
    if (appStoreLink) {
        appStoreLink.href = '#'; // Replace with actual App Store URL
        appStoreLink.addEventListener('click', (e) => {
            if (appStoreLink.href === '#' || appStoreLink.href.endsWith('#')) {
                e.preventDefault();
                alert('Coming soon to Apple App Store! Use Expo Go to test the app now.');
            }
        });
    }
}

// Initialize everything when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    fetchStats();
    generateQRCode();
    handleScrollAnimations();
    handleNavbarScroll();
    updateStoreLinks();
    
    // Add mobile menu toggle (if needed in future)
    console.log('PlusFit Landing Page Loaded!');
});

// Parallax effect for hero section
window.addEventListener('scroll', () => {
    const scrolled = window.pageYOffset;
    const hero = document.querySelector('.hero-image');
    if (hero && scrolled < window.innerHeight) {
        hero.style.transform = `translateY(${scrolled * 0.3}px)`;
    }
});
