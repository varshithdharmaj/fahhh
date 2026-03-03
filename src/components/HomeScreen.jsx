import React, { useState, useCallback, useRef } from 'react';
import { Play, Square, Link as LinkIcon, Upload, Music } from 'lucide-react';
import { playSound, trimAudioBuffer, audioBufferToBlob, decodeFile, decodeUrl } from '../utils/audioEngine.js';
import { incrementPlayCount } from '../utils/api.js';

export default function HomeScreen({
    defaultSounds,
    customSounds,
    selectedSound,
    onSelectSound,
    audioBuffers,
    playCounts,
    onUpdatePlayCounts,
    settings,
    onNavigateCreate,
    showToast,
}) {
    const [isPlaying, setIsPlaying] = useState(false);
    const sourceRef = useRef(null);

    const handlePlay = useCallback(async () => {
        if (isPlaying && sourceRef.current) {
            try { sourceRef.current.stop(); } catch (e) { /* ignore */ }
            setIsPlaying(false);
            return;
        }

        if (!selectedSound) {
            showToast('Select a sound first!');
            return;
        }

        const buffer = audioBuffers[selectedSound.id];
        if (!buffer) {
            showToast('Sound not loaded yet');
            return;
        }

        try {
            // Vibrate on tap
            if (settings.vibrate && navigator.vibrate) {
                navigator.vibrate(50);
            }

            setIsPlaying(true);

            // Increment play count immediately for the first play
            const initialCounts = await incrementPlayCount(selectedSound.id);
            onUpdatePlayCounts(initialCounts);

            const source = await playSound(buffer, {
                loop: settings.loop,
                onEnded: () => setIsPlaying(false),
                onLoop: async () => {
                    // Increment play count each time it loops
                    const counts = await incrementPlayCount(selectedSound.id);
                    onUpdatePlayCounts(counts);
                }
            });
            sourceRef.current = source;

        } catch (err) {
            console.error('Play error:', err);
            showToast('Failed to play sound');
            setIsPlaying(false);
        }
    }, [selectedSound, audioBuffers, isPlaying, settings, showToast, onUpdatePlayCounts]);

    const allSounds = [...defaultSounds, ...customSounds];

    return (
        <div>
            <h1 className="screen-title">My Soundboards</h1>

            {/* Main Play Button */}
            <div className="play-button-container">
                <div className="play-button-ring" onClick={handlePlay} id="main-play-btn">
                    <div className="play-button-inner">
                        {isPlaying ? <Square size={40} /> : <Play size={50} />}
                    </div>
                </div>
                <span className="play-label">
                    {isPlaying ? 'Playing...' : 'Tap to Play!'}
                </span>
                {selectedSound && (
                    <span className="play-label" style={{ fontSize: '0.75rem', color: 'var(--accent-dark)' }}>
                        🎵 {selectedSound.name}
                    </span>
                )}
            </div>

            {/* Default Sounds */}
            <div className="sounds-section">
                <div className="sounds-section-title">Default Sounds</div>
                <div className="sounds-grid">
                    {defaultSounds.map(sound => (
                        <div
                            key={sound.id}
                            className={`sound-card ${selectedSound?.id === sound.id ? 'active' : ''}`}
                            onClick={() => onSelectSound(sound)}
                            id={`sound-${sound.id}`}
                        >
                            {playCounts[sound.id] > 0 && (
                                <span className="play-count-badge">
                                    {formatCount(playCounts[sound.id])}
                                </span>
                            )}
                            <span className="sound-card-icon">{sound.icon}</span>
                            <span className="sound-card-name">{sound.name}</span>
                            <span className="sound-card-plays">
                                <Play size={10} />
                                {playCounts[sound.id] || 0} plays
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* User Uploads */}
            {customSounds.length > 0 && (
                <div className="sounds-section">
                    <div className="sounds-section-title">User Uploads</div>
                    <div className="sounds-grid">
                        {customSounds.map(sound => (
                            <div
                                key={sound.id}
                                className={`sound-card ${selectedSound?.id === sound.id ? 'active' : ''}`}
                                onClick={() => onSelectSound(sound)}
                                id={`sound-${sound.id}`}
                            >
                                {playCounts[sound.id] > 0 && (
                                    <span className="play-count-badge">
                                        {formatCount(playCounts[sound.id])}
                                    </span>
                                )}
                                <span className="sound-card-icon">{sound.icon || '🎶'}</span>
                                <span className="sound-card-name">{sound.name}</span>
                                <span className="sound-card-plays">
                                    <Play size={10} />
                                    {playCounts[sound.id] || 0} plays
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Import from Link Card */}
            <div className="import-card" onClick={onNavigateCreate} id="import-card">
                <div className="import-card-icon">
                    <LinkIcon size={22} />
                </div>
                <div className="import-card-text">
                    <div className="import-card-title">Import from Link</div>
                    <div className="import-card-subtitle">Paste any audio URL to import</div>
                </div>
            </div>
        </div>
    );
}

function formatCount(n) {
    if (!n) return '0';
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return String(n);
}
