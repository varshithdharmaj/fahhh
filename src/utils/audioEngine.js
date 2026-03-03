let audioContext = null;

function getAudioContext() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioContext;
}

/**
 * Play audio from a URL or an AudioBuffer
 */
export async function playSound(source, options = {}) {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') await ctx.resume();

    const { loop = false, onEnded, onLoop } = options;
    let buffer;

    if (source instanceof AudioBuffer) {
        buffer = source;
    } else {
        // Source is a URL string or object URL
        const response = await fetch(source);
        const arrayBuffer = await response.arrayBuffer();
        buffer = await ctx.decodeAudioData(arrayBuffer);
    }

    const bufferSource = ctx.createBufferSource();
    bufferSource.buffer = buffer;
    bufferSource.loop = loop;
    bufferSource.connect(ctx.destination);
    bufferSource.start(0);

    let loopInterval;

    if (loop && onLoop) {
        // Web Audio API doesn't have a native onLoop event
        // So we track the duration and trigger the event manually
        const durationMs = buffer.duration * 1000;
        loopInterval = setInterval(() => {
            onLoop();
        }, durationMs);
    }

    bufferSource.onended = () => {
        if (loopInterval) clearInterval(loopInterval);
        if (onEnded) onEnded();
    };

    // Attach a custom stop method to clear the interval
    const originalStop = bufferSource.stop.bind(bufferSource);
    bufferSource.stop = (when) => {
        if (loopInterval) clearInterval(loopInterval);
        originalStop(when);
    };

    return bufferSource;
}

/**
 * Generate a synthetic default sound
 * type: 'faah' | 'allu-arjun' | 'bell' | 'click'
 */
export function generateDefaultSound(type) {
    const ctx = getAudioContext();
    const sampleRate = ctx.sampleRate;

    switch (type) {
        case 'faah': {
            // A dramatic "Faah" - descending sweep with reverb feel
            const duration = 1.2;
            const length = sampleRate * duration;
            const buffer = ctx.createBuffer(2, length, sampleRate);
            for (let ch = 0; ch < 2; ch++) {
                const data = buffer.getChannelData(ch);
                for (let i = 0; i < length; i++) {
                    const t = i / sampleRate;
                    const freq = 400 * Math.pow(0.3, t); // descending
                    const envelope = Math.exp(-t * 2.5) * (1 - Math.exp(-t * 40));
                    const vibrato = Math.sin(2 * Math.PI * 6 * t) * 0.08;
                    data[i] = envelope * (
                        0.5 * Math.sin(2 * Math.PI * freq * t + vibrato) +
                        0.3 * Math.sin(2 * Math.PI * freq * 2 * t) +
                        0.15 * Math.sin(2 * Math.PI * freq * 0.5 * t) +
                        0.05 * (Math.random() * 2 - 1)
                    );
                }
            }
            return buffer;
        }

        case 'allu-arjun': {
            // An energetic "punch" sound - rising impact with echo
            const duration = 1.0;
            const length = sampleRate * duration;
            const buffer = ctx.createBuffer(2, length, sampleRate);
            for (let ch = 0; ch < 2; ch++) {
                const data = buffer.getChannelData(ch);
                for (let i = 0; i < length; i++) {
                    const t = i / sampleRate;
                    // Impact hit
                    const impact = Math.exp(-t * 12) * Math.sin(2 * Math.PI * 80 * t);
                    // Rising synth note
                    const freq = 220 + 280 * Math.min(t * 4, 1);
                    const synth = Math.exp(-t * 3) * (
                        0.4 * Math.sin(2 * Math.PI * freq * t) +
                        0.3 * Math.sin(2 * Math.PI * freq * 1.5 * t) +
                        0.2 * Math.sin(2 * Math.PI * freq * 2 * t)
                    );
                    // Echo
                    const echoT = t - 0.15;
                    const echo = echoT > 0 ? 0.3 * Math.exp(-echoT * 5) * Math.sin(2 * Math.PI * 300 * echoT) : 0;
                    data[i] = 0.5 * impact + 0.4 * synth + echo;
                }
            }
            return buffer;
        }

        case 'bell': {
            const duration = 2.0;
            const length = sampleRate * duration;
            const buffer = ctx.createBuffer(1, length, sampleRate);
            const data = buffer.getChannelData(0);
            const partials = [1, 2.76, 5.4, 8.93]; // bell partial ratios
            for (let i = 0; i < length; i++) {
                const t = i / sampleRate;
                let sample = 0;
                for (let p = 0; p < partials.length; p++) {
                    const decay = Math.exp(-t * (1.5 + p * 0.8));
                    sample += decay * Math.sin(2 * Math.PI * 440 * partials[p] * t) / (p + 1);
                }
                data[i] = sample * 0.35;
            }
            return buffer;
        }

        case 'click': {
            const duration = 0.1;
            const length = sampleRate * duration;
            const buffer = ctx.createBuffer(1, length, sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < length; i++) {
                const t = i / sampleRate;
                data[i] = Math.exp(-t * 80) * (Math.random() * 2 - 1) * 0.8;
            }
            return buffer;
        }

        default:
            return null;
    }
}

/**
 * Trim an AudioBuffer to a selected region
 */
export function trimAudioBuffer(audioBuffer, startTime, endTime) {
    const ctx = getAudioContext();
    const sampleRate = audioBuffer.sampleRate;
    const channels = audioBuffer.numberOfChannels;

    const startSample = Math.floor(startTime * sampleRate);
    const endSample = Math.floor(endTime * sampleRate);
    const newLength = endSample - startSample;

    if (newLength <= 0) return audioBuffer;

    const newBuffer = ctx.createBuffer(channels, newLength, sampleRate);

    for (let ch = 0; ch < channels; ch++) {
        const oldData = audioBuffer.getChannelData(ch);
        const newData = newBuffer.getChannelData(ch);
        for (let i = 0; i < newLength; i++) {
            newData[i] = oldData[startSample + i] || 0;
        }
    }

    return newBuffer;
}

/**
 * Convert AudioBuffer to WAV Blob
 */
export function audioBufferToBlob(audioBuffer) {
    const length = audioBuffer.length;
    const channels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const bitsPerSample = 16;
    const bytesPerSample = bitsPerSample / 8;
    const blockAlign = channels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = length * blockAlign;

    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // WAV Header
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    // Interleave samples
    let offset = 44;
    for (let i = 0; i < length; i++) {
        for (let ch = 0; ch < channels; ch++) {
            const sample = Math.max(-1, Math.min(1, audioBuffer.getChannelData(ch)[i]));
            view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
            offset += 2;
        }
    }

    return new Blob([buffer], { type: 'audio/wav' });
}

function writeString(view, offset, str) {
    for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
    }
}

/**
 * Decode a file to AudioBuffer
 */
export async function decodeFile(file) {
    const ctx = getAudioContext();
    const arrayBuffer = await file.arrayBuffer();
    return ctx.decodeAudioData(arrayBuffer);
}

/**
 * Decode a blob URL to AudioBuffer
 */
export async function decodeUrl(url) {
    const ctx = getAudioContext();
    const response = await fetch(url);
    const arrayBuffer = await response.arrayBuffer();
    return ctx.decodeAudioData(arrayBuffer);
}
