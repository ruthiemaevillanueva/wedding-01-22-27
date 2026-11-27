const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function loadDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('Failed to read db.json:', err);
  }
  return { rooms: {}, photos: [] };
}

function saveDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function sanitizeRoom(room) {
  return String(room || 'PARTY-2026')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24) || 'PARTY-2026';
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const room = sanitizeRoom(req.body.room || req.query.room);
    const roomDir = path.join(UPLOADS_DIR, room);
    fs.mkdirSync(roomDir, { recursive: true });
    cb(null, roomDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024, files: 12 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOADS_DIR));

// Get room config
app.get('/api/config', (req, res) => {
  const room = sanitizeRoom(req.query.room);
  const db = loadDb();
  const roomConfig = db.rooms[room] || { eventTitle: 'Summer Gathering 2026' };
  res.json({ room, eventTitle: roomConfig.eventTitle });
});

// Update room config
app.post('/api/config', (req, res) => {
  const room = sanitizeRoom(req.body.room);
  const eventTitle = String(req.body.eventTitle || 'Shared Photo Wall').trim().slice(0, 60);
  const db = loadDb();
  db.rooms[room] = { eventTitle };
  saveDb(db);
  res.json({ room, eventTitle });
});

// List photos for a room
app.get('/api/photos', (req, res) => {
  const room = sanitizeRoom(req.query.room);
  const db = loadDb();
  const photos = db.photos
    .filter(p => p.room === room)
    .sort((a, b) => b.createdAt - a.createdAt);
  res.json({ photos });
});

// Upload photos
app.post('/api/photos', upload.array('photos', 12), (req, res) => {
  const room = sanitizeRoom(req.body.room || req.query.room);
  const author = String(req.body.author || 'Guest').trim().slice(0, 40) || 'Guest';
  const caption = String(req.body.caption || '').trim().slice(0, 140);

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No photos uploaded' });
  }

  const db = loadDb();
  const now = Date.now();
  const added = req.files.map((file, idx) => {
    const item = {
      id: `photo-${now}-${idx}-${crypto.randomBytes(3).toString('hex')}`,
      room,
      author,
      caption,
      url: `/uploads/${room}/${file.filename}`,
      filename: file.filename,
      likes: 0,
      createdAt: now + idx
    };
    db.photos.unshift(item);
    return item;
  });

  saveDb(db);
  res.status(201).json({ added });
});

// Like a photo
app.post('/api/photos/:id/like', (req, res) => {
  const db = loadDb();
  const photo = db.photos.find(p => p.id === req.params.id);
  if (!photo) return res.status(404).json({ error: 'Photo not found' });
  photo.likes = (photo.likes || 0) + 1;
  saveDb(db);
  res.json({ photo });
});

// Delete a single photo
app.delete('/api/photos/:id', (req, res) => {
  const db = loadDb();
  const idx = db.photos.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Photo not found' });
  const [removed] = db.photos.splice(idx, 1);
  saveDb(db);

  if (removed && removed.filename && removed.room) {
    const filePath = path.join(UPLOADS_DIR, removed.room, removed.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  res.json({ deleted: removed.id });
});

// Clear all photos in a room
app.delete('/api/photos', (req, res) => {
  const room = sanitizeRoom(req.query.room);
  const db = loadDb();
  const toDelete = db.photos.filter(p => p.room === room);
  db.photos = db.photos.filter(p => p.room !== room);
  saveDb(db);

  toDelete.forEach(p => {
    if (p.filename && p.room) {
      const filePath = path.join(UPLOADS_DIR, p.room, p.filename);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  });
  res.json({ cleared: toDelete.length });
});

function getLocalIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\nSnapDrop server running on:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  getLocalIps().forEach(ip => {
    console.log(`  Network: http://${ip}:${PORT}  (use this for phones on the same Wi-Fi)`);
  });
  console.log('');
});
