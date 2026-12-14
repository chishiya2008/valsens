import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY est manquante dans les variables d’environnement.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-sensitivity', async (req, res) => {
    try {
      const { profile, drills, screenshotBase64, screenshotMimeType, playerNotes } = req.body ?? {};

      if (!profile || typeof profile.dpi !== 'number' || typeof profile.valorantSens !== 'number') {
        res.status(400).json({ error: 'Profil DPI et sensibilité Valorant requis pour l’analyse.' });
        return;
      }

      const ai = getAiClient();

      const edpi = Math.round(profile.dpi * profile.valorantSens * 10) / 10;
      const cmPer360 = Math.round((13158.97 / Math.max(edpi, 1)) * 10) / 10;

      const drillSummary = Array.isArray(drills) && drills.length > 0
        ? drills.map((d: Record<string, unknown>, idx: number) => {
            const ts = d.telemetrySummary as Record<string, unknown> | undefined;
            const breakdown = (ts?.shotBreakdown as Record<string, number> | undefined) ?? undefined;
            const engs = Array.isArray(d.engagements)
              ? (d.engagements as Array<Record<string, unknown>>)
              : [];

            const phaseSummary = ts
              ? `\n   - Pré-apparition (Crosshair Placement): erreur moyenne ${ts.avgPreSpawnErrorDeg}°, biais vertical tête ${Number(ts.avgPreSpawnPitchBiasDeg) >= 0 ? '+' : ''}${ts.avgPreSpawnPitchBiasDeg}° (+ = trop haut, - = trop bas)` +
                `\n   - Mouvement souris: latence début mouvement ${ts.avgReactionLatencyMs}ms, pic vitesse ${ts.avgPeakSpeedDegPerSec}°/s, rectitude trajectoire ${ts.avgPathEfficiencyPct}%, overshoot moyen ${ts.avgOvershootDeg}°` +
                `\n   - Tirs & Kill: 1er tir à ${ts.avgFirstShotMs}ms, micro-correction jusqu'au kill ${ts.avgMicroCorrectionMs}ms, écart moyen à la tête ${ts.avgHeadDistCm}cm (biais X ${Number(ts.avgShotYawBiasDeg) >= 0 ? '+' : ''}${ts.avgShotYawBiasDeg}°, biais Y ${Number(ts.avgShotPitchBiasDeg) >= 0 ? '+' : ''}${ts.avgShotPitchBiasDeg}°)` +
                (breakdown
                  ? `\n   - Répartition tirs: ${breakdown.head} Têtes, ${breakdown.body} Corps, ${breakdown.cover} Couverts, ${breakdown.miss} Manqués`
                  : '')
              : '';

            const sampleTraces =
              engs.length > 0
                ? '\n   - Détail duels représentatifs (de A à Z):\n' +
                  engs
                    .slice(0, 6)
                    .map((e) => {
                      const shots = Array.isArray(e.shots)
                        ? (e.shots as Array<Record<string, unknown>>)
                        : [];
                      const traj = Array.isArray(e.trajectory)
                        ? (e.trajectory as Array<Record<string, unknown>>)
                        : [];
                      const shotStr = shots
                        .map(
                          (s) =>
                            `[${s.tMs}ms ${s.result} X:${Number(s.yawOffsetDeg) >= 0 ? '+' : ''}${s.yawOffsetDeg}° Y:${Number(s.pitchOffsetDeg) >= 0 ? '+' : ''}${s.pitchOffsetDeg}° (${s.headDistCm}cm)]`
                        )
                        .join(' ');
                      const pathStr = traj
                        .filter((_, ti) => ti === 0 || ti === traj.length - 1 || ti % 3 === 0)
                        .map((p) => `${p.tMs}ms(${p.errYawDeg}°,${p.errPitchDeg}°@${p.speedDegPerSec}°/s)`)
                        .join(' -> ');
                      return `     * #${e.index} (${e.agentName} sur ${e.mapName}, ${e.distanceM}m): Pré-spawn (${e.preSpawnYawOffsetDeg}°, ${e.preSpawnPitchOffsetDeg}°), flick requis ${e.requiredFlickDeg}°, départ souris ${e.reactionLatencyMs}ms, 1er tir ${e.firstShotMs}ms, kill (${e.killZone}) à ${e.timeToKillMs}ms, rectitude ${e.pathEfficiencyPct}%, overshoot ${e.overshootDeg}°, undershoot ${e.undershootStopDeg}°.\n       Trajectoire: ${pathStr}\n       Tirs: ${shotStr}`;
                    })
                    .join('\n')
                : '';

            return `Test #${idx + 1} (${d.modeLabel ?? d.mode}${d.mapId ? ` · Map ${String(d.mapId)}` : ''}): Précision ${d.accuracyPct}%, Headshots ${d.headshotPct}%, Temps moyen ${d.avgTimeMs}ms, Overshoot ${d.overshootPct}%, Undershoot ${d.undershootPct}%, Jitter ${d.jitterPx}px, Courbe duel: ${d.adaptivePreview ? 'Activée' : 'Désactivée'}${phaseSummary}${sampleTraces}`;
          }).join('\n\n')
        : 'Aucun test d’arène enregistré pour ce réglage — analyse basée sur le matériel, le rôle et le ressenti du joueur.';

      const promptText = `Tu es un coach biomécanique et analyste de visée Valorant de niveau Radiant.
Analyse de A à Z l'intégralité des données du joueur ci-dessous : position du viseur AVANT l'apparition du bot (crosshair placement), départ et trajectoire complète de la souris (vitesse, rectitude, overshoot, undershoot), position exacte de chaque tir par rapport au centre de la tête (X droite/gauche, Y haut/bas en degrés et cm) et temps jusqu'au kill final.

PROFIL JOUEUR:
- Nom du profil: ${profile.name || 'Principal'}
- Agent / Rôle principal: ${profile.role || 'Polyvalent'}
- DPI souris actuel: ${profile.dpi}
- Sensibilité Valorant actuelle: ${profile.valorantSens}
- Multiplicateur viseur (Scoped): ${profile.scopedSens ?? 1.0}
- eDPI actuel: ${edpi} (${cmPer360} cm/360°)
- Polling rate: ${profile.pollingRateHz ?? 1000} Hz
- Prise en main (Grip): ${profile.gripStyle || 'Claw'}
- Tapis / Espace bureau: ${profile.mousepadSize || 'Large (450x400mm)'}
- Ressenti du joueur: ${playerNotes || 'Aucun commentaire supplémentaire'}

TÉLÉMÉTRIE COMPLÈTE DE A À Z (Arène 3D 1:1):
${drillSummary}

CONSIGNES D'ANALYSE DE A À Z:
1. Pré-apparition & Crosshair Placement (preSpawnAnalysis): analyse où se trouve le viseur avant l'apparition du bot, si la hauteur de tête (biais vertical Y) est tenue ou trop basse/haute, et le coût angulaire avant même de bouger.
2. Trajectoire souris & Flick (mouseTrajectoryAnalysis): analyse la latence de démarrage, le pic de vitesse, la rectitude du tracé, les dépassements (overshoot) ou arrêts trop courts (undershoot), et la micro-correction entre le 1er tir et le kill.
3. Emplacement des tirs, Hauteur tête & Kill (shotPlacementAnalysis): analyse la précision de chaque tir par rapport à la tête (biais droite/gauche X, haut/bas Y en degrés/cm), les tirs dans le décor/couvert et ce qui sépare les headshots des kills corps.
4. Calcule une sensibilité Valorant optimale à 3 décimales (ex: 0.285) et indique le DPI optimal (800 ou 1600 DPI).
5. Propose une courbe de précision ou stabilité linéaire et 3 exercices ciblés de 5 min.
6. Réponds intégralement en français clair, chiffré et actionnable.`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (screenshotBase64 && typeof screenshotBase64 === 'string') {
        const cleanBase64 = screenshotBase64.includes(',')
          ? screenshotBase64.split(',')[1]
          : screenshotBase64;
        parts.push({
          inlineData: {
            mimeType: typeof screenshotMimeType === 'string' && screenshotMimeType ? screenshotMimeType : 'image/png',
            data: cleanBase64,
          },
        });
      }
      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'Tu es un expert en ergonomie FPS et calibration Valorant. Tu analyses toute la séquence du duel (pré-spawn, trajectoire souris, écarts de tir autour de la tête, time-to-kill) et fournis des recommandations mathématiques réalistes (eDPI typique Valorant entre 180 et 400 sauf profil spécifique) basées strictement sur les métriques fournies.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnosisTitle: {
                type: Type.STRING,
                description: 'Titre court du diagnostic (ex: Overshoot modéré sur les micro-corrections).',
              },
              diagnosisSummary: {
                type: Type.STRING,
                description: 'Synthèse globale de 2 à 3 phrases reliant les métriques et la recommandation de sensibilité.',
              },
              preSpawnAnalysis: {
                type: Type.STRING,
                description: 'Analyse de la position avant apparition du bot (hauteur de tête, angle initial, temps de réaction au spawn).',
              },
              mouseTrajectoryAnalysis: {
                type: Type.STRING,
                description: 'Analyse complète du mouvement souris de l’apparition jusqu’au kill (vitesse, rectitude, overshoot, undershoot, micro-ajustement).',
              },
              shotPlacementAnalysis: {
                type: Type.STRING,
                description: 'Analyse de l’emplacement des tirs vs la tête (biais horizontal/vertical, distance en cm, tirs dans le couvert/corps).',
              },
              tendency: {
                type: Type.STRING,
                description: 'Une valeur parmi: Trop rapide, Optimale, Trop lente, Instable.',
              },
              recommendedDpi: {
                type: Type.INTEGER,
                description: 'DPI recommandé (ex: 800 ou 1600).',
              },
              recommendedSens: {
                type: Type.NUMBER,
                description: 'Sensibilité Valorant recommandée à 3 décimales (ex: 0.312).',
              },
              recommendedScopedSens: {
                type: Type.NUMBER,
                description: 'Multiplicateur viseur recommandé (ex: 1.0).',
              },
              curveSuggestion: {
                type: Type.STRING,
                description: 'Conseil concret pour la zone de duel vs flick (courbe linéaire vs micro-précision).',
              },
              screenshotObservation: {
                type: Type.STRING,
                description: 'Observation sur la capture d’écran si fournie, sinon chaîne vide.',
              },
              trainingPlan: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 exercices courts et concrets pour verrouiller la mémoire musculaire.',
              },
            },
            required: [
              'diagnosisTitle',
              'diagnosisSummary',
              'preSpawnAnalysis',
              'mouseTrajectoryAnalysis',
              'shotPlacementAnalysis',
              'tendency',
              'recommendedDpi',
              'recommendedSens',
              'recommendedScopedSens',
              'curveSuggestion',
              'trainingPlan',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json({ analysis: parsed });
    } catch (error) {
      console.error('Erreur /api/analyze-sensitivity:', error);
      const message = error instanceof Error ? error.message : 'Erreur inconnue lors de l’analyse IA.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ValSens Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
