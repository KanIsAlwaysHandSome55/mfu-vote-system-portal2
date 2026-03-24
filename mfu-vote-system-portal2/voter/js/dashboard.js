async function updateVoterDashboardStats() {
    try {
        const response = await fetch('/api/stats');
        if (!response.ok) throw new Error('Failed to fetch stats');
        const data = await response.json();
        
        const totalVoters = data.totalVoters;
        const totalCandidates = data.totalCandidates;
        const totalVotes = data.totalVotes;
        const percentage = totalVoters > 0 ? ((totalVotes / totalVoters) * 100).toFixed(0) : 0;
        
        // Update UI using IDs
        const voterCountEl = document.getElementById('total-voters-count');
        const candidateCountEl = document.getElementById('total-candidates-count');
        const totalVotesEl = document.getElementById('total-votes-count');
        const percentageEl = document.getElementById('voting-percentage');
        
        if (voterCountEl) voterCountEl.innerText = totalVoters.toLocaleString();
        if (candidateCountEl) candidateCountEl.innerText = totalCandidates.toLocaleString();
        if (totalVotesEl) totalVotesEl.innerText = totalVotes.toLocaleString();
        if (percentageEl) percentageEl.innerText = percentage + '%';
    } catch (error) {
        console.error('Error updating dashboard stats:', error);
        
        // Fallback to localStorage if API fails
        const registeredVoters = JSON.parse(localStorage.getItem('registered_voters') || '[]');
        const registeredCandidates = JSON.parse(localStorage.getItem('registered_candidates') || '[]');
        const votes = JSON.parse(localStorage.getItem('votes') || '[]');
        
        const totalVoters = registeredVoters.length;
        const totalCandidates = registeredCandidates.length;
        const totalVotes = votes.length;
        const percentage = totalVoters > 0 ? ((totalVotes / totalVoters) * 100).toFixed(0) : 0;
        
        const voterCountEl = document.getElementById('total-voters-count');
        const candidateCountEl = document.getElementById('total-candidates-count');
        const totalVotesEl = document.getElementById('total-votes-count');
        const percentageEl = document.getElementById('voting-percentage');
        
        if (voterCountEl) voterCountEl.innerText = totalVoters.toLocaleString();
        if (candidateCountEl) candidateCountEl.innerText = totalCandidates.toLocaleString();
        if (totalVotesEl) totalVotesEl.innerText = totalVotes.toLocaleString();
        if (percentageEl) percentageEl.innerText = percentage + '%';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    updateVoterDashboardStats();
    setInterval(updateVoterDashboardStats, 10000);
});
