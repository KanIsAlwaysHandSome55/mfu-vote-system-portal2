let currentCandidate = null;
let experiences = [];
let currentExpImage = null;

document.addEventListener('DOMContentLoaded', () => {
    loadProfile();
});

async function loadProfile() {
    const session = JSON.parse(sessionStorage.getItem('candidate_session'));
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    try {
        // Fetch full candidate profile from server
        const profileRes = await fetch(`/api/candidates/${session.id}`);
        if (!profileRes.ok) throw new Error('Failed to fetch profile');
        currentCandidate = await profileRes.json();

        // Fetch experiences
        const expRes = await fetch(`/api/candidates/${session.id}/experiences`);
        experiences = await expRes.json();
        
        // Fill basic info
        document.getElementById('user-display-name').innerText = currentCandidate.name;
        document.getElementById('profile-name').value = currentCandidate.name || '';
        document.getElementById('profile-party').value = currentCandidate.party_name || '';
        document.getElementById('profile-faculty').value = currentCandidate.faculty || '';
        document.getElementById('profile-policy').value = currentCandidate.policy || '';
        
        if (currentCandidate.profile_image) {
            document.getElementById('profile-preview').src = currentCandidate.profile_image;
            document.getElementById('profile-preview').classList.remove('opacity-40');
        }

        renderExperiences();
    } catch (error) {
        console.error('Error loading profile:', error);
        showToast('Failed to load profile data', 'error');
    }
}

function renderExperiences() {
    const container = document.getElementById('experience-container');
    if (!container) return;
    
    if (experiences.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-10 text-center text-gray-400 border-2 border-dashed border-gray-100 rounded-[2rem]">
                <i data-lucide="award" class="w-12 h-12 mx-auto mb-3 opacity-20"></i>
                <p class="text-sm font-bold uppercase tracking-widest">No experiences added yet</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    container.innerHTML = experiences.map(exp => `
        <div class="bg-gray-50 rounded-3xl p-6 border border-gray-100 space-y-4 group hover:border-[#9A4D40]/30 transition-all">
            ${exp.image_url ? `
                <div class="aspect-video rounded-2xl overflow-hidden border border-gray-100">
                    <img src="${exp.image_url}" alt="${exp.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer">
                </div>
            ` : ''}
            <div class="space-y-2">
                <div class="flex items-start justify-between">
                    <h4 class="font-bold text-gray-800 leading-tight">${exp.title}</h4>
                    <button onclick="deleteExperience(${exp.id})" class="p-1.5 text-gray-300 hover:text-red-500 transition-colors">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
                <p class="text-xs text-gray-500 leading-relaxed">${exp.description || 'No description'}</p>
            </div>
        </div>
    `).join('');
    
    lucide.createIcons();
}

function openExperienceModal() {
    document.getElementById('experience-modal').classList.remove('hidden');
    document.getElementById('experience-form').reset();
    document.getElementById('exp-preview').classList.add('hidden');
    document.getElementById('exp-upload-placeholder').classList.remove('hidden');
    currentExpImage = null;
}

function closeExperienceModal() {
    document.getElementById('experience-modal').classList.add('hidden');
}

function handleExpImagePreview(event) {
    const file = event.target.files[0];
    if (!file) return;

    resizeImage(file, 1200, 800, 0.7, (base64) => {
        const preview = document.getElementById('exp-preview');
        preview.src = base64;
        preview.classList.remove('hidden');
        document.getElementById('exp-upload-placeholder').classList.add('hidden');
        currentExpImage = base64;
    });
}

document.getElementById('experience-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('exp-title').value.trim();
    const description = document.getElementById('exp-desc').value.trim();
    const session = JSON.parse(sessionStorage.getItem('candidate_session'));

    if (!title) return;

    try {
        const response = await fetch(`/api/candidates/${session.id}/experiences`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title,
                description,
                image_url: currentExpImage
            })
        });

        if (!response.ok) throw new Error('Failed to add experience');
        
        showToast('Experience added successfully!', 'success');
        closeExperienceModal();
        loadProfile(); // Reload to show new experience
    } catch (error) {
        console.error(error);
        showToast('Failed to add experience', 'error');
    }
});

async function deleteExperience(id) {
    if (!confirm('Are you sure you want to delete this experience?')) return;
    
    try {
        const response = await fetch(`/api/candidates/experiences/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error('Failed to delete experience');
        
        showToast('Experience deleted', 'success');
        loadProfile();
    } catch (error) {
        console.error(error);
        showToast('Failed to delete experience', 'error');
    }
}

function handleProfileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    resizeImage(file, 800, 800, 0.7, (base64) => {
        document.getElementById('profile-preview').src = base64;
        document.getElementById('profile-preview').classList.remove('opacity-40');
        currentCandidate.profile_image = base64;
    });
}

function resizeImage(file, maxWidth, maxHeight, quality, callback) {
    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxWidth) {
                    height *= maxWidth / width;
                    width = maxWidth;
                }
            } else {
                if (height > maxHeight) {
                    width *= maxHeight / height;
                    height = maxHeight;
                }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            
            const base64 = canvas.toDataURL('image/jpeg', quality);
            callback(base64);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

async function saveProfile() {
    const name = document.getElementById('profile-name').value.trim();
    const party = document.getElementById('profile-party').value.trim();
    const faculty = document.getElementById('profile-faculty').value.trim();
    const policy = document.getElementById('profile-policy').value.trim();

    if (!name) {
        showToast('Name is required', 'error');
        return;
    }

    try {
        const response = await fetch(`/api/candidates/${currentCandidate.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                party_name: party,
                faculty,
                policy,
                profile_image: currentCandidate.profile_image
            })
        });

        if (!response.ok) throw new Error('Failed to save profile');

        // Update session name if changed
        const session = JSON.parse(sessionStorage.getItem('candidate_session'));
        session.name = name;
        sessionStorage.setItem('candidate_session', JSON.stringify(session));
        document.getElementById('user-display-name').innerText = name;

        showToast('Profile updated successfully!', 'success');
    } catch (error) {
        console.error('Error saving profile:', error);
        showToast('Error saving profile', 'error');
    }
}
