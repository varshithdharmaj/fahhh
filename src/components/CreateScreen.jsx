import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, Plus, Play, RotateCcw, Link as LinkIcon, Loader } from 'lucide-react';
import WaveformTrimmer from './WaveformTrimmer.jsx';
import { decodeFile, decodeUrl, trimAudioBuffer, audioBufferToBlob, playSound } from '../utils/audioEngine.js';
import { importFromLink } from '../utils/api.js';

export default function CreateScreen({ onSaveSound, showToast }) {
    const [audioFile, setAudioFile] = useState(null);
    const [fileName, setFileName] = useState('');
    const [audioUrl, setAudioUrl] = useState(null);
    const [audioBuffer, setAudioBuffer] = useState(null);
    const [trimRegion, setTrimRegion] = useState(null);
    const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
    const previewRef = useRef(null);
    const fileInputRef = useRef(null);

    // Import from Link
    const [linkUrl, setLinkUrl] = useState('');
    const [importStatus, setImportStatus] = useState(null); // { type: 'loading'|'success'|'error', message }

    const handleFileUpload = useCallback(async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const validTypes = ['audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/x-wav'];
        if (!validTypes.includes(file.type) && !file.name.match(/\.(mp3|wav)$/i)) {
            showToast('Please upload an MP3 or WAV file');
            return;
        }

        setFileName(file.name);
        setAudioFile(file);

        // Create object URL for wavesurfer
        const url = URL.createObjectURL(file);
        setAudioUrl(url);

        // Decode for trimming
        try {
            const buffer = await decodeFile(file);
            setAudioBuffer(buffer);
            setTrimRegion({ start: 0, end: buffer.duration });
        } catch (err) {
            showToast('Failed to decode audio file');
            console.error(err);
        }
    }, [showToast]);

    const handleImportFromLink = useCallback(async () => {
        if (!linkUrl.trim()) {
            showToast('Please enter a URL');
            return;
        }

        setImportStatus({ type: 'loading', message: 'Fetching audio...' });

        try {
            const blobUrl = await importFromLink(linkUrl.trim());
            setAudioUrl(blobUrl);
            setFileName('Imported Audio');

            const buffer = await decodeUrl(blobUrl);
            setAudioBuffer(buffer);
            setTrimRegion({ start: 0, end: buffer.duration });
            setImportStatus({ type: 'success', message: 'Audio imported successfully!' });
        } catch (err) {
            setImportStatus({ type: 'error', message: err.message || 'Failed to import audio' });
        }
    }, [linkUrl, showToast]);

    const handleRegionUpdate = useCallback((region) => {
        setTrimRegion(region);
    }, []);

    const handlePreview = useCallback(async () => {
        if (!audioBuffer || !trimRegion) return;

        if (isPreviewPlaying && previewRef.current) {
            try { previewRef.current.stop(); } catch (e) { /* ignore */ }
            setIsPreviewPlaying(false);
            return;
        }

        const trimmed = trimAudioBuffer(audioBuffer, trimRegion.start, trimRegion.end);
        setIsPreviewPlaying(true);
        previewRef.current = await playSound(trimmed, {
            onEnded: () => setIsPreviewPlaying(false),
        });
    }, [audioBuffer, trimRegion, isPreviewPlaying]);

    const handleResetTrim = useCallback(() => {
        if (audioBuffer) {
            setTrimRegion({ start: 0, end: audioBuffer.duration });
        }
    }, [audioBuffer]);

    const handleSave = useCallback(() => {
        if (!audioBuffer || !trimRegion) {
            showToast('Upload an audio file first');
            return;
        }

        const trimmed = trimAudioBuffer(audioBuffer, trimRegion.start, trimRegion.end);
        const soundName = fileName.replace(/\.(mp3|wav)$/i, '') || 'Custom Sound';

        onSaveSound({
            id: `custom-${Date.now()}`,
            name: soundName,
            icon: '🎶',
            buffer: trimmed,
            isCustom: true,
        });
    }, [audioBuffer, trimRegion, fileName, onSaveSound, showToast]);

    // Cleanup URLs on unmount
    useEffect(() => {
        return () => {
            if (audioUrl) URL.revokeObjectURL(audioUrl);
        };
    }, [audioUrl]);

    return (
        <div>
            <h1 className="screen-title">New Sound Clip</h1>

            {/* Upload Zone */}
            <div className="upload-zone">
                <div className="upload-zone-header">
                    <div>
                        <div className="upload-zone-title">Upload Audio File</div>
                        {fileName && <div className="upload-zone-file">{fileName}</div>}
                    </div>
                    <button
                        className="upload-btn"
                        onClick={() => fileInputRef.current?.click()}
                        id="upload-btn"
                    >
                        <Plus size={18} />
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".mp3,.wav,audio/mpeg,audio/wav"
                        onChange={handleFileUpload}
                        style={{ display: 'none' }}
                        id="file-input"
                    />
                </div>

                {/* Waveform Trimmer */}
                {audioUrl && (
                    <>
                        <WaveformTrimmer
                            audioUrl={audioUrl}
                            onRegionUpdate={handleRegionUpdate}
                            region={trimRegion}
                        />

                        {/* Trim Controls */}
                        <div className="trim-controls">
                            <div className="trim-time">
                                <span className="trim-time-label">Start</span>
                                <span className="trim-time-value">{formatTime(trimRegion?.start || 0)}</span>
                            </div>
                            <div className="trim-time">
                                <span className="trim-time-label">End</span>
                                <span className="trim-time-value">{formatTime(trimRegion?.end || 0)}</span>
                            </div>
                        </div>

                        {/* Action Row */}
                        <div className="action-row">
                            <button className="btn-icon" onClick={handlePreview} id="preview-btn">
                                {isPreviewPlaying ? <span style={{ width: 14, height: 14, background: 'var(--text-primary)', borderRadius: 2, display: 'block' }} /> : <Play size={18} />}
                            </button>
                            <button className="btn-text" onClick={handleResetTrim} id="reset-trim-btn">
                                <RotateCcw size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                                Reset Trim
                            </button>
                            <button className="btn-primary" onClick={handleSave} id="save-btn">
                                Save
                            </button>
                        </div>
                    </>
                )}

                {!audioUrl && (
                    <div
                        onClick={() => fileInputRef.current?.click()}
                        style={{
                            padding: '40px 0',
                            color: 'var(--text-muted)',
                            fontSize: '0.9rem',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            borderRadius: '12px',
                            transition: 'var(--transition)'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.03)'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                        <Upload size={36} style={{ marginBottom: 12, opacity: 0.5 }} />
                        <div>Tap anywhere to upload an MP3 or WAV file</div>
                    </div>
                )}
            </div>

            {/* Save Full */}
            {audioUrl && (
                <button className="btn-save-full" onClick={handleSave} id="save-full-btn">
                    Save
                </button>
            )}

            {/* Import from Link */}
            <div className="import-section">
                <div className="sounds-section-title">Import from Link</div>
                <div className="glass-input-group">
                    <input
                        type="url"
                        placeholder="Paste audio URL (MP3/WAV link)..."
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleImportFromLink()}
                        id="link-input"
                    />
                    <button
                        className="btn-primary"
                        onClick={handleImportFromLink}
                        disabled={importStatus?.type === 'loading'}
                        style={{ width: '100%' }}
                        id="import-btn"
                    >
                        {importStatus?.type === 'loading' ? (
                            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                                <Loader size={16} className="spinner" /> Importing...
                            </span>
                        ) : (
                            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                                <LinkIcon size={16} /> Import Audio
                            </span>
                        )}
                    </button>
                </div>

                {importStatus && importStatus.type !== 'loading' && (
                    <div className={`import-status ${importStatus.type}`}>
                        {importStatus.message}
                    </div>
                )}
            </div>
        </div>
    );
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}
