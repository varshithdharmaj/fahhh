import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import https from 'https';
import http from 'http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(cors());
app.use(express.json());

// ---------- Helpers ----------
function readData() {
    try {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        return JSON.parse(raw);
    } catch {
        return {};
    }
}

function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ---------- Play Counts ----------

// GET /api/play-counts
app.get('/api/play-counts', (req, res) => {
    const data = readData();
    res.json(data);
});

// POST /api/play-counts/:soundId
app.post('/api/play-counts/:soundId', (req, res) => {
    const { soundId } = req.params;
    const data = readData();
    data[soundId] = (data[soundId] || 0) + 1;
    writeData(data);
    res.json(data);
});

// ---------- Import from Link ----------

// POST /api/import-from-link
// Body: { url: "https://example.com/audio.mp3" }
app.post('/api/import-from-link', (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    // Validate it looks like a URL
    try {
        new URL(url);
    } catch {
        return res.status(400).json({ error: 'Invalid URL format' });
    }

    // TODO: Future update will use a server-side proxy or yt-dlp API to fetch audio from YouTube/social URLs
    // For now, we only support direct audio file URLs (.mp3, .wav, etc.)

    const protocol = url.startsWith('https') ? https : http;

    const request = protocol.get(url, { timeout: 30000 }, (response) => {
        // Follow redirects
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
            const redirectUrl = response.headers.location;
            const redirectProtocol = redirectUrl.startsWith('https') ? https : http;
            redirectProtocol.get(redirectUrl, { timeout: 30000 }, (redirectResponse) => {
                streamResponse(redirectResponse, res);
            }).on('error', (err) => {
                res.status(500).json({ error: 'Failed to follow redirect: ' + err.message });
            });
            return;
        }

        if (response.statusCode !== 200) {
            return res.status(response.statusCode).json({ error: `Server returned ${response.statusCode}` });
        }

        streamResponse(response, res);
    });

    request.on('error', (err) => {
        res.status(500).json({ error: 'Failed to fetch audio: ' + err.message });
    });

    request.on('timeout', () => {
        request.destroy();
        res.status(408).json({ error: 'Request timed out' });
    });
});

function streamResponse(response, res) {
    const contentType = response.headers['content-type'] || 'audio/mpeg';
    res.setHeader('Content-Type', contentType);

    if (response.headers['content-length']) {
        res.setHeader('Content-Length', response.headers['content-length']);
    }

    response.pipe(res);
}

// ---------- Start Server ----------
app.listen(PORT, () => {
    console.log(`🎵 Soundboard API server running at http://localhost:${PORT}`);
    console.log(`   Play counts: GET  /api/play-counts`);
    console.log(`   Increment:   POST /api/play-counts/:soundId`);
    console.log(`   Import:      POST /api/import-from-link`);
});
