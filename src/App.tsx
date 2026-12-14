import React, { useEffect, useState } from 'react';
import {
  AiAnalysisResult,
  AppTab,
  DrillResult,
  matchesProfileSetup,
  PlayerProfile,
} from './types/sensitivity';
import {
  createDefaultProfile,
  generateId,
  isOnboardingDone,
  loadActiveProfileId,
  loadProfiles,
  markOnboardingDone,
  saveActiveProfileId,
  saveProfiles,
} from './utils/profileStorage';
import { TopBar } from './components/TopBar';
import { InitialSetupWizard } from './components/InitialSetupWizard';
import { ProfilesPanel } from './components/ProfilesPanel';
import { CalibrationArena } from './components/CalibrationArena';
import { AiAnalyzerPanel } from './components/AiAnalyzerPanel';
import { ConverterPanel } from './components/ConverterPanel';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Erreur inattendue.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-xl px-6 py-16 text-center">
          <h2 className="font-display text-xl font-bold text-white">
            Une erreur d’affichage est survenue
          </h2>
          <p className="mt-2 text-sm text-slate-400">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-6 rounded-lg bg-[#FF4655] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E13847]"
          >
            Réessayer
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [profiles, setProfiles] = useState<PlayerProfile[]>(() => {
    const stored = loadProfiles();
    return stored.length > 0 ? stored : [createDefaultProfile()];
  });

  const [activeId, setActiveId] = useState<string>(() => {
    const storedProfiles = loadProfiles();
    const savedId = loadActiveProfileId();
    if (savedId && storedProfiles.some((p) => p.id === savedId)) {
      return savedId;
    }
    return storedProfiles[0]?.id ?? '';
  });

  const [showWizard, setShowWizard] = useState<boolean>(() => !isOnboardingDone());
  const [activeTab, setActiveTab] = useState<AppTab>('profil');

  // Ensure activeId always points to a valid profile
  const activeProfile =
    profiles.find((p) => p.id === activeId) ?? profiles[0] ?? createDefaultProfile();

  // Auto-save profiles & activeId to localStorage whenever state updates
  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    if (activeProfile?.id) {
      saveActiveProfileId(activeProfile.id);
    }
  }, [activeProfile?.id]);

  const handleWizardComplete = (newProfile: PlayerProfile, goToCalibration: boolean) => {
    const firstTime = !isOnboardingDone();
    markOnboardingDone();

    setProfiles((prev) => {
      if (firstTime && prev.length === 1 && prev[0].drills.length === 0) {
        return [newProfile];
      }
      return [newProfile, ...prev];
    });
    setActiveId(newProfile.id);
    setShowWizard(false);
    setActiveTab(goToCalibration ? 'calibration' : 'profil');
  };

  const handleUpdateProfile = (updated: PlayerProfile) => {
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDuplicateProfile = (source: PlayerProfile) => {
    const copy: PlayerProfile = {
      ...source,
      id: generateId(),
      name: `${source.name} (Copie)`,
      updatedAt: new Date().toISOString(),
    };
    setProfiles((prev) => [copy, ...prev]);
    setActiveId(copy.id);
  };

  const handleDeleteProfile = (id: string) => {
    setProfiles((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (next.length === 0) {
        const fallback = createDefaultProfile();
        setActiveId(fallback.id);
        return [fallback];
      }
      if (activeId === id) {
        setActiveId(next[0].id);
      }
      return next;
    });
  };

  const handleImportProfiles = (imported: PlayerProfile[]) => {
    const sanitized = imported.filter(
      (p) => p && typeof p.dpi === 'number' && typeof p.valorantSens === 'number'
    );
    if (sanitized.length === 0) return;
    setProfiles((prev) => [...sanitized, ...prev]);
    setActiveId(sanitized[0].id);
  };

  const handleSaveDrill = (result: DrillResult) => {
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === activeProfile.id
          ? {
              ...p,
              updatedAt: new Date().toISOString(),
              drills: [result, ...p.drills].slice(0, 120),
            }
          : p
      )
    );
  };

  const handleClearHistory = (scope: 'current' | 'all') => {
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== activeProfile.id) return p;
        const nextDrills =
          scope === 'all'
            ? []
            : p.drills.filter((d) => !matchesProfileSetup(d, p.dpi, p.valorantSens));
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          drills: nextDrills,
          lastAnalysis: nextDrills.length === 0 ? undefined : p.lastAnalysis,
        };
      })
    );
  };

  const handleDeleteDrill = (drillId: string) => {
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== activeProfile.id) return p;
        const nextDrills = p.drills.filter((d) => d.id !== drillId);
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          drills: nextDrills,
          lastAnalysis: nextDrills.length === 0 ? undefined : p.lastAnalysis,
        };
      })
    );
  };

  const handleSaveAnalysis = (analysis: AiAnalysisResult) => {
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === activeProfile.id
          ? {
              ...p,
              updatedAt: new Date().toISOString(),
              lastAnalysis: analysis,
            }
          : p
      )
    );
  };

  const handleApplyRecommended = (dpi: number, sens: number, scopedSens?: number) => {
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === activeProfile.id
          ? {
              ...p,
              dpi,
              valorantSens: Math.round(sens * 1000) / 1000,
              scopedSens: scopedSens !== undefined ? scopedSens : p.scopedSens,
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setShowWizard(false);
          setActiveTab(tab);
        }}
        onStartTest={() => {
          setShowWizard(false);
          setActiveTab('calibration');
        }}
      />

      <AppErrorBoundary>
        <main>
          {showWizard ? (
            <InitialSetupWizard
              isFirstLaunch={!isOnboardingDone()}
              onComplete={handleWizardComplete}
              onCancel={
                isOnboardingDone()
                  ? () => {
                      setShowWizard(false);
                    }
                  : undefined
              }
            />
          ) : activeTab === 'profil' ? (
            <ProfilesPanel
              profiles={profiles}
              activeProfile={activeProfile}
              onSelectProfile={setActiveId}
              onUpdateProfile={handleUpdateProfile}
              onCreateNewProfile={() => setShowWizard(true)}
              onDuplicateProfile={handleDuplicateProfile}
              onDeleteProfile={handleDeleteProfile}
              onImportProfiles={handleImportProfiles}
              onClearHistory={handleClearHistory}
              onDeleteDrill={handleDeleteDrill}
              onGoToCalibration={() => setActiveTab('calibration')}
              onGoToAnalysis={() => setActiveTab('analyse')}
            />
          ) : activeTab === 'calibration' ? (
            <CalibrationArena
              profile={activeProfile}
              onSaveDrill={handleSaveDrill}
              onGoToAnalysis={() => setActiveTab('analyse')}
            />
          ) : activeTab === 'analyse' ? (
            <AiAnalyzerPanel
              profile={activeProfile}
              onSaveAnalysis={handleSaveAnalysis}
              onApplyRecommended={handleApplyRecommended}
              onClearHistory={handleClearHistory}
              onGoToCalibration={() => setActiveTab('calibration')}
            />
          ) : (
            <ConverterPanel
              profile={activeProfile}
              onApplyPreset={(dpi, sens) => {
                handleApplyRecommended(dpi, sens);
                setActiveTab('profil');
              }}
            />
          )}
        </main>
      </AppErrorBoundary>
    </div>
  );
}
