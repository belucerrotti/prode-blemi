import express from 'express';

const app = express();
const port = 3001;

app.use(express.json());

const groups = new Map();

const makeGroupId = () => Math.random().toString(36).slice(2, 10);

app.post('/api/groups', (req, res) => {
  const { groupName } = req.body;
  const groupId = makeGroupId();

  groups.set(groupId, {
    id: groupId,
    name: groupName || 'Mundial 2026',
    participants: [],
    predictionsByPlayer: {},
  });

  res.json({ group: groups.get(groupId) });
});

app.get('/api/groups/:groupId', (req, res) => {
  const group = groups.get(req.params.groupId);
  if (!group) {
    return res.status(404).json({ error: 'Grupo no encontrado' });
  }

  res.json({ group });
});

app.post('/api/groups/:groupId/join', (req, res) => {
  const group = groups.get(req.params.groupId);
  const { alias } = req.body;

  if (!group) {
    return res.status(404).json({ error: 'Grupo no encontrado' });
  }

  if (!alias || !alias.trim()) {
    return res.status(400).json({ error: 'Alias requerido' });
  }

  const name = alias.trim();
  if (!group.participants.includes(name)) {
    group.participants.push(name);
  }

  res.json({ group });
});

app.post('/api/groups/:groupId/predictions', (req, res) => {
  const group = groups.get(req.params.groupId);
  const { playerName, matchId, prediction } = req.body;

  if (!group) {
    return res.status(404).json({ error: 'Grupo no encontrado' });
  }

  if (!playerName || !matchId) {
    return res.status(400).json({ error: 'Datos incompletos' });
  }

  if (!group.predictionsByPlayer[playerName]) {
    group.predictionsByPlayer[playerName] = {};
  }

  group.predictionsByPlayer[playerName][matchId] = prediction;

  res.json({ group });
});

app.listen(port, () => {
  console.log(`Servidor corriendo en http://localhost:${port}`);
});
