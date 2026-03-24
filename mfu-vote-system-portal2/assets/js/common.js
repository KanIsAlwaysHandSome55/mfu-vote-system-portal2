lucide.createIcons();

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('main-content');
    if (sidebar && mainContent) {
        sidebar.classList.toggle('collapsed');
        mainContent.classList.toggle('expanded');
    }
}

function toggleDropdown() {
    const dropdown = document.getElementById('profile-dropdown');
    if (dropdown) {
        dropdown.classList.toggle('show');
    }
}

// Toast Notification System
function showToast(message, type = 'success') {
    // Remove existing toast if any
    const existingToast = document.getElementById('toast-notification');
    if (existingToast) existingToast.remove();

    const toast = document.createElement('div');
    toast.id = 'toast-notification';
    toast.className = `fixed bottom-8 right-8 z-[100] px-6 py-4 rounded-2xl shadow-2xl border flex items-center gap-3 animate-in slide-in-from-bottom-10 duration-300 ${
        type === 'success' ? 'bg-white border-green-100 text-green-700' : 'bg-white border-red-100 text-red-700'
    }`;
    
    const icon = type === 'success' ? 'check-circle' : 'alert-circle';
    toast.innerHTML = `
        <i data-lucide="${icon}" class="w-5 h-5"></i>
        <span class="text-sm font-bold">${message}</span>
    `;
    
    document.body.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
        toast.classList.add('animate-out', 'fade-out', 'slide-out-to-bottom-10');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Close dropdown when clicking outside
window.addEventListener('click', function(event) {
    if (!event.target.closest('.relative')) {
        const dropdowns = document.getElementsByClassName("dropdown-content");
        for (let i = 0; i < dropdowns.length; i++) {
            const openDropdown = dropdowns[i];
            if (openDropdown.classList.contains('show')) {
                openDropdown.classList.remove('show');
            }
        }
    }
});

// Update User Display Name
function updateUserDisplay() {
    const userDisplayName = document.getElementById('user-display-name');
    if (userDisplayName) {
        const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
        if (currentUser.name) {
            userDisplayName.innerText = currentUser.name;
        } else {
            userDisplayName.innerText = 'Guest';
        }
    }
}

function handleLogout(event) {
    if (event) event.preventDefault();
    localStorage.removeItem('currentUser');
    // Clear other sessions if any
    sessionStorage.removeItem('voter_session');
    sessionStorage.removeItem('candidate_session');
    
    // Redirect to the root "Select your role" page
    window.location.href = '/index.html';
}

async function checkDBStatus() {
    const container = document.getElementById('db-status-container');
    if (!container) {
        const div = document.createElement('div');
        div.id = 'db-status-container';
        div.className = 'fixed bottom-4 right-4 z-50';
        div.innerHTML = `
            <div id="db-status" class="px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest shadow-lg flex items-center gap-2 bg-gray-200 text-gray-500 animate-pulse">
                <div class="w-2 h-2 rounded-full bg-gray-400"></div>
                Checking Database...
            </div>
        `;
        document.body.appendChild(div);
    }

    try {
        const response = await fetch('/api/health');
        const data = await response.json();
        const statusEl = document.getElementById('db-status');
        if (!statusEl) return;
        
        if (data.database === 'connected') {
            statusEl.innerHTML = '<div class="w-2 h-2 rounded-full bg-green-500"></div> Database: Connected';
            statusEl.className = 'px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest shadow-lg flex items-center gap-2 bg-green-50 text-green-600 border border-green-100';
        } else {
            statusEl.innerHTML = '<div class="w-2 h-2 rounded-full bg-orange-500"></div> Database: Demo Mode (In-Memory)';
            statusEl.className = 'px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest shadow-lg flex items-center gap-2 bg-orange-50 text-orange-600 border border-orange-100';
            statusEl.title = "To use real MySQL, configure DB_HOST, DB_USER, etc. in Settings.";
            
            // Show a one-time toast warning if in demo mode
            if (!sessionStorage.getItem('demo_warning_shown')) {
                setTimeout(() => {
                    showToast('Running in Demo Mode (No MySQL Connection)', 'error');
                    sessionStorage.setItem('demo_warning_shown', 'true');
                }, 1000);
            }
        }
    } catch (e) {
        console.error(e);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    updateUserDisplay();
    checkDBStatus();
});
