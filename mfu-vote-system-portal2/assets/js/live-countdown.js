// Countdown Timer Logic
function updateCountdown() {
    const display = document.getElementById('countdown-timer');
    if (!display) return;

    const settings = JSON.parse(localStorage.getItem('voting_settings') || '{}');
    const now = new Date();
    
    // If manually closed
    if (settings.status === 'closed') {
        display.textContent = "CLOSED";
        display.classList.add('text-red-500');
        return;
    }

    if (!settings.start || !settings.end) {
        display.textContent = "--:--:--";
        return;
    }

    const startTime = new Date(settings.start);
    const endTime = new Date(settings.end);

    if (now < startTime) {
        display.textContent = "NOT STARTED";
        display.classList.remove('text-red-500');
        display.classList.add('text-orange-500');
        return;
    }

    if (now > endTime) {
        display.textContent = "FINISHED";
        display.classList.add('text-red-500');
        return;
    }

    // Calculate remaining time
    const diff = endTime - now;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    const h = hours.toString().padStart(2, '0');
    const m = minutes.toString().padStart(2, '0');
    const s = seconds.toString().padStart(2, '0');

    display.textContent = `${h}:${m}:${s}`;
    display.classList.remove('text-red-500', 'text-orange-500');
}

// Update every second
setInterval(updateCountdown, 1000);
updateCountdown();
