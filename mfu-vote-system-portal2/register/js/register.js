let verifiedKey = null;

async function verifyKey() {
    const keyCode = document.getElementById('reg-key').value.trim().toUpperCase();
    if (!keyCode) {
        showToast('Please enter a registration key', 'error');
        return;
    }

    try {
        const response = await fetch('/api/auth/verify-key', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: keyCode })
        });
        
        const data = await response.json();
        if (!response.ok) {
            showToast(data.message || 'Invalid registration key', 'error');
            return;
        }

        verifiedKey = data;
        showStepForm();
    } catch (error) {
        console.error(error);
        showToast('Connection error', 'error');
    }
}

function showStepForm() {
    document.getElementById('step-key').classList.add('hidden');
    document.getElementById('step-form').classList.remove('hidden');
    
    const badge = document.getElementById('user-type-badge');
    const idContainer = document.getElementById('id-container');
    const idInput = document.getElementById('reg-id');
    const laserContainer = document.getElementById('laser-id-container');
    const laserInput = document.getElementById('reg-laser-id');
    
    badge.innerText = verifiedKey.type;
    
    if (verifiedKey.type === 'Candidate') {
        badge.classList.remove('bg-orange-50', 'text-[#9A4D40]');
        badge.classList.add('bg-purple-50', 'text-purple-500');
        if (idContainer) idContainer.classList.add('hidden');
        if (idInput) idInput.required = false;
        if (laserContainer) laserContainer.classList.add('hidden');
        if (laserInput) laserInput.required = false;
    } else {
        badge.classList.add('bg-orange-50', 'text-[#9A4D40]');
        badge.classList.remove('bg-purple-50', 'text-purple-500');
        if (idContainer) idContainer.classList.remove('hidden');
        if (idInput) idInput.required = true;
        if (laserContainer) laserContainer.classList.remove('hidden');
        if (laserInput) laserInput.required = true;
    }
}

async function handleRegister(event) {
    event.preventDefault();
    
    const name = document.getElementById('reg-name').value.trim();
    const username = document.getElementById('reg-username').value.trim();
    const id = document.getElementById('reg-id').value.trim();
    const laserId = document.getElementById('reg-laser-id').value.trim();
    const password = document.getElementById('reg-password').value.trim();
    
    if (!name || !username || !password || (verifiedKey.type === 'Voter' && (!id || !laserId))) {
        showToast('Please fill in all fields', 'error');
        return;
    }

    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                username,
                id: verifiedKey.type === 'Voter' ? id : username,
                laserId,
                password,
                keyId: verifiedKey.id,
                type: verifiedKey.type
            })
        });

        const data = await response.json();
        if (!response.ok) {
            showToast(data.message || 'Registration failed', 'error');
            return;
        }

        showToast(data.message || 'Registration successful!', 'success');
        
        // Redirect after a short delay
        setTimeout(() => {
            const redirectPath = verifiedKey.type === 'Voter' ? '/voter/login.html' : '/candidates/login.html';
            window.location.href = redirectPath;
        }, 1500);
    } catch (error) {
        console.error(error);
        showToast('Connection error', 'error');
    }
}
