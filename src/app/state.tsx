import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DEFAULT_AIDS, DEFAULT_APP, listProfiles, loadAppSettings, saveAppSettings, saveProfile,
  type AppSettings, type Level, type Profile,
} from '../data/profiles';
import { audio } from '../audio/engine';
import { requestPersistence } from '../data/db';

interface AppCtx {
  ready: boolean;
  profiles: Profile[];
  profile: Profile | null;
  app: AppSettings;
  mode: 'day' | 'night';
  selectProfile(id: string | null): void;
  /** Profil ändern (wird automatisch gespeichert) */
  update(fn: (p: Profile) => Profile): void;
  setApp(patch: Partial<AppSettings>): void;
  reloadProfiles(): Promise<void>;
  setLevel(l: Level): void;
  toast(msg: string): void;
  toastMsg: string | null;
}

const Ctx = createContext<AppCtx | null>(null);

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error('AppProvider fehlt');
  return c;
}

/** Bequemer Zugriff auf das aktive Profil (in Bereichen, die eines voraussetzen). */
export function useProfile(): Profile {
  const { profile } = useApp();
  if (!profile) throw new Error('Kein Profil');
  return profile;
}

function systemNight() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [app, setAppState] = useState<AppSettings>(DEFAULT_APP);
  const [sysNight, setSysNight] = useState(systemNight());
  const [toastMsg, setToast] = useState<string | null>(null);
  const saveTimers = useRef(new Map<string, number>());

  const reloadProfiles = useCallback(async () => {
    setProfiles(await listProfiles());
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [ps, a] = await Promise.all([listProfiles(), loadAppSettings()]);
        setProfiles(ps);
        setAppState(a);
        audio.setVolume(a.volume);
        if (a.lastProfile && ps.some((p) => p.id === a.lastProfile)) setCurrentId(a.lastProfile);
        void requestPersistence();
      } catch (e) {
        console.error('Speicher nicht verfügbar', e);
      }
      setReady(true);
    })();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const h = () => setSysNight(systemNight());
    mq?.addEventListener?.('change', h);
    return () => mq?.removeEventListener?.('change', h);
  }, []);

  const profile = profiles.find((p) => p.id === currentId) ?? null;
  const mode: 'day' | 'night' = app.theme === 'system' ? (sysNight ? 'night' : 'day') : app.theme;

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    const meta = document.querySelector('meta[name=theme-color]');
    meta?.setAttribute('content', mode === 'night' ? '#10324a' : '#5bbac0');
  }, [mode]);
  useEffect(() => {
    document.documentElement.dataset.level = profile?.level ?? 'entdecker';
  }, [profile?.level]);

  const setApp = useCallback((patch: Partial<AppSettings>) => {
    setAppState((a) => {
      const n = { ...a, ...patch };
      void saveAppSettings(n);
      if (patch.volume !== undefined) audio.setVolume(patch.volume);
      return n;
    });
  }, []);

  const selectProfile = useCallback((id: string | null) => {
    setCurrentId(id);
    setApp({ lastProfile: id ?? undefined });
  }, [setApp]);

  const update = useCallback((fn: (p: Profile) => Profile) => {
    setProfiles((ps) =>
      ps.map((p) => {
        if (p.id !== currentId) return p;
        const n = fn(p);
        // Autospeichern, leicht entprellt
        const t = saveTimers.current.get(n.id);
        if (t) clearTimeout(t);
        saveTimers.current.set(n.id, window.setTimeout(() => void saveProfile(n), 300));
        return n;
      }),
    );
  }, [currentId]);

  const setLevel = useCallback((l: Level) => {
    update((p) => ({ ...p, level: l, settings: { ...p.settings, aids: { ...DEFAULT_AIDS[l] } } }));
  }, [update]);

  const toast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((m) => (m === msg ? null : m)), 2600);
  }, []);

  const value = useMemo<AppCtx>(() => ({
    ready, profiles, profile, app, mode, selectProfile, update, setApp, reloadProfiles, setLevel, toast, toastMsg,
  }), [ready, profiles, profile, app, mode, selectProfile, update, setApp, reloadProfiles, setLevel, toast, toastMsg]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ---------- kleine Helfer für Fortschritt & Belohnungen ---------- */

export const BADGES: Record<string, { name: string; desc: string }> = {
  'erster-ton': { name: 'Erster Ton', desc: 'Dein allererster Ton in Klangwerk' },
  'weltreise': { name: 'Weltreisende', desc: 'Alle vier Instrumenten-Inseln besucht' },
  'pass-voll': { name: 'Voller Pass', desc: 'Alle 12 Instrumente gespielt' },
  'lied-1': { name: 'Erstes Lied', desc: 'Ein Lied ganz durchgespielt' },
  'lieder-5': { name: 'Liedersammlerin', desc: 'Fünf verschiedene Lieder gespielt' },
  'ohr': { name: 'Gutes Ohr', desc: 'Drei Hörspiele geschafft' },
  'rhythmus': { name: 'Taktgefühl', desc: 'Ein Rhythmus-Spiel mit drei Sternen' },
  'komponist': { name: 'Komponistin', desc: 'Das erste eigene Stück gespeichert' },
  'dirigent': { name: 'Dirigentin', desc: 'Das Orchester dirigiert' },
  'erzaehler': { name: 'Geschichtenerzählerin', desc: 'Eine Klanggeschichte vertont' },
  'lektion-1': { name: 'Erste Stunde', desc: 'Eine geführte Stunde abgeschlossen' },
  'lektionen-alle': { name: 'Musikschule geschafft', desc: 'Alle zehn Stunden abgeschlossen' },
  'duett': { name: 'Zu zweit', desc: 'Im Duett gespielt' },
  'forscher': { name: 'Forscherin', desc: 'Fünf Instrumente im Logbuch erkundet' },
};

export function withBadge(p: Profile, id: string): Profile {
  return p.badges.includes(id) ? p : { ...p, badges: [...p.badges, id] };
}

export function useAward() {
  const { update, toast, profile } = useApp();
  return useCallback((id: string) => {
    if (!profile || profile.badges.includes(id)) return;
    update((p) => withBadge(p, id));
    const b = BADGES[id];
    if (b) toast(`Neues Abzeichen: ${b.name}`);
  }, [update, toast, profile]);
}
