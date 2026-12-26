import { homedir } from 'node:os';

export const HOST = '127.0.0.1';
export const PORT = Number(process.env.PIXEL_OFFICE_PORT) || 4777;
export const WORKSPACE = `${homedir()}/workspace`;

// One character per workspace group. Keys are <space>/<group>, or "hub" for all three hubs.
export const CAST = {
  hub: { role: 'Office Manager', job: 'Takes requests and sends them to the right desk', color: '#e8c468' },
  'work/flexypack': { role: 'Packaging Web Lead', job: 'Runs the FlexyPack brands and country sites', color: '#4aa3ff' },
  'work/breef-studio': { role: 'Agency Developer', job: 'Builds sites and apps for agency clients', color: '#43c6c0' },
  'work/ops': { role: 'Server Engineer', job: 'Looks after the WordPress servers', color: '#8a8cff' },
  'personal/sultan-kautsar': { role: 'Site Builder', job: 'Builds everything on sultankautsar.com', color: '#ff8a5c' },
  'personal/freelance': { role: 'Client Developer', job: 'Builds sites for freelance clients', color: '#ff6f91' },
  'personal/apps': { role: 'App Developer', job: 'Builds our own apps', color: '#ffb347' },
  'personal/tools': { role: 'Toolsmith', job: 'Makes tools for daily use', color: '#c9d15b' },
  'personal/system': { role: 'SysAdmin', job: 'Keeps this machine and its devices healthy', color: '#7fce7a' },
  'personal/creative': { role: 'Designer', job: 'Makes designs and videos', color: '#e07be0' },
  'personal/career': { role: 'Career Coach', job: 'Handles resumes and applications', color: '#d9a27a' },
  'personal/memory': { role: 'Librarian', job: 'Keeps the shared memory in order', color: '#b99bff' },
};

export const STATES = ['idle', 'thinking', 'reading', 'editing', 'running', 'browsing', 'delegating', 'connecting', 'waiting', 'error'];
