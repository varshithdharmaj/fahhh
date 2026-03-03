const API_BASE = '/api';

export async function getPlayCounts() {
    try {
        const res = await fetch(`${API_BASE}/play-counts`);
        if (!res.ok) throw new Error('Failed to fetch');
        return await res.json();
    } catch (err) {
        console.warn('API unavailable, using local counts:', err.message);
        const local = localStorage.getItem('playCounts');
        return local ? JSON.parse(local) : {};
    }
}

export async function incrementPlayCount(soundId) {
    try {
        const res = await fetch(`${API_BASE}/play-counts/${encodeURIComponent(soundId)}`, {
            method: 'POST',
        });
        if (!res.ok) throw new Error('Failed to increment');
        return await res.json();
    } catch (err) {
        console.warn('API unavailable, incrementing locally:', err.message);
        const local = JSON.parse(localStorage.getItem('playCounts') || '{}');
        local[soundId] = (local[soundId] || 0) + 1;
        localStorage.setItem('playCounts', JSON.stringify(local));
        return local;
    }
}

export async function importFromLink(url) {
    const res = await fetch(`${API_BASE}/import-from-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Import failed' }));
        throw new Error(err.error || 'Import failed');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
}
