import React, { useEffect, useRef, useCallback, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
import RegionsPlugin from 'wavesurfer.js/dist/plugins/regions.esm.js';

export default function WaveformTrimmer({ audioUrl, onRegionUpdate, region }) {
    const containerRef = useRef(null);
    const wavesurferRef = useRef(null);
    const regionsRef = useRef(null);
    const activeRegionRef = useRef(null);
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        if (!containerRef.current || !audioUrl) return;

        // Destroy previous instance
        if (wavesurferRef.current) {
            wavesurferRef.current.destroy();
        }

        const regions = RegionsPlugin.create();
        regionsRef.current = regions;

        const ws = WaveSurfer.create({
            container: containerRef.current,
            waveColor: '#CBD5E1',
            progressColor: '#94A3B8',
            cursorColor: '#2DD4BF',
            cursorWidth: 2,
            barWidth: 2,
            barGap: 1,
            barRadius: 2,
            height: 80,
            normalize: true,
            plugins: [regions],
        });

        wavesurferRef.current = ws;

        ws.load(audioUrl);

        ws.on('ready', () => {
            setIsReady(true);
            const duration = ws.getDuration();

            // Add a region spanning the whole track
            const r = regions.addRegion({
                start: 0,
                end: duration,
                color: 'rgba(45, 212, 191, 0.2)',
                drag: true,
                resize: true,
                id: 'trim-region',
            });
            activeRegionRef.current = r;

            onRegionUpdate({ start: 0, end: duration });
        });

        // Listen for region updates
        regions.on('region-updated', (r) => {
            if (r.id === 'trim-region') {
                onRegionUpdate({ start: r.start, end: r.end });
            }
        });

        return () => {
            ws.destroy();
        };
    }, [audioUrl]);

    // Update region if parent resets trim
    useEffect(() => {
        if (!isReady || !activeRegionRef.current || !region) return;
        const r = activeRegionRef.current;
        if (Math.abs(r.start - region.start) > 0.01 || Math.abs(r.end - region.end) > 0.01) {
            // Remove old region and create new one
            try {
                r.remove();
                if (regionsRef.current) {
                    const newR = regionsRef.current.addRegion({
                        start: region.start,
                        end: region.end,
                        color: 'rgba(45, 212, 191, 0.2)',
                        drag: true,
                        resize: true,
                        id: 'trim-region',
                    });
                    activeRegionRef.current = newR;
                }
            } catch (e) {
                // Region may have already been removed
            }
        }
    }, [region, isReady]);

    return (
        <div className="waveform-wrapper">
            <div ref={containerRef} className="waveform-container" id="waveform" />
            {!isReady && audioUrl && (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    Loading waveform...
                </div>
            )}
        </div>
    );
}
