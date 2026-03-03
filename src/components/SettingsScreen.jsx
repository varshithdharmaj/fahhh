import React from 'react';
import { Upload } from 'lucide-react';

export default function SettingsScreen({ settings, onUpdateSettings }) {
    const toggle = (key) => {
        onUpdateSettings(prev => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <div>
            <h1 className="screen-title">Settings</h1>

            <div className="settings-group">
                <div className="setting-item">
                    <span className="setting-label">Dark Mode</span>
                    <label className="toggle" id="toggle-dark">
                        <input type="checkbox" checked={settings.darkMode} onChange={() => toggle('darkMode')} />
                        <span className="toggle-track" />
                        <span className="toggle-thumb" />
                    </label>
                </div>

                <div className="setting-item">
                    <span className="setting-label">Vibrate on Tap</span>
                    <label className="toggle" id="toggle-vibrate">
                        <input type="checkbox" checked={settings.vibrate} onChange={() => toggle('vibrate')} />
                        <span className="toggle-track" />
                        <span className="toggle-thumb" />
                    </label>
                </div>

                <div className="setting-item">
                    <span className="setting-label">Loop Playback</span>
                    <label className="toggle" id="toggle-loop">
                        <input type="checkbox" checked={settings.loop} onChange={() => toggle('loop')} />
                        <span className="toggle-track" />
                        <span className="toggle-thumb" />
                    </label>
                </div>

                <div className="setting-item">
                    <span className="setting-label">Stereo Playback</span>
                    <label className="toggle" id="toggle-stereo">
                        <input type="checkbox" checked={settings.stereo} onChange={() => toggle('stereo')} />
                        <span className="toggle-track" />
                        <span className="toggle-thumb" />
                    </label>
                </div>
            </div>

            <div className="settings-group">
                <div className="settings-section-title">Default Sound Options</div>
                <button className="setting-action" id="upload-default-pack">
                    <div className="setting-action-icon">
                        <Upload size={18} />
                    </div>
                    <span className="setting-action-text">Upload Custom Default Pack</span>
                </button>
            </div>
        </div>
    );
}
