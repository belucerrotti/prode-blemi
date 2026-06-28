import { useEffect, useMemo, useState } from 'react';
import initialMatches from './match-results.json';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const GROUP_KEY = (groupId) => `prode-group-${groupId}`;
const PARTICIPANTS_KEY = (groupId) => `prode-participants-${groupId}`;
const PREDICTIONS_KEY = (groupId) => `prode-predictions-${groupId}`;
const PLAYER_NAME_KEY = (groupId) => `prode-player-${groupId}`;

const makeGroupId = () => Math.random().toString(36).slice(2, 10);

const readLocalGroupData = (groupId) => {
  if (!groupId) return null;

  try {
    const storedGroup = localStorage.getItem(GROUP_KEY(groupId));
    const storedParticipants = localStorage.getItem(PARTICIPANTS_KEY(groupId));
    const storedPredictions = localStorage.getItem(PREDICTIONS_KEY(groupId));
    const storedPlayerName = localStorage.getItem(PLAYER_NAME_KEY(groupId));

    return {
      name: storedGroup ? JSON.parse(storedGroup).name || 'Mundial 2026' : 'Mundial 2026',
      participants: storedParticipants ? JSON.parse(storedParticipants) : [],
      predictionsByPlayer: storedPredictions ? JSON.parse(storedPredictions) : {},
      playerName: storedPlayerName || '',
    };
  } catch (error) {
    console.error(error);
    return null;
  }
};

const writeLocalGroupData = (groupId, name, participants, predictionsByPlayer, playerName = '') => {
  if (!groupId) return;
  localStorage.setItem(GROUP_KEY(groupId), JSON.stringify({ name }));
  localStorage.setItem(PARTICIPANTS_KEY(groupId), JSON.stringify(participants));
  localStorage.setItem(PREDICTIONS_KEY(groupId), JSON.stringify(predictionsByPlayer));
  if (playerName) {
    localStorage.setItem(PLAYER_NAME_KEY(groupId), playerName);
  }
};

const parseScore = (value) => {
  const parsed = Number(value);
  return Number.isNaN(parsed) || parsed < 0 ? '' : parsed;
};

const parseArgentinaDate = (value) => {
  if (!value) return new Date(value);

  const input = String(value).trim();
  const normalized = input.replace(/Z$/i, '');
  const [datePart, timePart] = normalized.split('T');
  if (!datePart || !timePart) return new Date(input);

  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute, second = '00'] = timePart.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute, second);
};

const calculateMatchPoints = (prediction, match) => {
  if (!match.finished || !prediction || prediction.home === '' || prediction.away === '') return 0;

  const predHome = Number(prediction.home);
  const predAway = Number(prediction.away);
  const actualHome = Number(match.score.home);
  const actualAway = Number(match.score.away);

  if (predHome === actualHome && predAway === actualAway) {
    return 12;
  }

  const predDiff = predHome - predAway;
  const resultDiff = actualHome - actualAway;
  const predWinner = Math.sign(predDiff);
  const resultWinner = Math.sign(resultDiff);
  const gotOneTeamGoals = predHome === actualHome || predAway === actualAway;
  const sameOutcome = predWinner === resultWinner;

  if (sameOutcome && gotOneTeamGoals) {
    return 7;
  }

  if (sameOutcome) {
    return 5;
  }

  if (gotOneTeamGoals) {
    return 2;
  }

  return 0;
};

function App() {
  const query = new URLSearchParams(window.location.search);
  const initialGroupId = query.get('group') || '';

  const [groupId, setGroupId] = useState(initialGroupId);
  const [groupName, setGroupName] = useState('Mundial 2026');
  const [alias, setAlias] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [participants, setParticipants] = useState([]);
  const [predictionsByPlayer, setPredictionsByPlayer] = useState({});
  const [activeMatchId, setActiveMatchId] = useState(null);
  const [visiblePredictionsFor, setVisiblePredictionsFor] = useState(null);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    if (!groupId) return;

    const loadGroupFromServer = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/groups/${groupId}`);
        if (!response.ok) {
          throw new Error('No se pudo cargar el grupo');
        }

        const data = await response.json();
        setGroupName(data.group?.name || 'Mundial 2026');
        setParticipants(data.group?.participants || []);
        setPredictionsByPlayer(data.group?.predictionsByPlayer || {});
      } catch (error) {
        const localData = readLocalGroupData(groupId);
        if (localData) {
          setGroupName(localData.name || 'Mundial 2026');
          setParticipants(localData.participants || []);
          setPredictionsByPlayer(localData.predictionsByPlayer || {});
          if (localData.playerName) {
            setPlayerName(localData.playerName);
          }
        }
      }
    };

    loadGroupFromServer();
  }, [groupId]);

  const currentPredictions = playerName ? predictionsByPlayer[playerName] || {} : {};

  const getPredictionForMatch = (matchId) => currentPredictions[matchId] || { home: '', away: '' };
  const hasPrediction = (matchId) => {
    const prediction = getPredictionForMatch(matchId);
    return prediction.home !== '' || prediction.away !== '';
  };

  const getOtherPredictions = (matchId) => {
    return participants
      .filter((name) => name !== playerName)
      .map((name) => ({
        name,
        prediction: predictionsByPlayer[name]?.[matchId] || { home: '', away: '' },
      }));
  };

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const isMatchOpen = (match) => {
    const start = parseArgentinaDate(match.startsAt).getTime();
    const close = start - 15 * 60 * 1000;
    return now.getTime() < close && !match.finished;
  };

  const formatMatchDate = (match) => {
    const date = parseArgentinaDate(match.startsAt);
    return date.toLocaleString('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    });
  };

  const getMatchStatus = (match) => {
    if (match.finished) {
      return 'Finalizado';
    }

    if (isMatchOpen(match)) {
      const remaining = Math.max(0, parseArgentinaDate(match.startsAt).getTime() - now.getTime());
      const minutes = Math.ceil(remaining / 60000);
      return `Abierto, cierra en ${minutes} min`;
    }

    return 'Cerrado para cambios';
  };

  const handleCreateGroup = () => {
    const nextGroupId = makeGroupId();
    setGroupId(nextGroupId);
    setPlayerName('');
    setParticipants([]);
    setPredictionsByPlayer({});
    setAlias('');
    writeLocalGroupData(nextGroupId, groupName, [], {});

    const url = `${window.location.origin}${window.location.pathname}?group=${nextGroupId}`;
    window.history.replaceState({}, '', url);
  };

  const handleJoin = () => {
    if (!alias.trim() || !groupId) return;

    const name = alias.trim();
    const nextParticipants = participants.includes(name) ? participants : [...participants, name];
    setParticipants(nextParticipants);
    setPlayerName(name);
    setAlias('');
    writeLocalGroupData(groupId, groupName, nextParticipants, predictionsByPlayer, name);
  };

  const handlePredictionChange = (matchId, field, value) => {
    if (!playerName) return;
    setPredictionsByPlayer((prev) => ({
      ...prev,
      [playerName]: {
        ...prev[playerName],
        [matchId]: {
          ...(prev[playerName]?.[matchId] || {}),
          [field]: value,
        },
      },
    }));
  };

  const handleSavePredictions = async (matchId) => {
    if (!playerName || !groupId) return;

    try {
      const prediction = getPredictionForMatch(matchId);
      const response = await fetch(`${API_BASE_URL}/api/groups/${groupId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'predictions', playerName, matchId, prediction }),
      });

      const data = await response.json();
      setPredictionsByPlayer(data.group?.predictionsByPlayer || {});
      setActiveMatchId(null);
      writeLocalGroupData(groupId, groupName, participants, data.group?.predictionsByPlayer || {}, playerName);
      alert(`Predicción guardada para ${playerName}`);
    } catch (error) {
      const nextPredictions = {
        ...predictionsByPlayer,
        [playerName]: {
          ...(predictionsByPlayer[playerName] || {}),
          [matchId]: getPredictionForMatch(matchId),
        },
      };
      setPredictionsByPlayer(nextPredictions);
      setActiveMatchId(null);
      writeLocalGroupData(groupId, groupName, participants, nextPredictions, playerName);
      alert(`Predicción guardada para ${playerName}`);
    }
  };

  const scores = useMemo(() => {
    return participants
      .map((name) => {
        const playerPredictions = predictionsByPlayer[name] || {};
        const points = initialMatches.reduce((sum, match) => {
          const prediction = playerPredictions[match.id] || { home: '', away: '' };
          return sum + calculateMatchPoints(prediction, match);
        }, 0);
        return { name, points };
      })
      .sort((a, b) => b.points - a.points);
  }, [participants, predictionsByPlayer]);

  const sortedMatches = [...initialMatches].sort(
    (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
  );

  const shareUrl = `${window.location.origin}${window.location.pathname}?group=${groupId}`;
  const joinedWithLink = Boolean(groupId && !playerName);

  return (
    <div className="app-shell">
      <header className="hero">
        <h1>Prode Mundial 2026</h1>
      </header>

      {!groupId ? (
        <section className="card">
          <h2>Crear un grupo</h2>
          <label>
            Nombre del grupo
            <input value={groupName} onChange={(e) => setGroupName(e.target.value)} />
          </label>
          <button className="primary-button" onClick={handleCreateGroup}>Crear link de grupo</button>
        </section>
      ) : joinedWithLink ? (
        <section className="card">
          <h2>Te uniste con un link</h2>
          <p>Grupo: <strong>{groupName}</strong></p>
          <p>Compartí este link con tus amigos para que se sumen:</p>
          <input className="link-input" readOnly value={shareUrl} />
          <label>
            Tu apodo
            <input value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Ej: Tucu" />
          </label>
          <button className="primary-button" onClick={handleJoin}>Entrar al grupo</button>
        </section>
      ) : (
        <section className="card">
          <h2>Grupo: {groupName}</h2>
          <p>Link compartido:</p>
          <input className="link-input" readOnly value={shareUrl} />
          <p>Entraste como: <strong>{playerName}</strong></p>
        </section>
      )}

      {groupId && playerName && (
        <section className="card card-main">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Bienvenido</p>
              <h2>{playerName}, armá tu prode</h2>
              <p className="subtext">Elegí tus predicciones y compartí el link para que otros se sumen.</p>
            </div>
            <div className="group-info">
              <span>Grupo</span>
              <strong>{groupName}</strong>
              <input className="link-input" readOnly value={shareUrl} />
            </div>
          </div>

          <div className="participants-section">
            <h3>Integrantes del grupo ({participants.length})</h3>
            {participants.length === 0 ? (
              <p className="empty-text">Aún no hay participantes. Compartí el link para que se sumen.</p>
            ) : (
              <ul className="participants-list">
                {participants.map((name) => (
                  <li key={name} className={name === playerName ? 'current-player' : ''}>
                    <span className="participant-name">{name}</span>
                    {name === playerName && <span className="badge">(Vos)</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="matches-list">
            {sortedMatches.map((match) => {
              const open = isMatchOpen(match);
              const prediction = getPredictionForMatch(match.id);
              const matchHasPrediction = hasPrediction(match.id);
              const showPredictionForm = activeMatchId === match.id;
              const otherPredictions = getOtherPredictions(match.id);

              return (
                <article key={match.id} className="match-card">
                  <div className="match-main">
                    <div>
                      <h3>{match.home} vs {match.away}</h3>
                      <p className="match-meta">{formatMatchDate(match)} · {getMatchStatus(match)}</p>
                      {match.finished && (
                        <p className="match-result">Resultado oficial: {match.score.home}-{match.score.away}</p>
                      )}
                      {matchHasPrediction && (
                        <p className="your-prediction">
                          <span>Tu predicción:</span>
                          <strong>{prediction.home}-{prediction.away}</strong>
                          {open && (
                            <button
                              className="icon-button"
                              onClick={() => setActiveMatchId(match.id)}
                              aria-label="Editar predicción"
                            >
                              ✎
                            </button>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="match-actions">
                      {!match.finished && (
                        <button
                          className="primary-button"
                          onClick={() => setActiveMatchId(match.id)}
                        >
                          {matchHasPrediction ? 'Editar predicción' : 'Cargar predicciones'}
                        </button>
                      )}
                      <button
                        className="secondary-button"
                        onClick={() => setVisiblePredictionsFor(visiblePredictionsFor === match.id ? null : match.id)}
                      >
                        {visiblePredictionsFor === match.id ? 'Ocultar predicciones' : 'Ver predicciones'}
                      </button>
                    </div>
                  </div>

                  {showPredictionForm && (
                    <div className="prediction-form">
                      <div className="prediction-inputs">
                        <label>
                          <span>{match.home}</span>
                          <input
                            type="number"
                            min="0"
                            value={prediction.home}
                            onChange={(e) => handlePredictionChange(match.id, 'home', parseScore(e.target.value))}
                            disabled={!open}
                          />
                        </label>
                        <span className="vs-text">-</span>
                        <label>
                          <span>{match.away}</span>
                          <input
                            type="number"
                            min="0"
                            value={prediction.away}
                            onChange={(e) => handlePredictionChange(match.id, 'away', parseScore(e.target.value))}
                            disabled={!open}
                          />
                        </label>
                      </div>
                      <button
                        className="save-button"
                        onClick={() => handleSavePredictions(match.id)}
                        disabled={!open}
                      >
                        Guardar predicción
                      </button>
                    </div>
                  )}

                  {visiblePredictionsFor === match.id && (
                    <div className="other-predictions">
                      <h4>Predicciones del grupo</h4>
                      {otherPredictions.length === 0 ? (
                        <p className="empty-text">No hay otros participantes aún.</p>
                      ) : (
                        <ul>
                          {otherPredictions.map(({ name, prediction }) => (
                            <li key={name}>
                              <span>{name}:</span>
                              {prediction.home === '' && prediction.away === '' ? (
                                <em> Sin predicción</em>
                              ) : (
                                <strong> {prediction.home}-{prediction.away}</strong>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default App;
