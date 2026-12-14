import React, { useState } from 'react';
import { ImagePlus, Check, AlertCircle, X, ArrowRight, Trash2 } from 'lucide-react';
import {
  AiAnalysisResult,
  computeCmPer360,
  computeEdpi,
  matchesProfileSetup,
  PlayerProfile,
} from '../types/sensitivity';
import { EngagementReplaySvg } from './EngagementReplaySvg';

interface AiAnalyzerPanelProps {
  profile: PlayerProfile;
  onSaveAnalysis: (analysis: AiAnalysisResult) => void;
  onApplyRecommended: (dpi: number, sens: number, scopedSens: number) => void;
  onClearHistory: (scope: 'current' | 'all') => void;
  onGoToCalibration: () => void;
}

export const AiAnalyzerPanel: React.FC<AiAnalyzerPanelProps> = ({
  profile,
  onSaveAnalysis,
  onApplyRecommended,
  onClearHistory,
  onGoToCalibration,
}) => {
  const [playerNotes, setPlayerNotes] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [screenshotMime, setScreenshotMime] = useState<string>('image/png');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  const analysis = profile.lastAnalysis;
  const currentEdpi = computeEdpi(profile.dpi, profile.valorantSens);
  const currentCm = computeCmPer360(profile.dpi, profile.valorantSens);
  const matchingDrills = profile.drills.filter((d) =>
    matchesProfileSetup(d, profile.dpi, profile.valorantSens)
  );
  const latestTraceDrill = matchingDrills.find(
    (d) => Array.isArray(d.engagements) && d.engagements.length > 0
  );

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotMime(file.type || 'image/png');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshotDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const buildLocalTelemetryFallback = (): AiAnalysisResult => {
    const avgOf = (vals: number[]) =>
      vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;

    const latest = matchingDrills[0];
    const ts = latest?.telemetrySummary;
    const overshootAvg = Math.round(avgOf(matchingDrills.map((d) => d.overshootPct)));
    const undershootAvg = Math.round(avgOf(matchingDrills.map((d) => d.undershootPct)));
    const hsAvg = Math.round(avgOf(matchingDrills.map((d) => d.headshotPct)));

    let tendency: AiAnalysisResult['tendency'] = 'Optimale';
    let sensFactor = 1.0;
    if (overshootAvg > 28 && overshootAvg > undershootAvg + 8) {
      tendency = 'Trop rapide';
      sensFactor = 0.92;
    } else if (undershootAvg > 28 && undershootAvg > overshootAvg + 8) {
      tendency = 'Trop lente';
      sensFactor = 1.08;
    } else if (matchingDrills.length > 0 && avgOf(matchingDrills.map((d) => d.jitterPx)) > 16) {
      tendency = 'Instable';
      sensFactor = 0.95;
    }

    const recommendedSens =
      Math.round(Math.max(0.05, Math.min(2.5, profile.valorantSens * sensFactor)) * 1000) / 1000;

    return {
      diagnosisTitle:
        matchingDrills.length > 0
          ? `Diagnostic local (${tendency}) — ${currentEdpi} eDPI`
          : `Profil biomécanique de base — ${currentEdpi} eDPI`,
      diagnosisSummary:
        matchingDrills.length > 0
          ? `Analyse calculée localement (hébergement statique sans serveur Node) sur ${matchingDrills.length} session(s) : ${hsAvg}% headshots, ${overshootAvg}% overshoot, ${undershootAvg}% undershoot.`
          : `Analyse locale (sans serveur Node) pour ${profile.dpi} DPI × ${profile.valorantSens.toFixed(3)} (${currentCm} cm/360°, prise ${profile.gripStyle}). Lancez une session 3D pour affiner ce calcul.`,
      preSpawnAnalysis: ts
        ? `Placement initial moyen à ${ts.avgPreSpawnErrorDeg}° de la tête avant apparition, avec un biais vertical de ${ts.avgPreSpawnPitchBiasDeg > 0 ? '+' : ''}${ts.avgPreSpawnPitchBiasDeg}°. Gardez le viseur à hauteur de tête constante avant le spawn.`
        : 'Aucune session enregistrée sur ce réglage pour mesurer le placement pré-apparition.',
      mouseTrajectoryAnalysis: ts
        ? `Temps de réaction initial moyen : ${ts.avgReactionLatencyMs} ms, pic à ${ts.avgPeakSpeedDegPerSec}°/s, rectitude de trajectoire ${ts.avgPathEfficiencyPct}% et overshoot moyen de ${ts.avgOvershootDeg}°.`
        : 'Enregistrez une session dans l’arène 3D pour mesurer la vitesse, la rectitude et le freinage souris.',
      shotPlacementAnalysis: ts
        ? `Distance moyenne des tirs par rapport au centre de la tête : ${ts.avgHeadDistCm} cm (X: ${ts.avgShotYawBiasDeg > 0 ? '+' : ''}${ts.avgShotYawBiasDeg}°, Y: ${ts.avgShotPitchBiasDeg > 0 ? '+' : ''}${ts.avgShotPitchBiasDeg}°). Répartition : ${ts.shotBreakdown.head} tête(s), ${ts.shotBreakdown.body} corps, ${ts.shotBreakdown.cover} couvert, ${ts.shotBreakdown.miss} manqué(s).`
        : 'Aucun tir enregistré pour cartographier la dispersion autour de la tête.',
      tendency,
      recommendedDpi: profile.dpi,
      recommendedSens,
      recommendedScopedSens: profile.scopedSens,
      curveSuggestion:
        tendency === 'Optimale'
          ? 'Conservez une sensibilité linéaire 1:1 (Raw Input activé) pour figer la mémoire musculaire.'
          : `Ajustement progressif vers ${recommendedSens.toFixed(3)} (${computeEdpi(profile.dpi, recommendedSens)} eDPI) ou activation de la courbe duel (-${profile.adaptiveDuelZonePct}% près de la tête).`,
      trainingPlan: [
        '5 min Micro-Headshots (10–18m) : viser uniquement le premier tir parfait sans tirer en mouvement.',
        '5 min Duel Strafe (16m) : synchroniser counter-strafe et suivi souple sur Jett/Reyna/Omen.',
        '5 min Flicks Larges : freiner le flick juste avant la tête sans dépassement.',
      ],
      generatedAt: new Date().toISOString(),
    };
  };

  const handleRunAnalysis = async () => {
    setLoading(true);
    setErrorMsg(null);
    setApplied(false);

    try {
      const res = await fetch('/api/analyze-sensitivity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          drills: matchingDrills.slice(0, 6),
          screenshotBase64: screenshotDataUrl,
          screenshotMimeType: screenshotMime,
          playerNotes: playerNotes.trim(),
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // Static hosting (e.g. GitHub Pages) returns HTML 404 for /api/* routes
        onSaveAnalysis(buildLocalTelemetryFallback());
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Erreur serveur lors de l’analyse IA.');
      }

      const result: AiAnalysisResult = {
        ...data.analysis,
        generatedAt: new Date().toISOString(),
      };
      onSaveAnalysis(result);
    } catch (err) {
      if (window.location.hostname.endsWith('github.io')) {
        onSaveAnalysis(buildLocalTelemetryFallback());
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Impossible de joindre le service d’analyse IA.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!analysis) return;
    onApplyRecommended(
      analysis.recommendedDpi,
      analysis.recommendedSens,
      analysis.recommendedScopedSens
    );
    setApplied(true);
  };

  const recEdpi = analysis
    ? computeEdpi(analysis.recommendedDpi, analysis.recommendedSens)
    : 0;
  const recCm = analysis
    ? computeCmPer360(analysis.recommendedDpi, analysis.recommendedSens)
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Analyse IA Gemini · Profil {profile.name}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Diagnostic biomécanique et calcul de sensibilité
          </h1>
        </div>
        <button
          type="button"
          onClick={onGoToCalibration}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
        >
          Refaire un test d’arène
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Input Context + Optional Screenshot */}
        <section className="space-y-6 rounded-xl border border-slate-800 bg-[#121824] p-6 lg:col-span-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Données transmises à l’IA
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Combinaison de vos réglages actuels et de vos résultats d’arène.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 border-y border-slate-800 py-4 text-xs">
            <div>
              <span className="text-slate-400">Réglage actuel</span>
              <p className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                {profile.dpi} DPI · {profile.valorantSens.toFixed(3)}
              </p>
            </div>
            <div>
              <span className="text-slate-400">eDPI / 360°</span>
              <p className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                {currentEdpi} · {currentCm} cm
              </p>
            </div>
            <div>
              <span className="text-slate-400">Prise / Rôle</span>
              <p className="mt-0.5 font-medium text-slate-200">
                {profile.gripStyle} · {profile.role}
              </p>
            </div>
            <div>
              <span className="text-slate-400">Sessions (ce réglage)</span>
              <div className="mt-0.5 flex items-center gap-2">
                <p className="font-mono font-semibold text-white tabular-nums">
                  {matchingDrills.length}
                  {profile.drills.length !== matchingDrills.length
                    ? ` (${profile.drills.length} profil)`
                    : ''}
                </p>
                {matchingDrills.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onClearHistory('current')}
                    title="Vider l’historique de ce réglage"
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    Vider
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="ai-notes" className="mb-2 block text-xs font-medium text-slate-300">
              Ressenti en duel (optionnel)
            </label>
            <textarea
              id="ai-notes"
              rows={3}
              value={playerNotes}
              onChange={(e) => setPlayerNotes(e.target.value)}
              placeholder="Ex: Je dépasse souvent la tête à longue distance au Vandal, mais j’ai du mal à faire un 180° contre une flash."
              className="w-full rounded-lg border border-slate-700 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#FF4655] focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-300">
              Capture d’écran Valorant (optionnel : réglages, réticule ou stand de tir)
            </span>

            {screenshotDataUrl ? (
              <div className="relative overflow-hidden rounded-lg border border-slate-700 bg-[#0B0F17]">
                <img
                  src={screenshotDataUrl}
                  alt="Capture d’écran Valorant importée"
                  referrerPolicy="no-referrer"
                  className="max-h-44 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setScreenshotDataUrl(null)}
                  aria-label="Retirer la capture"
                  className="absolute top-2 right-2 rounded-md bg-black/75 p-1.5 text-slate-200 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-[#0B0F17]/70 px-4 py-6 text-center transition-colors hover:border-slate-500">
                <ImagePlus className="mb-2 h-5 w-5 text-slate-400" />
                <span className="text-xs font-medium text-slate-300">
                  Importer une capture PNG ou JPG
                </span>
                <span className="mt-1 text-[11px] text-slate-500">
                  L’IA inspectera visuellement votre réticule ou vos paramètres
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleRunAnalysis}
            className="w-full rounded-lg bg-[#FF4655] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E13847] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Analyse IA en cours…' : 'Calculer ma sensibilité parfaite'}
          </button>
        </section>

        {/* Right: A-to-Z Replay + Structured AI Recommendation */}
        <section className="space-y-6 rounded-xl border border-slate-800 bg-[#121824] p-6 lg:col-span-7">
          {latestTraceDrill && !loading && <EngagementReplaySvg drill={latestTraceDrill} />}

          {loading ? (
            <div className="space-y-6">
              <div className="h-6 w-2/3 animate-pulse rounded bg-slate-800" />
              <div className="h-20 w-full animate-pulse rounded bg-slate-800/80" />
              <div className="grid grid-cols-3 gap-4">
                <div className="h-24 animate-pulse rounded bg-slate-800/70" />
                <div className="h-24 animate-pulse rounded bg-slate-800/70" />
                <div className="h-24 animate-pulse rounded bg-slate-800/70" />
              </div>
              <div className="h-32 w-full animate-pulse rounded bg-slate-800/60" />
            </div>
          ) : !analysis ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#0B0F17]/50 px-6 py-10 text-center">
              <h2 className="font-display text-lg font-semibold text-white">
                Prêt pour votre diagnostic complet de A à Z
              </h2>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-400">
                Cliquez sur « Calculer ma sensibilité parfaite » pour que l’IA examine votre
                positionnement avant l’apparition, votre tracé souris, chaque tir autour de la tête
                et votre temps jusqu’au kill.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    Tendance détectée :{' '}
                    <span
                      className={
                        analysis.tendency === 'Optimale'
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }
                    >
                      {analysis.tendency}
                    </span>{' '}
                    ·{' '}
                    {new Date(analysis.generatedAt).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">
                    {analysis.diagnosisTitle}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleApply}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    applied
                      ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'bg-[#FF4655] text-white hover:bg-[#E13847]'
                  }`}
                >
                  {applied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Appliqué au profil
                    </>
                  ) : (
                    'Appliquer ces réglages au profil'
                  )}
                </button>
              </div>

              <p className="text-sm leading-relaxed text-slate-300">
                {analysis.diagnosisSummary}
              </p>

              <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-800 bg-[#0B0F17] p-5 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-slate-400">DPI Recommandé</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                    {analysis.recommendedDpi}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Sensibilité Valorant</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-[#FF4655] tabular-nums">
                    {analysis.recommendedSens.toFixed(3)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Nouvel eDPI</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                    {recEdpi}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Distance 360°</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                    {recCm} cm
                  </p>
                </div>
              </div>

              {(analysis.preSpawnAnalysis ||
                analysis.mouseTrajectoryAnalysis ||
                analysis.shotPlacementAnalysis) && (
                <div className="grid grid-cols-1 gap-3 border-y border-slate-800 py-4 md:grid-cols-3">
                  {analysis.preSpawnAnalysis && (
                    <div className="rounded-lg border border-slate-800/80 bg-[#0B0F17]/80 p-3.5">
                      <h3 className="text-xs font-semibold text-sky-300">
                        1. Pré-apparition & viseur
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                        {analysis.preSpawnAnalysis}
                      </p>
                    </div>
                  )}
                  {analysis.mouseTrajectoryAnalysis && (
                    <div className="rounded-lg border border-slate-800/80 bg-[#0B0F17]/80 p-3.5">
                      <h3 className="text-xs font-semibold text-emerald-300">
                        2. Trajectoire souris → kill
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                        {analysis.mouseTrajectoryAnalysis}
                      </p>
                    </div>
                  )}
                  {analysis.shotPlacementAnalysis && (
                    <div className="rounded-lg border border-slate-800/80 bg-[#0B0F17]/80 p-3.5">
                      <h3 className="text-xs font-semibold text-[#FF6B77]">
                        3. Emplacement tirs & tête
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                        {analysis.shotPlacementAnalysis}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-300">
                    Réglage viseur & courbe de duel
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Multiplicateur ADS recommandé :{' '}
                    <span className="font-mono text-slate-200 tabular-nums">
                      {analysis.recommendedScopedSens.toFixed(2)}×
                    </span>
                    . {analysis.curveSuggestion}
                  </p>
                </div>

                {analysis.screenshotObservation && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-300">
                      Observation sur votre capture
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {analysis.screenshotObservation}
                    </p>
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-semibold text-slate-300">
                    Routine stand de tir (15 min)
                  </h3>
                  <ol className="mt-2 space-y-2">
                    {analysis.trainingPlan.map((step, i) => (
                      <li key={i} className="flex gap-3 text-xs leading-relaxed text-slate-300">
                        <span className="font-mono font-semibold text-[#FF4655] tabular-nums">
                          0{i + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
