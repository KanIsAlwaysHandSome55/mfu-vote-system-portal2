let candidates = {};

async function loadAllCandidates() {
    try {
        const response = await fetch('/api/candidates');
        if (!response.ok) throw new Error('Failed to fetch candidates');
        const data = await response.json();
        
        const all = {};
        data.forEach((c, index) => {
            all[c.id] = {
                id: c.id,
                name: c.name,
                faculty: c.faculty || 'Candidate',
                partyName: c.party_name || 'Independent',
                img: c.profile_image || `https://picsum.photos/seed/${c.id}/400/300`,
                number: `MFU - ${index + 1}`,
                policy: c.policy || '',
                experience: []
            };
        });
        
        // Fallback to localStorage for any legacy data
        const registered = JSON.parse(localStorage.getItem('registered_candidates') || '[]');
        registered.forEach((c, index) => {
            if (c.status === 'Active' && !all[c.id]) {
                const id = `reg_${c.id}`;
                all[id] = {
                    id: c.id,
                    name: c.name,
                    faculty: c.faculty || 'Registered Candidate',
                    partyName: c.partyName || 'Independent',
                    img: c.profileImage || `https://picsum.photos/seed/${c.id}/400/300`,
                    number: `MFU - ${index + 1 + data.length}`,
                    policy: c.policy || '',
                    experience: c.experience || []
                };
            }
        });

        candidates = all;
        return all;
    } catch (error) {
        console.error('Error loading candidates:', error);
        return {};
    }
}

async function renderCandidatesGrid(searchTerm = '') {
    const grid = document.getElementById('candidates-grid');
    if (!grid) return;
    
    // Ensure candidates are loaded
    if (Object.keys(candidates).length === 0) {
        await loadAllCandidates();
    }
    
    const isVotePage = window.location.pathname.includes('vote.html');
    const term = searchTerm.toLowerCase();
    
    const filteredCandidates = Object.entries(candidates).filter(([id, c]) => {
        return c.name.toLowerCase().includes(term) || c.number.toLowerCase().includes(term);
    });

    if (filteredCandidates.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full py-20 text-center space-y-4">
                <div class="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto text-gray-400">
                    <i data-lucide="search-x" class="w-10 h-10"></i>
                </div>
                <p class="text-gray-500 font-medium">No candidates found matching "${searchTerm}"</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }
    
    grid.innerHTML = filteredCandidates.map(([id, c]) => `
        <div class="bg-white rounded-[2rem] p-6 shadow-sm border border-gray-100 flex flex-col items-center text-center space-y-4 hover:shadow-md transition-all">
            <div class="w-full aspect-[4/3] rounded-2xl overflow-hidden bg-gray-100">
                <img src="${c.img}" alt="${c.name}" class="w-full h-full object-cover" referrerPolicy="no-referrer">
            </div>
            <div>
                <h3 class="text-xl font-bold text-gray-800">${c.name}</h3>
                <p class="text-sm font-black text-[#9A4D40] uppercase tracking-widest">${c.partyName}</p>
                <p class="text-xs font-medium text-gray-400 mt-1">${c.faculty}</p>
            </div>
            <div class="flex gap-3 w-full">
                ${!isVotePage ? `<button onclick="showDetail('${id}')" class="flex-1 py-2.5 border border-[#9A4D40] text-[#9A4D40] rounded-xl font-bold text-sm hover:bg-orange-50 transition-colors">VIEW</button>` : ''}
                ${isVotePage ? `<button onclick="showConfirm('${id}')" class="flex-1 py-2.5 bg-[#9A4D40] text-white rounded-xl font-bold text-sm hover:bg-[#853f34] transition-all">VOTE</button>` : ''}
            </div>
        </div>
    `).join('');
}

// Call render on load
document.addEventListener('DOMContentLoaded', async () => {
    await renderCandidatesGrid();
    lucide.createIcons();
});

function showView(viewId) {
    const gridView = document.getElementById('grid-view');
    const detailView = document.getElementById('detail-view');
    const confirmView = document.getElementById('confirm-view');
    
    if (gridView) gridView.classList.add('hidden');
    if (detailView) detailView.classList.add('hidden');
    if (confirmView) confirmView.classList.add('hidden');
    
    const targetView = document.getElementById(viewId);
    if (targetView) targetView.classList.remove('hidden');
    window.scrollTo(0, 0);
}

async function showDetail(id) {
    const c = candidates[id];
    if (!c) return;

    // Fetch experiences for this candidate if not already loaded or if it's an API candidate
    if (c.id && !id.startsWith('reg_')) {
        try {
            const expRes = await fetch(`/api/candidates/${c.id}/experiences`);
            if (expRes.ok) {
                const exps = await expRes.json();
                c.experience = exps.map(e => e.image_url).filter(url => !!url);
            }
        } catch (e) {
            console.error('Error fetching experiences:', e);
        }
    }

    const img = document.getElementById('detail-img');
    const name = document.getElementById('detail-name');
    const faculty = document.getElementById('detail-faculty');
    const number = document.getElementById('detail-number');
    const expContainer = document.querySelector('.lg\\:col-span-4 .space-y-6');
    const policyContainer = document.querySelector('.prose');
    
    if (img) img.src = c.img;
    if (name) name.innerText = c.name;
    if (faculty) faculty.innerText = `${c.faculty} | ${c.partyName}`;
    if (number) number.innerText = c.number;

    // Render Experience
    if (expContainer) {
        if (c.experience && c.experience.length > 0) {
            expContainer.innerHTML = `
                <div class="grid grid-cols-2 gap-4">
                    ${c.experience.map(expImg => `
                        <div class="aspect-square rounded-2xl overflow-hidden border border-gray-100">
                            <img src="${expImg}" class="w-full h-full object-cover" referrerPolicy="no-referrer">
                        </div>
                    `).join('')}
                </div>
            `;
        } else {
            expContainer.innerHTML = `
                <p class="text-sm text-gray-400 italic">No experience added yet.</p>
            `;
        }
    }

    // Render Policy
    if (policyContainer) {
        policyContainer.innerHTML = `
            <p class="font-bold text-gray-900 text-lg">Policy & Vision</p>
            <div class="text-gray-600 whitespace-pre-line">${c.policy || 'No policy provided.'}</div>
        `;
    }

    const actionContainer = document.getElementById('detail-action-container');
    if (actionContainer) {
        const isVotePage = window.location.pathname.includes('vote.html');
        if (isVotePage) {
            actionContainer.innerHTML = `
                <button onclick="showConfirm('${id}')" class="bg-[#9A4D40] text-white px-8 py-4 rounded-2xl font-bold text-lg hover:bg-[#853f34] transition-all shadow-lg shadow-orange-900/20">
                    VOTE FOR THIS CANDIDATE
                </button>
            `;
        } else {
            actionContainer.innerHTML = '';
        }
    }

    showView('detail-view');
}

let selectedCandidateId = null;

function showConfirm(id) {
    selectedCandidateId = id;
    const c = candidates[id];
    if (!c) return;
    const img = document.getElementById('confirm-img');
    const name = document.getElementById('confirm-name');
    const faculty = document.getElementById('confirm-faculty');
    const number = document.getElementById('confirm-number');
    
    if (img) img.src = c.img;
    if (name) name.innerText = c.name;
    if (faculty) faculty.innerText = `${c.faculty} | ${c.partyName}`;
    if (number) number.innerText = c.number;
    showView('confirm-view');
}

async function submitVote() {
    const checkbox = document.querySelector('input[type="checkbox"]');
    if (!checkbox || !checkbox.checked) {
        showToast('Please confirm your selection by checking the box.', 'error');
        return;
    }

    // Check voting status
    const settings = JSON.parse(localStorage.getItem('voting_settings') || '{}');
    const now = new Date();
    
    if (settings.status === 'closed') {
        showToast('Voting is currently closed by Administrator.', 'error');
        return;
    }
    
    if (settings.start && new Date(settings.start) > now) {
        showToast('Voting has not started yet.', 'error');
        return;
    }
    
    if (settings.end && new Date(settings.end) < now) {
        showToast('Voting has already ended.', 'error');
        return;
    }

    const session = JSON.parse(sessionStorage.getItem('voter_session'));
    if (!session) {
        showToast('You must be logged in to vote.', 'error');
        return;
    }

    try {
        const candidate = candidates[selectedCandidateId];
        const response = await fetch('/api/votes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                voterId: session.id,
                candidateId: selectedCandidateId
            })
        });

        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.message || 'Failed to submit vote');
        }

        // Log activity for admin
        const activities = JSON.parse(localStorage.getItem('system_activities') || '[]');
        activities.push({
            user: session.name,
            event: 'Voted for ' + (candidate ? candidate.name : 'Candidate'),
            type: 'vote',
            timestamp: new Date().toISOString()
        });
        localStorage.setItem('system_activities', JSON.stringify(activities));

        showToast('Vote Submitted Successfully!', 'success');
        
        setTimeout(() => {
            window.location.href = 'history.html';
        }, 1500);
    } catch (error) {
        showToast(error.message, 'error');
    }
}
