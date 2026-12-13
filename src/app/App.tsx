import { lazy, Suspense, useEffect, useState } from 'react';
import { AppProvider, useApp } from './state';
import { useRoute, navigate } from './router';
import { Hud, Dock, Caption } from './Shell';
import { ArtDefs } from '../ui/Art';
import { setCaptionHandler, setSpeechEnabled } from './speech';
import { MapScreen } from '../world/MapScreen';
import { FamilyScreen } from '../world/FamilyScreen';
import { ProfileScreen } from '../world/ProfileScreen';
import type { FamilyId } from './catalog';
import { onUpdateAvailable, applyUpdate } from '../pwa/offline';

const InstrumentScreen = lazy(() => import('../instruments/InstrumentScreen'));
const KnowledgeScreen = lazy(() => import('../learn/KnowledgeScreen'));
const SchoolScreen = lazy(() => import('../learn/SchoolScreen'));
const GameScreen = lazy(() => import('../learn/games/GameScreen'));
const LessonScreen = lazy(() => import('../learn/LessonScreen'));
const TheoryScreen = lazy(() => import('../learn/TheoryScreen'));
const SongsScreen = lazy(() => import('../learn/SongsScreen'));
const SongPlayer = lazy(() => import('../learn/SongPlayer'));
const StudioScreen = lazy(() => import('../studio/StudioScreen'));
const OrchestraScreen = lazy(() => import('../stage/OrchestraScreen'));
const DuetScreen = lazy(() => import('../stage/DuetScreen'));
const StoriesScreen = lazy(() => import('../stage/StoriesScreen'));
const PassScreen = lazy(() => import('../world/PassScreen'));
const ParentsScreen = lazy(() => import('../parents/ParentsScreen'));

function Routes() {
  const path = useRoute();
  const { ready, profile, app, toastMsg } = useApp();
  const [caption, setCaption] = useState<string | null>(null);
  const [update, setUpdate] = useState<ServiceWorkerRegistration | null>(null);
  useEffect(() => setCaptionHandler(setCaption), []);
  useEffect(() => onUpdateAvailable(setUpdate), []);
  useEffect(() => setSpeechEnabled(profile?.settings.readAloud ?? true), [profile?.settings.readAloud]);
  const top = path[0] ?? '';
  useEffect(() => {
    document.documentElement.dataset.screen = top || 'karte';
    if (ready && !profile && top !== 'profil' && top !== 'eltern') navigate('/profil', true);
  }, [ready, profile, top]);
  void app;
  // Vollbild-Szenen ohne HUD und Dock: Duett (zwei Spielerinnen) und laufende Klanggeschichte
  const immersive = top === 'duett' || (top === 'geschichten' && !!path[1]);
  if (!ready) return <div className="loader">Klangwerk startet …</div>;

  let screen: React.ReactNode;
  if (!profile || top === 'profil') screen = top === 'eltern' ? <ParentsScreen /> : <ProfileScreen />;
  else
    switch (top) {
      case '': screen = <MapScreen />; break;
      case 'insel': screen = <FamilyScreen fam={(path[1] ?? 'saiten') as FamilyId} />; break;
      case 'spielen': screen = <InstrumentScreen id={path[1] ?? 'klavier'} />; break;
      case 'wissen': screen = <KnowledgeScreen id={path[1]} />; break;
      case 'schule': screen = <SchoolScreen />; break;
      case 'spiel': screen = <GameScreen id={path[1]} />; break;
      case 'stunde': screen = <LessonScreen id={path[1]} />; break;
      case 'theorie': screen = <TheoryScreen topic={path[1]} />; break;
      case 'lieder': screen = path[1] ? <SongPlayer id={path[1]} /> : <SongsScreen />; break;
      case 'studio': screen = <StudioScreen projectId={path[1]} />; break;
      case 'orchester': screen = <OrchestraScreen />; break;
      case 'duett': screen = <DuetScreen />; break;
      case 'geschichten': screen = <StoriesScreen id={path[1]} />; break;
      case 'pass': screen = <PassScreen />; break;
      case 'eltern': screen = <ParentsScreen />; break;
      default: screen = <MapScreen />;
    }
  return (
    <div className="app">
      <ArtDefs />
      {profile && top !== 'profil' && !immersive && <Hud />}
      <Suspense fallback={<div className="loader">Einen Moment …</div>}>{screen}</Suspense>
      {profile && top !== 'profil' && !immersive && !(top === 'studio' && path[1]) && <Dock path={path} />}
      <Caption text={caption} />
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      {update && (
        <div className="toast" role="alert">
          Neue Version bereit. <button className="chip sm primary" onClick={() => applyUpdate(update)}>Jetzt aktualisieren</button>
        </div>
      )}
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <Routes />
    </AppProvider>
  );
}
