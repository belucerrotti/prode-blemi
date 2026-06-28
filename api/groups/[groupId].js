import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, '..', '..', 'data', 'groups.json');

async function ensureDataFile() {
  const dir = path.dirname(DATA_FILE);
  await fs.mkdir(dir, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, JSON.stringify({}), 'utf8');
  }
}

async function readGroups() {
  await ensureDataFile();
  const content = await fs.readFile(DATA_FILE, 'utf8');
  return JSON.parse(content || '{}');
}

async function writeGroups(groups) {
  await ensureDataFile();
  await fs.writeFile(DATA_FILE, JSON.stringify(groups, null, 2), 'utf8');
}

export default async function handler(req, res) {
  const { groupId } = req.query;
  const groups = await readGroups();
  const group = groups[groupId];

  if (!group) {
    return res.status(404).json({ error: 'Grupo no encontrado' });
  }

  if (req.method === 'GET') {
    return res.status(200).json({ group });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    if (body.action === 'join') {
      const { alias } = body;
      if (!alias || !alias.trim()) {
        return res.status(400).json({ error: 'Alias requerido' });
      }

      const name = alias.trim();
      if (!group.participants.includes(name)) {
        group.participants.push(name);
      }

      await writeGroups(groups);
      return res.status(200).json({ group });
    }

    if (body.action === 'predictions') {
      const { playerName, matchId, prediction } = body;
      if (!playerName || !matchId) {
        return res.status(400).json({ error: 'Datos incompletos' });
      }

      if (!group.predictionsByPlayer[playerName]) {
        group.predictionsByPlayer[playerName] = {};
      }

      group.predictionsByPlayer[playerName][matchId] = prediction;

      await writeGroups(groups);
      return res.status(200).json({ group });
    }
  }

  return res.status(405).json({ error: 'Método no permitido' });
}
