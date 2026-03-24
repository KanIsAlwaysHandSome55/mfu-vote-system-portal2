let selectedKeyType = 'Voter';

// Keys management
async function loadKeys() {
    try {
        const response = await fetch('/api/admin/keys');
        const keys = await response.json();
        renderKeys(keys);
    } catch (error) {
        console.error(error);
    }
}

function renderKeys(keys) {
    const container = document.getElementById('keys-container');
    const keyCountEl = document.getElementById('key-count');
    
    if (!container) return;

    const activeKeys = keys.filter(k => !k.used);
    keyCountEl.innerText = `${activeKeys.length} Active Keys`;

    if (activeKeys.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-6 text-center text-gray-400 italic text-sm">
                No active registration keys. Generate one to allow users to register.
            </div>
        `;
        return;
    }

    container.innerHTML = activeKeys.map(key => `
        <div class="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex items-center justify-between group hover:border-[#9A4D40]/30 transition-all">
            <div class="space-y-1">
                <div class="flex items-center gap-2">
                    <span class="text-xs font-black ${key.type === 'Voter' ? 'text-blue-500' : 'text-purple-500'} uppercase tracking-widest">${key.type}</span>
                    <span class="text-[10px] text-gray-400 font-bold">${new Date(key.created_at || key.createdAt || Date.now()).toLocaleDateString()}</span>
                </div>
                <p class="text-lg font-black text-gray-700 font-mono tracking-wider">${key.code}</p>
            </div>
            <div class="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onclick="copyKey('${key.code}')" class="p-2 text-gray-400 hover:text-[#9A4D40] hover:bg-white rounded-lg transition-all shadow-sm" title="Copy Key">
                    <i data-lucide="copy" class="w-4 h-4"></i>
                </button>
                <button onclick="deleteKey('${key.id}')" class="p-2 text-gray-400 hover:text-red-500 hover:bg-white rounded-lg transition-all shadow-sm" title="Delete Key">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
            </div>
        </div>
    `).join('');
    
    lucide.createIcons();
}

function openKeyModal() {
    document.getElementById('key-modal').classList.remove('hidden');
}

function closeKeyModal() {
    document.getElementById('key-modal').classList.add('hidden');
}

function selectKeyType(type) {
    selectedKeyType = type;
    document.querySelectorAll('.key-type-btn').forEach(btn => {
        btn.classList.remove('active', 'border-[#9A4D40]', 'bg-orange-50', 'text-[#9A4D40]');
        btn.classList.add('border-gray-100', 'text-gray-400');
    });
    
    const activeBtn = document.getElementById(`key-type-${type.toLowerCase()}`);
    activeBtn.classList.remove('border-gray-100', 'text-gray-400');
    activeBtn.classList.add('active', 'border-[#9A4D40]', 'bg-orange-50', 'text-[#9A4D40]');
}

async function generateKey() {
    try {
        const response = await fetch('/api/admin/keys', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: selectedKeyType })
        });
        
        const data = await response.json();
        if (!response.ok) {
            const errorMsg = data.error ? `Database Error: ${data.error}` : (data.message || 'Failed to generate key');
            throw new Error(errorMsg);
        }
        
        loadKeys();
        closeKeyModal();
        showToast(`Generated ${selectedKeyType} key: ${data.code}`, 'success');
    } catch (error) {
        console.error('Generate Key Error:', error);
        showToast(error.message || 'Failed to generate key', 'error');
    }
}

function copyKey(code) {
    navigator.clipboard.writeText(code).then(() => {
        showToast('Key copied to clipboard', 'success');
    });
}

async function deleteKey(id) {
    if (!confirm('Are you sure you want to delete this key?')) return;
    try {
        const response = await fetch(`/api/admin/keys/${id}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('Failed to delete key');
        loadKeys();
        showToast('Key deleted', 'success');
    } catch (error) {
        console.error(error);
        showToast('Failed to delete key', 'error');
    }
}

let users = [];

let currentUsers = [];
let currentFilter = 'all';
let searchQuery = '';

async function loadUsers() {
    try {
        const response = await fetch('/api/admin/users');
        const data = await response.json();
        currentUsers = data.map(u => ({
            ...u,
            status: u.status === 'Active' ? 'En' : 'dis',
            citizenId: u.citizen_id || '-',
            laserId: u.laser_id || '-'
        }));
        renderUserTable();
    } catch (error) {
        console.error('Error loading users:', error);
    }
}

function renderUserTable() {
    const tableBody = document.getElementById('user-table-body');
    if (!tableBody) return;
    const filteredUsers = currentUsers.filter(user => {
        const matchesFilter = currentFilter === 'all' || user.type === currentFilter;
        const matchesSearch = user.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             (user.citizenId && user.citizenId.toLowerCase().includes(searchQuery.toLowerCase()));
        return matchesFilter && matchesSearch;
    });
    tableBody.innerHTML = filteredUsers.map(user => `
        <tr class="border-b border-gray-50 hover:bg-gray-50 transition-colors group">
            <td class="px-6 py-4"><input type="checkbox" class="user-checkbox rounded border-gray-300 text-[#9A4D40] focus:ring-[#9A4D40]" data-id="${user.id}" data-type="${user.type}"></td>
            <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-400">${user.name.charAt(0)}</div>
                    <div>
                        <div class="text-sm font-medium text-gray-700">${user.name}</div>
                        <div class="text-[10px] text-gray-400 font-bold uppercase tracking-wider">ID: ${user.id}</div>
                    </div>
                </div>
            </td>
            <td class="px-6 py-4">
                <div class="space-y-1">
                    <div class="text-xs font-bold text-gray-700">${user.citizenId}</div>
                    <div class="text-[10px] text-gray-400 font-medium">Laser: ${user.laserId}</div>
                </div>
            </td>
            <td class="px-6 py-4"><span class="text-sm text-gray-500">${user.type}</span></td>
            <td class="px-6 py-4"><span class="px-2 py-1 rounded-md text-[10px] font-bold uppercase ${user.status === 'En' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">${user.status === 'En' ? 'Active' : 'Disabled'}</span></td>
            <td class="px-6 py-4 text-right">
                <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onclick="toggleStatus('${user.id}')" class="p-1.5 text-gray-400 hover:text-[#9A4D40] transition-colors" title="${user.status === 'En' ? 'Disable' : 'Enable'}">
                        <i data-lucide="${user.status === 'En' ? 'slash' : 'check-circle'}" class="w-4 h-4"></i>
                    </button>
                    <button onclick="editUser('${user.id}')" class="p-1.5 text-gray-400 hover:text-blue-500 transition-colors" title="Edit">
                        <i data-lucide="edit-3" class="w-4 h-4"></i>
                    </button>
                    <button onclick="deleteUser('${user.id}')" class="p-1.5 text-gray-400 hover:text-red-500 transition-colors" title="Delete">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
    lucide.createIcons();
    
    // Reset select all checkbox
    const selectAll = document.getElementById('select-all');
    if (selectAll) selectAll.checked = false;
    updateDeleteSelectedBtn();
}

function toggleSelectAll() {
    const selectAll = document.getElementById('select-all');
    const checkboxes = document.querySelectorAll('.user-checkbox');
    checkboxes.forEach(cb => cb.checked = selectAll.checked);
    updateDeleteSelectedBtn();
}

function updateDeleteSelectedBtn() {
    const checkboxes = document.querySelectorAll('.user-checkbox:checked');
    const deleteBtn = document.getElementById('delete-selected-btn');
    if (deleteBtn) {
        if (checkboxes.length > 0) {
            deleteBtn.classList.remove('hidden');
            deleteBtn.innerText = `DELETE SELECTED (${checkboxes.length})`;
        } else {
            deleteBtn.classList.add('hidden');
        }
    }
}

// Add event listener for checkboxes
document.addEventListener('change', (e) => {
    if (e.target.classList.contains('user-checkbox')) {
        updateDeleteSelectedBtn();
    }
});

async function deleteSelectedUsers() {
    const checkboxes = document.querySelectorAll('.user-checkbox:checked');
    if (checkboxes.length === 0) return;
    
    if (confirm(`Are you sure you want to delete ${checkboxes.length} selected users?`)) {
        for (const cb of checkboxes) {
            const id = cb.dataset.id;
            try {
                await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });
            } catch (error) {
                console.error(error);
            }
        }
        
        loadUsers();
        showToast(`Deleted ${checkboxes.length} users successfully`);
    }
}

function editUser(id) {
    const user = currentUsers.find(u => u.id === id);
    if (!user) return;
    
    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-user-type').value = user.type;
    document.getElementById('edit-user-name').value = user.name;
    document.getElementById('edit-user-password').value = ''; // Clear password field
    
    const modal = document.getElementById('edit-modal');
    if (modal) {
        modal.classList.remove('hidden');
        lucide.createIcons();
    }
}

function closeEditModal() {
    const modal = document.getElementById('edit-modal');
    if (modal) modal.classList.add('hidden');
}

document.getElementById('edit-user-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-user-id').value;
    const name = document.getElementById('edit-user-name').value;
    const password = document.getElementById('edit-user-password').value;
    
    try {
        const response = await fetch(`/api/admin/users/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, password })
        });
        
        if (!response.ok) throw new Error('Failed to update user');
        
        loadUsers();
        closeEditModal();
        showToast('User updated successfully!', 'success');
    } catch (error) {
        console.error(error);
        showToast('Failed to update user', 'error');
    }
});

let userToDelete = null;

async function deleteUser(id) {
    if (!confirm('Are you sure you want to delete this user?')) return;
    try {
        const response = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('Failed to delete user');
        loadUsers();
        showToast('User deleted successfully');
    } catch (error) {
        console.error(error);
        showToast('Failed to delete user', 'error');
    }
}

function closeDeleteModal() {
    const modal = document.getElementById('delete-modal');
    if (modal) modal.classList.add('hidden');
    userToDelete = null;
}

document.getElementById('confirm-delete-btn')?.addEventListener('click', () => {
    if (userToDelete !== null) {
        const index = currentUsers.findIndex(u => u.id === userToDelete);
        if (index !== -1) {
            const user = currentUsers[index];
            currentUsers.splice(index, 1);
            
            // Also remove from localStorage if it exists there
            const storageKey = user.type === 'Voter' ? 'registered_voters' : 'registered_candidates';
            const storageUsers = JSON.parse(localStorage.getItem(storageKey) || '[]');
            const updatedStorageUsers = storageUsers.filter(u => u.id !== user.id);
            localStorage.setItem(storageKey, JSON.stringify(updatedStorageUsers));
            
            renderUserTable();
        }
        closeDeleteModal();
    }
});

async function toggleStatus(id) {
    try {
        const response = await fetch(`/api/admin/users/${id}/toggle`, { method: 'POST' });
        if (!response.ok) throw new Error('Failed to toggle status');
        loadUsers();
        showToast('Status updated successfully');
    } catch (error) {
        console.error(error);
        showToast('Failed to update status', 'error');
    }
}

function filterUsers(type) {
    currentFilter = type;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active', 'bg-white', 'shadow-sm');
        btn.classList.add('text-gray-500');
    });
    const activeBtn = document.getElementById('filter-' + type.toLowerCase());
    if (activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.classList.remove('text-gray-500');
    }
    renderUserTable();
}

function searchUsers() {
    const searchInput = document.getElementById('user-search');
    if (searchInput) {
        searchQuery = searchInput.value;
        renderUserTable();
    }
}

async function checkDBStatus() {
    const statusEl = document.getElementById('db-status');
    if (!statusEl) return;
    
    try {
        const response = await fetch('/api/health');
        const data = await response.json();
        
        if (data.database === 'connected') {
            statusEl.innerHTML = `
                <span class="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></span>
                Database Connected (MySQL)
            `;
            statusEl.classList.remove('text-gray-400', 'text-red-600');
            statusEl.classList.add('text-green-600');
        } else {
            statusEl.innerHTML = `
                <span class="w-2 h-2 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.5)]"></span>
                Demo Mode (In-memory)
            `;
            statusEl.classList.remove('text-gray-400', 'text-red-600', 'text-green-600');
            statusEl.classList.add('text-orange-600');
        }
    } catch (error) {
        statusEl.innerHTML = `
            <span class="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"></span>
            Server Error: ${error.message}
        `;
        statusEl.classList.remove('text-gray-400', 'text-green-600');
        statusEl.classList.add('text-red-600');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    checkDBStatus();
    loadUsers();
    loadKeys();
    filterUsers('all'); // Ensure 'All' filter is visually active
});
