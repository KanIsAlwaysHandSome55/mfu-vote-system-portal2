function updateDashboardStats() {
    const registeredVoters = JSON.parse(localStorage.getItem('registered_voters') || '[]');
    const registeredCandidates = JSON.parse(localStorage.getItem('registered_candidates') || '[]');
    const votes = JSON.parse(localStorage.getItem('votes') || '[]');
    
    // Initial hardcoded counts from user-manage.js
    const initialVotersCount = 0; 
    const initialCandidatesCount = 0; 
    
    const totalVoters = initialVotersCount + registeredVoters.length;
    const totalCandidates = initialCandidatesCount + registeredCandidates.length;
    const totalVotes = votes.length;
    const percentage = totalVoters > 0 ? ((totalVotes / totalVoters) * 100).toFixed(1) : 0;
    
    // Update UI using IDs
    const voterCountEl = document.getElementById('total-voters-count');
    const candidateCountEl = document.getElementById('total-candidates-count');
    const totalVotesEl = document.getElementById('total-votes-count');
    const percentageEl = document.getElementById('voting-percentage');
    
    if (voterCountEl) voterCountEl.innerText = totalVoters.toLocaleString();
    if (candidateCountEl) candidateCountEl.innerText = totalCandidates.toLocaleString();
    if (totalVotesEl) totalVotesEl.innerText = totalVotes.toLocaleString();
    if (percentageEl) percentageEl.innerText = percentage + '%';
}

function initVotingSettings() {
    const settings = JSON.parse(localStorage.getItem('voting_settings') || '{}');
    const startInput = document.getElementById('voting-start');
    const endInput = document.getElementById('voting-end');

    if (settings.start) startInput.value = settings.start;
    if (settings.end) endInput.value = settings.end;
    
    const isOpen = settings.status !== 'closed';
    updateManualControlUI(isOpen);
}

function updateManualControlUI(isOpen) {
    const btn = document.getElementById('manual-toggle-switch');
    const dot = document.getElementById('toggle-dot');
    const statusText = document.getElementById('voting-status-text');
    if (!btn || !dot || !statusText) return;
    
    if (isOpen) {
        btn.classList.remove('bg-gray-300');
        btn.classList.add('bg-green-500');
        dot.style.transform = 'translateX(24px)';
        statusText.innerText = 'Voting is Open';
        statusText.className = 'text-sm font-bold text-green-600';
    } else {
        btn.classList.remove('bg-green-500');
        btn.classList.add('bg-gray-300');
        dot.style.transform = 'translateX(4px)';
        statusText.innerText = 'Voting is Closed';
        statusText.className = 'text-sm font-bold text-gray-500';
    }
}

function toggleManualVoting() {
    const settings = JSON.parse(localStorage.getItem('voting_settings') || '{}');
    const currentlyOpen = settings.status !== 'closed';
    const newStatus = !currentlyOpen;
    
    settings.status = newStatus ? 'open' : 'closed';
    localStorage.setItem('voting_settings', JSON.stringify(settings));
    updateManualControlUI(newStatus);
    
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{ "name": "System" }');
    logActivity(currentUser.name, `Voting manually ${newStatus ? 'opened' : 'closed'}`);
    renderRecentActivity();
}

function saveVotingSchedule() {
    const start = document.getElementById('voting-start').value;
    const end = document.getElementById('voting-end').value;
    
    if (!start || !end) {
        alert('Please set both start and end times');
        return;
    }
    
    const settings = JSON.parse(localStorage.getItem('voting_settings') || '{}');
    settings.start = start;
    settings.end = end;
    localStorage.setItem('voting_settings', JSON.stringify(settings));
    
    alert('Voting schedule saved successfully');
    logActivity('System', 'Voting schedule updated');
    renderRecentActivity();
}

function manualCloseVoting() {
    // This function is now replaced by toggleManualVoting
    toggleManualVoting();
}

function renderRecentActivity() {
    const activities = JSON.parse(localStorage.getItem('system_activities') || '[]');
    const tbody = document.getElementById('recent-activity-body');
    if (!tbody) return;
    
    if (activities.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" class="px-8 py-10 text-center text-gray-400 text-sm italic">No recent activity</td></tr>`;
        return;
    }
    
    tbody.innerHTML = activities.slice(-10).reverse().map(act => `
        <tr class="hover:bg-gray-50/50 transition-colors">
            <td class="px-8 py-5">
                <div class="flex items-center gap-3">
                    <div class="w-2 h-2 rounded-full ${getActivityColor(act.type)}"></div>
                    <span class="text-sm font-medium text-gray-700">${act.event}</span>
                </div>
            </td>
            <td class="px-8 py-5 text-sm text-gray-500">${act.user}</td>
            <td class="px-8 py-5 text-sm text-gray-400">${formatTimeAgo(act.timestamp)}</td>
        </tr>
    `).join('');
}

function getActivityColor(type) {
    switch(type) {
        case 'vote': return 'bg-green-500';
        case 'profile': return 'bg-blue-500';
        case 'system': return 'bg-orange-500';
        default: return 'bg-gray-400';
    }
}

function formatTimeAgo(timestamp) {
    const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return new Date(timestamp).toLocaleDateString();
}

// Global log function to be used by other pages
function logActivity(user, event, type = 'system') {
    const activities = JSON.parse(localStorage.getItem('system_activities') || '[]');
    activities.push({
        user,
        event,
        type,
        timestamp: new Date().toISOString()
    });
    localStorage.setItem('system_activities', JSON.stringify(activities));
}

// Reset functionality
function openResetModal() {
    const modal = document.getElementById('reset-modal');
    if (modal) {
        modal.classList.remove('hidden');
        lucide.createIcons();
    }
}

function closeResetModal() {
    const modal = document.getElementById('reset-modal');
    if (modal) modal.classList.add('hidden');
}

function resetAllVotes() {
    // Clear votes and activities
    localStorage.removeItem('votes');
    localStorage.removeItem('system_activities');
    
    // Reset voting settings to default (closed)
    const settings = JSON.parse(localStorage.getItem('voting_settings') || '{}');
    settings.status = 'closed';
    localStorage.setItem('voting_settings', JSON.stringify(settings));
    
    // Update UI
    updateDashboardStats();
    initVotingSettings();
    renderRecentActivity();
    closeResetModal();
    
    if (typeof showToast === 'function') {
        showToast('All votes and activities have been reset.', 'success');
    } else {
        alert('All votes and activities have been reset.');
    }
    
    // Log the reset action (after clearing)
    logActivity('Admin', 'System reset performed');
    renderRecentActivity();
}

document.addEventListener('DOMContentLoaded', () => {
    updateDashboardStats();
    initVotingSettings();
    renderRecentActivity();
    
    // Refresh activity every 30 seconds
    setInterval(updateDashboardStats, 10000);
    setInterval(renderRecentActivity, 30000);
});
