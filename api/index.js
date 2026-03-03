import express from 'express';
import cors from 'cors';
import { kv } from '@vercel/kv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import https from 'https';
import http from 'http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const DATA_FILE = path.join(__dirname, '..', 'server', 'data.json');

function isKVConfigured() {
    return process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN;
}

function readLocalData() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    } catch {
        return {};
    }
}

function writeLocalData(data) {
    try {
        if (!fs.existsSync(path.dirname(DATA_FILE))) {
            fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
        }
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    } catch (e) {
        console.error("Local write error", e);
    }
}

// ---------- Play Counts ----------

app.get('/api/play-counts', async (req, res) => {
    if (isKVConfigured()) {
        try {
            const counts = await kv.hgetall('play-counts') || {};
            res.json(counts);
        } catch (e) {
            console.error('KV Error:', e.message);
            res.json(readLocalData());
        }
    } else {
        res.json(readLocalData());
    }
});

app.post('/api/play-counts/:soundId', async (req, res) => {
    const { soundId } = req.params;
    if (isKVConfigured()) {
        try {
            await kv.hincrby('play-counts', soundId, 1);
            const counts = await kv.hgetall('play-counts') || {};
            res.json(counts);
        } catch (e) {
            console.error('KV Error:', e.message);
            res.json(readLocalData());
        }
    } else {
        const data = readLocalData();
        data[soundId] = (data[soundId] || 0) + 1;
        writeLocalData(data);
        res.json(data);
    }
});

// ---------- Import from Link ----------

app.post('/api/import-from-link', (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    try {
        new URL(url);
    } catch {
        return res.status(400).json({ error: 'Invalid URL format' });
    }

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

// Export the Express API for Vercel
export default app;

// Start localized server if not on Vercel
if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
    const PORT = 3001;
    app.listen(PORT, () => {
        console.log(`🎵 Soundboard API server running at http://localhost:${PORT}`);
        console.log(`   KV Status: ${isKVConfigured() ? 'Connected' : 'Local File Fallback'}`);
    });
}
