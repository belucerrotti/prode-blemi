import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, '..', 'data', 'groups.json');

const makeGroupId = () => Math.random().toString(36).slice(2, 10);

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
  if (req.method === 'POST') {
    const { groupName } = req.body || {};
    const groups = await readGroups();
    const groupId = makeGroupId();

    groups[groupId] = {
      id: groupId,
      name: groupName || 'Mundial 2026',
      participants: [],
      predictionsByPlayer: {},
    };

    await writeGroups(groups);
    return res.status(200).json({ group: groups[groupId] });
  }

  return res.status(405).json({ error: 'Método no permitido' });
}
