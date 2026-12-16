import express from 'express';
import multer from 'multer';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const PHOTOS_DIR = path.join(DATA_DIR, 'photos');
const CATALOG_PATH = path.join(DATA_DIR, 'catalog.json');
const HOST = '0.0.0.0';
const PORT = 3001;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_FILES = 20;
const PRICE_CAP = 99_999_999.99;
const PRICE_MESSAGE = 'Preço inválido. Use algo como 89,90.';
const WITH_CLIENT = process.argv.includes('--with-client');

const MIME_BY_EXT = {
  '.jpg': new Set(['image/jpeg', 'image/jpg', 'image/pjpeg']),
  '.jpeg': new Set(['image/jpeg', 'image/jpg', 'image/pjpeg']),
  '.png': new Set(['image/png']),
  '.webp': new Set(['image/webp']),
};

const SAFE_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i;

function lanUrls() {
  const found = [];
  const nets = os.networkInterfaces();
  for (const [name, entries] of Object.entries(nets)) {
    if (/vethernet|hyper-v|wsl|virtualbox|vmware|docker|loopback|npcap|bluetooth|tunnel|vpn|tailscale|zerotier|virtual/i.test(name)) {
      continue;
    }
    for (const entry of entries ?? []) {
      const family = entry.family;
      if (family !== 'IPv4' && family !== 4) continue;
      if (entry.internal) continue;
      if (entry.address.startsWith('169.254.')) continue;
      found.push({ name, url: `http://${entry.address}:${PORT}` });
    }
  }
  const primary = found.filter((item) => /^(wi-?fi|wlan|ethernet|rede local)$/i.test(item.name.trim()));
  const chosen = primary.length > 0 ? primary : found;
  return chosen.map((item) => item.url);
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function param(value) {
  const id = Array.isArray(value) ? value[0] : value;
  return typeof id === 'string' ? id : '';
}

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parsePrice(value) {
  if (value == null || value === '') return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > PRICE_CAP) throw httpError(400, PRICE_MESSAGE);
    return round2(value);
  }
  if (typeof value !== 'string') throw httpError(400, PRICE_MESSAGE);

  let raw = value.trim().replace(/\s/g, '').replace(/^R\$/i, '');
  if (!raw) return null;

  const hasComma = raw.includes(',');
  const hasDot = raw.includes('.');
  if (hasComma && hasDot) {
    if (raw.lastIndexOf(',') > raw.lastIndexOf('.')) {
      raw = raw.replace(/\./g, '').replace(',', '.');
    } else {
      raw = raw.replace(/,/g, '');
    }
  } else if (hasComma) {
    raw = raw.replace(',', '.');
  } else if (hasDot) {
    const parts = raw.split('.');
    const last = parts[parts.length - 1] ?? '';
    if (parts.length > 1 && last.length === 3 && parts.slice(1).every((part) => part.length === 3)) {
      raw = parts.join('');
    }
  }

  if (!/^\d+(\.\d{1,2})?$/.test(raw)) throw httpError(400, PRICE_MESSAGE);
  const number = Number(raw);
  if (!Number.isFinite(number) || number < 0 || number > PRICE_CAP) throw httpError(400, PRICE_MESSAGE);
  return round2(number);
}

function normalizeName(value, label, max) {
  if (typeof value !== 'string') throw httpError(400, `Informe o ${label}.`);
  const name = value.trim().replace(/\s+/g, ' ');
  if (!name) throw httpError(400, `Informe o ${label}.`);
  if (name.length > max) throw httpError(400, `O ${label} pode ter no máximo ${max} caracteres.`);
  return name;
}

function normalizeNotes(value) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string') throw httpError(400, 'Observação inválida.');
  const notes = value.trim();
  if (notes.length > 2000) throw httpError(400, 'A observação pode ter no máximo 2000 caracteres.');
  return notes;
}

function sameName(left, right) {
  return left.localeCompare(right, 'pt-BR', { sensitivity: 'accent' }) === 0;
}

let tail = Promise.resolve();

function locked(task) {
  const run = tail.then(task, task);
  tail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function writeCatalog(catalog) {
  const tmp = `${CATALOG_PATH}.tmp`;
  await writeFile(tmp, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  try {
    await rename(tmp, CATALOG_PATH);
  } catch (error) {
    if (!error || (error.code !== 'EEXIST' && error.code !== 'EPERM')) {
      await unlink(tmp).catch(() => {});
      throw error;
    }
    await unlink(CATALOG_PATH).catch((unlinkError) => {
      if (unlinkError.code !== 'ENOENT') throw unlinkError;
    });
    await rename(tmp, CATALOG_PATH);
  }
}

async function readCatalog() {
  const raw = await readFile(CATALOG_PATH, 'utf8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw httpError(500, 'O arquivo do catálogo está inválido.');
  }
  if (!data || !Array.isArray(data.categories) || !Array.isArray(data.pieces)) {
    throw httpError(500, 'O arquivo do catálogo está inválido.');
  }
  data.settings = normalizeSettings(data.settings);
  return data;
}

function normalizeSettings(raw) {
  if (raw && (typeof raw.askName === 'boolean' || typeof raw.askPrice === 'boolean' || typeof raw.askNotes === 'boolean')) {
    return {
      askName: raw.askName === true,
      askPrice: raw.askPrice === true,
      askNotes: raw.askNotes === true,
    };
  }
  const all = raw?.productDetails === true;
  return { askName: all, askPrice: all, askNotes: all };
}

async function ensureStore() {
  await mkdir(PHOTOS_DIR, { recursive: true });
  if (!existsSync(CATALOG_PATH)) {
    await writeCatalog({ categories: [], pieces: [], settings: { askName: false, askPrice: false, askNotes: false } });
  }
}

async function removePhotoFile(filename) {
  if (!SAFE_FILE.test(filename)) return;
  await unlink(path.join(PHOTOS_DIR, filename)).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
}

async function cleanupUploads(files) {
  await Promise.all((files ?? []).map((file) => unlink(file.path).catch(() => {})));
}

function toPhoto(file) {
  return {
    id: randomUUID(),
    filename: file.filename,
    originalName: path.basename(file.originalname).slice(0, 180) || 'foto',
  };
}

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, PHOTOS_DIR);
  },
  filename: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = MIME_BY_EXT[ext] ? ext : '';
    callback(null, `${randomUUID()}${safeExt}`);
  },
});

function fileFilter(_req, file, callback) {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimes = MIME_BY_EXT[ext];
  if (!mimes || (file.mimetype && !mimes.has(file.mimetype))) {
    callback(httpError(400, 'Envie apenas fotos JPG, PNG ou WebP.'));
    return;
  }
  callback(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_BYTES, files: MAX_FILES },
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.patch('/api/settings', async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const keys = ['askName', 'askPrice', 'askNotes'];
    if (!keys.some((key) => typeof body[key] === 'boolean')) {
      throw httpError(400, 'Informe o que o cadastro deve pedir.');
    }
    for (const key of keys) {
      if (body[key] != null && typeof body[key] !== 'boolean') {
        throw httpError(400, 'Informe o que o cadastro deve pedir.');
      }
    }
    const settings = await locked(async () => {
      const catalog = await readCatalog();
      catalog.settings = {
        askName: typeof body.askName === 'boolean' ? body.askName : catalog.settings.askName,
        askPrice: typeof body.askPrice === 'boolean' ? body.askPrice : catalog.settings.askPrice,
        askNotes: typeof body.askNotes === 'boolean' ? body.askNotes : catalog.settings.askNotes,
      };
      await writeCatalog(catalog);
      return catalog.settings;
    });
    res.json(settings);
  } catch (error) {
    next(error);
  }
});

app.get('/api/network', (_req, res) => {
  res.json({ urls: lanUrls() });
});

app.get('/api/catalog', async (_req, res, next) => {
  try {
    const catalog = await locked(() => readCatalog());
    res.json(catalog);
  } catch (error) {
    next(error);
  }
});

app.post('/api/categories', async (req, res, next) => {
  try {
    const name = normalizeName(req.body?.name, 'nome da categoria', 48);
    const category = await locked(async () => {
      const catalog = await readCatalog();
      if (catalog.categories.some((item) => sameName(item.name, name))) {
        throw httpError(409, 'Já existe uma categoria com esse nome.');
      }
      const created = { id: randomUUID(), name, createdAt: new Date().toISOString() };
      catalog.categories.push(created);
      catalog.categories.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      await writeCatalog(catalog);
      return created;
    });
    res.status(201).json(category);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/categories/:id', async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const name = normalizeName(req.body?.name, 'nome da categoria', 48);
    const category = await locked(async () => {
      const catalog = await readCatalog();
      const current = catalog.categories.find((item) => item.id === id);
      if (!current) throw httpError(404, 'Categoria não encontrada.');
      if (catalog.categories.some((item) => item.id !== id && sameName(item.name, name))) {
        throw httpError(409, 'Já existe uma categoria com esse nome.');
      }
      current.name = name;
      catalog.categories.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      await writeCatalog(catalog);
      return current;
    });
    res.json(category);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/categories/:id', async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const filenames = await locked(async () => {
      const catalog = await readCatalog();
      const current = catalog.categories.find((item) => item.id === id);
      if (!current) throw httpError(404, 'Categoria não encontrada.');
      const removed = catalog.pieces.filter((item) => item.categoryId === id);
      catalog.categories = catalog.categories.filter((item) => item.id !== id);
      catalog.pieces = catalog.pieces.filter((item) => item.categoryId !== id);
      await writeCatalog(catalog);
      return removed.flatMap((item) => item.photos.map((photo) => photo.filename));
    });
    await Promise.all(filenames.map((filename) => removePhotoFile(filename)));
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post('/api/pieces', upload.array('photos', MAX_FILES), async (req, res, next) => {
  const files = Array.isArray(req.files) ? req.files : [];
  let committed = false;
  try {
    const piece = await locked(async () => {
      const catalog = await readCatalog();
      const categoryId = typeof req.body.categoryId === 'string' ? req.body.categoryId : '';
      if (!catalog.categories.some((item) => item.id === categoryId)) {
        throw httpError(404, 'Categoria não encontrada.');
      }
      const name = normalizeName(req.body.name, 'nome da peça', 80);
      const price = parsePrice(req.body.price);
      const notes = normalizeNotes(req.body.notes);
      const now = new Date().toISOString();
      const created = {
        id: randomUUID(),
        categoryId,
        name,
        price,
        notes,
        photos: files.map(toPhoto),
        createdAt: now,
        updatedAt: now,
      };
      catalog.pieces.push(created);
      await writeCatalog(catalog);
      return created;
    });
    committed = true;
    res.status(201).json(piece);
  } catch (error) {
    if (!committed) await cleanupUploads(files);
    next(error);
  }
});

app.patch('/api/pieces/:id', async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const name = normalizeName(req.body?.name, 'nome da peça', 80);
    const price = parsePrice(req.body?.price);
    const notes = normalizeNotes(req.body?.notes);
    const piece = await locked(async () => {
      const catalog = await readCatalog();
      const current = catalog.pieces.find((item) => item.id === id);
      if (!current) throw httpError(404, 'Peça não encontrada.');
      current.name = name;
      current.price = price;
      current.notes = notes;
      current.updatedAt = new Date().toISOString();
      await writeCatalog(catalog);
      return current;
    });
    res.json(piece);
  } catch (error) {
    next(error);
  }
});

app.post('/api/pieces/:id/photos', upload.array('photos', MAX_FILES), async (req, res, next) => {
  const files = Array.isArray(req.files) ? req.files : [];
  let committed = false;
  try {
    if (!files.length) throw httpError(400, 'Selecione ao menos uma foto.');
    const id = param(req.params.id);
    const piece = await locked(async () => {
      const catalog = await readCatalog();
      const current = catalog.pieces.find((item) => item.id === id);
      if (!current) throw httpError(404, 'Peça não encontrada.');
      current.photos.push(...files.map(toPhoto));
      current.updatedAt = new Date().toISOString();
      await writeCatalog(catalog);
      return current;
    });
    committed = true;
    res.json(piece);
  } catch (error) {
    if (!committed) await cleanupUploads(files);
    next(error);
  }
});

app.delete('/api/pieces/:id', async (req, res, next) => {
  try {
    const id = param(req.params.id);
    const filenames = await locked(async () => {
      const catalog = await readCatalog();
      const current = catalog.pieces.find((item) => item.id === id);
      if (!current) throw httpError(404, 'Peça não encontrada.');
      catalog.pieces = catalog.pieces.filter((item) => item.id !== id);
      await writeCatalog(catalog);
      return current.photos.map((photo) => photo.filename);
    });
    await Promise.all(filenames.map((filename) => removePhotoFile(filename)));
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.delete('/api/pieces/:pieceId/photos/:photoId', async (req, res, next) => {
  try {
    const pieceId = param(req.params.pieceId);
    const photoId = param(req.params.photoId);
    const filename = await locked(async () => {
      const catalog = await readCatalog();
      const piece = catalog.pieces.find((item) => item.id === pieceId);
      if (!piece) throw httpError(404, 'Peça não encontrada.');
      const photo = piece.photos.find((item) => item.id === photoId);
      if (!photo) throw httpError(404, 'Foto não encontrada.');
      piece.photos = piece.photos.filter((item) => item.id !== photo.id);
      piece.updatedAt = new Date().toISOString();
      await writeCatalog(catalog);
      return photo.filename;
    });
    await removePhotoFile(filename);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Não encontrado.' });
});

app.use('/photos', express.static(PHOTOS_DIR, { fallthrough: false, index: false }));

if (WITH_CLIENT) {
  const dist = path.join(ROOT, 'dist');
  if (!existsSync(dist)) {
    console.error('A pasta dist não foi encontrada. Use npm start para gerar o aplicativo antes de abrir.');
    process.exit(1);
  }
  app.use(express.static(dist));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.sendFile(path.join(dist, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

app.use((error, req, res, _next) => {
  const uploadRejected =
    error instanceof multer.MulterError || error.message === 'Envie apenas fotos JPG, PNG ou WebP.';
  let status = error.status || 500;
  let message = error.status ? error.message : 'Algo deu errado. Tente de novo.';

  if (error instanceof multer.MulterError) {
    status = 400;
    if (error.code === 'LIMIT_FILE_SIZE') message = 'Cada foto pode ter no máximo 25 MB.';
    else if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Envie no máximo 20 fotos por vez.';
    } else message = 'Não foi possível receber as fotos.';
  }

  const files = Array.isArray(req.files) ? req.files : [];
  const finish = () => {
    if (res.headersSent) return;
    if (status === 500) console.error(error);
    res.status(status).json({ error: message });
  };

  if (uploadRejected && files.length) {
    cleanupUploads(files).then(finish, finish);
    return;
  }
  finish();
});

ensureStore()
  .then(() => {
    const server = app.listen(PORT, HOST, () => {
      console.log('Eleganza Semijoias em http://127.0.0.1:' + PORT);
      for (const url of lanUrls()) {
        console.log(`No celular, abra ${url}`);
      }
      if (!WITH_CLIENT) {
        console.log('Interface de desenvolvimento: http://127.0.0.1:5173');
      }
      console.log(`Dados em ${DATA_DIR}`);
    });
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`A porta ${PORT} já está em uso. Feche a outra cópia do Eleganza e tente de novo.`);
      } else {
        console.error(error);
      }
      process.exit(1);
    });
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
