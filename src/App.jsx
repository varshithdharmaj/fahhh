import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Home, PlusCircle, Settings, Play, Volume2 } from 'lucide-react';
import HomeScreen from './components/HomeScreen.jsx';
import CreateScreen from './components/CreateScreen.jsx';
import SettingsScreen from './components/SettingsScreen.jsx';
import { decodeUrl, generateDefaultSound } from './utils/audioEngine.js';
import { getPlayCounts } from './utils/api.js';

const DEFAULT_SOUNDS = [
    { id: 'faah', name: 'Faah Sound', icon: '🔥', url: '/sounds/fahhhhh.mp3', type: 'faah' },
    { id: 'allu-arjun', name: 'Allu Arjun', icon: '⚡', url: '/sounds/nAkAA laughing .mp3', type: 'allu-arjun' },
    { id: 'bell', name: 'Bell', icon: '🔔', url: '/sounds/bell.mp3', type: 'bell' },
    { id: 'click', name: 'Click', icon: '👆', url: '/sounds/click.mp3', type: 'click' },
];

export default function App() {
    const [activeTab, setActiveTab] = useState('home');
    const [selectedSound, setSelectedSound] = useState(DEFAULT_SOUNDS[0]);
    const [customSounds, setCustomSounds] = useState([]);
    const [audioBuffers, setAudioBuffers] = useState({});
    const [playCounts, setPlayCounts] = useState({});
    const [settings, setSettings] = useState(() => {
        const saved = localStorage.getItem('soundboard-settings');
        return saved ? JSON.parse(saved) : {
            darkMode: false,
            vibrate: false,
            loop: false,
            stereo: false,
        };
    });
    const [toast, setToast] = useState(null);
    const toastTimer = useRef(null);

    // Generate default sounds on mount
    useEffect(() => {
        const loadDefaults = async () => {
            const buffers = {};
            for (const s of DEFAULT_SOUNDS) {
                try {
                    // Try to load the real file first
                    const buffer = await decodeUrl(s.url);
                    buffers[s.id] = buffer;
                } catch (e) {
                    console.warn(`Could not load ${s.url}, using synthetic fallback`);
                    const buf = generateDefaultSound(s.type);
                    if (buf) buffers[s.id] = buf;
                }
            }
            setAudioBuffers(prev => ({ ...prev, ...buffers }));
        };
        loadDefaults();
    }, []);

    // Fetch play counts periodically
    useEffect(() => {
        const fetchCounts = async () => {
            const counts = await getPlayCounts();
            setPlayCounts(counts);
        };
        fetchCounts();
        const interval = setInterval(fetchCounts, 10000); // refresh every 10s
        return () => clearInterval(interval);
    }, []);

    // Load custom sounds from localStorage
    useEffect(() => {
        const saved = localStorage.getItem('soundboard-custom');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                setCustomSounds(parsed.map(s => ({ ...s, buffer: null })));
            } catch (e) { /* ignore */ }
        }
    }, []);

    // Save settings
    useEffect(() => {
        localStorage.setItem('soundboard-settings', JSON.stringify(settings));
    }, [settings]);

    const showToast = useCallback((message) => {
        if (toastTimer.current) clearTimeout(toastTimer.current);
        setToast(message);
        toastTimer.current = setTimeout(() => setToast(null), 2500);
    }, []);

    const handleAddCustomSound = useCallback((sound) => {
        setCustomSounds(prev => {
            const next = [...prev, sound];
            // Save metadata (without buffers)
            const toSave = next.map(s => ({ id: s.id, name: s.name, icon: s.icon }));
            localStorage.setItem('soundboard-custom', JSON.stringify(toSave));
            return next;
        });
        if (sound.buffer) {
            setAudioBuffers(prev => ({ ...prev, [sound.id]: sound.buffer }));
        }
        setSelectedSound(sound);
        showToast(`"${sound.name}" saved as active sound!`);
        setActiveTab('home');
    }, [showToast]);

    const handleUpdatePlayCounts = useCallback((counts) => {
        setPlayCounts(counts);
    }, []);

    const tabs = [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'create', label: 'Create', icon: PlusCircle },
        { id: 'settings', label: 'Settings', icon: Settings },
    ];

    return (
        <div className="app-container">
            <div className="screen-content fade-in" key={activeTab}>
                {activeTab === 'home' && (
                    <HomeScreen
                        defaultSounds={DEFAULT_SOUNDS}
                        customSounds={customSounds}
                        selectedSound={selectedSound}
                        onSelectSound={setSelectedSound}
                        audioBuffers={audioBuffers}
                        playCounts={playCounts}
                        onUpdatePlayCounts={handleUpdatePlayCounts}
                        settings={settings}
                        onNavigateCreate={() => setActiveTab('create')}
                        showToast={showToast}
                    />
                )}
                {activeTab === 'create' && (
                    <CreateScreen
                        onSaveSound={handleAddCustomSound}
                        showToast={showToast}
                    />
                )}
                {activeTab === 'settings' && (
                    <SettingsScreen
                        settings={settings}
                        onUpdateSettings={setSettings}
                    />
                )}
            </div>

            {/* Bottom Navigation */}
            <nav className="bottom-nav">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        className={`nav-item ${activeTab === tab.id ? 'active' : ''}`}
                        onClick={() => setActiveTab(tab.id)}
                        id={`nav-${tab.id}`}
                    >
                        <tab.icon size={22} />
                        <span>{tab.label}</span>
                    </button>
                ))}
            </nav>

            {/* Toast Notification */}
            <div className={`toast ${toast ? 'show' : ''}`}>{toast}</div>
        </div>
    );
}
