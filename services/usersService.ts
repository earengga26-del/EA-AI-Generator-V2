// A unified users service that supports either Google Apps Script (GAS) Web App endpoint
// via GAS_USERS_API_URL, or falls back to localStorage when the env variable is not set.

export interface RemoteUser {
  id: string;
  email: string;
  password: string;
  role: 'user' | 'superadmin';
  status: 'active' | 'pending' | 'blocked';
  createdAt: string;
}

const USERS_STORAGE_KEY = 'ea_studio_users';

const GAS_URL = (typeof process !== 'undefined' && (process as any).env && (process as any).env.GAS_USERS_API_URL)
  ? String((process as any).env.GAS_USERS_API_URL)
  : '';

const isRemoteEnabled = !!GAS_URL;

// -------------- Local (fallback) adapter using localStorage --------------
const localGetUsers = (): RemoteUser[] => {
  const usersJson = localStorage.getItem(USERS_STORAGE_KEY);
  return usersJson ? JSON.parse(usersJson) : [];
};

const localSaveUsers = (users: RemoteUser[]) => {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
};

const localListUsers = async (): Promise<RemoteUser[]> => localGetUsers();

const localCreateUser = async (payload: Omit<RemoteUser, 'id' | 'createdAt' | 'status' | 'role'> & { role?: RemoteUser['role']; status?: RemoteUser['status']; }): Promise<RemoteUser> => {
  const users = localGetUsers();
  const newUser: RemoteUser = {
    id: `user_${Date.now()}`,
    email: payload.email.toLowerCase(),
    password: payload.password,
    role: payload.role ?? 'user',
    status: payload.status ?? 'pending',
    createdAt: new Date().toISOString(),
  };
  localSaveUsers([newUser, ...users]);
  return newUser;
};

const localUpdateStatus = async (id: string, status: RemoteUser['status']): Promise<void> => {
  const users = localGetUsers().map(u => u.id === id ? { ...u, status } : u);
  localSaveUsers(users);
};

const localDeleteUser = async (id: string): Promise<void> => {
  const users = localGetUsers().filter(u => u.id !== id);
  localSaveUsers(users);
};

const localFindUser = async (identifier: string): Promise<RemoteUser | null> => {
  const input = identifier.trim().toLowerCase();
  const users = localGetUsers();
  const found = users.find(u => {
    const email = u.email.trim().toLowerCase();
    if (email === input) return true;
    const localPart = email.split('@')[0] || '';
    return localPart === input;
  });
  return found ?? null;
};

const localEnsureSuperadmin = async (email: string, password: string): Promise<void> => {
  const users = localGetUsers();
  const exists = users.some(u => u.role === 'superadmin');
  if (!exists) {
    const superAdmin: RemoteUser = {
      id: 'superadmin_01',
      email: email.toLowerCase(),
      password,
      role: 'superadmin',
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    localSaveUsers([superAdmin, ...users]);
  }
};

// -------------- Remote (GAS) adapter --------------

const remoteRequest = async <T>(method: 'GET'|'POST', body?: any, query?: Record<string,string>): Promise<T> => {
  const url = new URL(GAS_URL);
  if (query) {
    Object.entries(query).forEach(([k,v]) => url.searchParams.set(k, v));
  }
  const resp = await fetch(url.toString(), {
    method,
    // Use text/plain to avoid CORS preflight on Apps Script web apps
    headers: method === 'GET' ? undefined as any : { 'Content-Type': 'text/plain' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const text = await resp.text();
  if (!resp.ok) {
    throw new Error(`GAS request failed: ${resp.status} ${text}`);
  }
  let data: any = null;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (data && typeof data === 'object' && 'ok' in data && data.ok === false) {
    throw new Error(String(data.error || 'GAS returned ok=false'));
  }
  return (data as T);
};

const normalizeUser = (u: any): RemoteUser => {
  const roleRaw = String(u.role ?? 'user').toLowerCase();
  const statusRaw = String(u.status ?? 'pending').toLowerCase();
  const role: RemoteUser['role'] = roleRaw === 'superadmin' ? 'superadmin' : 'user';
  let status: RemoteUser['status'] = 'pending';
  if (statusRaw === 'active') status = 'active';
  else if (statusRaw === 'blocked') status = 'blocked';
  return {
    id: String(u.id),
    email: String(u.email || '').toLowerCase(),
    password: String(u.password ?? ''),
    role,
    status,
    createdAt: String(u.createdAt || new Date().toISOString()),
  };
};

const remoteListUsers = async (): Promise<RemoteUser[]> => {
  // Expected GAS behavior: return { users: RemoteUser[] }
  const data = await remoteRequest<{ users: any[] }>('GET', undefined, { action: 'list' });
  const raw = data.users ?? [];
  return raw.map(normalizeUser);
};

const remoteCreateUser = async (payload: { email: string; password: string; role?: RemoteUser['role']; status?: RemoteUser['status'] }): Promise<RemoteUser> => {
  const data = await remoteRequest<{ user: any }>('POST', { action: 'create', ...payload });
  return normalizeUser(data.user);
};

const remoteUpdateStatus = async (id: string, status: RemoteUser['status']): Promise<void> => {
  try {
    await remoteRequest('POST', { action: 'updateStatus', id, status });
  } catch {
    // Fallback to GET-based update for GAS deployments that only parse query
    await remoteRequest('GET', undefined, { action: 'updateStatus', id, status });
  }
};

const remoteDeleteUser = async (id: string): Promise<void> => {
  try {
    await remoteRequest('POST', { action: 'delete', id });
  } catch {
    await remoteRequest('GET', undefined, { action: 'delete', id });
  }
};

const remoteFindUser = async (identifier: string): Promise<RemoteUser | null> => {
  try {
    const data = await remoteRequest<{ user: any | null }>('GET', undefined, { action: 'find', q: identifier });
    return data.user ? normalizeUser(data.user) : null;
  } catch {
    // Fallback: some GAS deployments might not implement 'find'. Use list + client-side filter.
    const all = await remoteListUsers();
    const input = identifier.trim().toLowerCase();
    const found = all.find(u => {
      const email = (u.email || '').trim().toLowerCase();
      if (email === input) return true;
      const localPart = email.split('@')[0] || '';
      return localPart === input;
    }) || null;
    return found;
  }
};

const remoteEnsureSuperadmin = async (email: string, password: string): Promise<void> => {
  try {
    await remoteRequest('POST', { action: 'ensureSuperadmin', email, password });
  } catch {
    // Fallback path: if ensure endpoint not available, create superadmin when missing.
    const all = await remoteListUsers();
    const hasSuper = all.some(u => u.role === 'superadmin');
    if (!hasSuper) {
      await remoteCreateUser({ email, password, role: 'superadmin', status: 'active' });
    }
  }
};

// -------------- Public API --------------

export const usersService = {
  isRemoteEnabled,
  async listUsers(): Promise<RemoteUser[]> {
    return isRemoteEnabled ? remoteListUsers() : localListUsers();
  },
  async createUser(email: string, password: string, role: RemoteUser['role'] = 'user', status: RemoteUser['status'] = 'pending'): Promise<RemoteUser> {
    return isRemoteEnabled ? remoteCreateUser({ email, password, role, status }) : localCreateUser({ email, password, role, status });
  },
  async updateStatus(id: string, status: RemoteUser['status']): Promise<void> {
    return isRemoteEnabled ? remoteUpdateStatus(id, status) : localUpdateStatus(id, status);
  },
  async deleteUser(id: string): Promise<void> {
    return isRemoteEnabled ? remoteDeleteUser(id) : localDeleteUser(id);
  },
  async findUser(identifier: string): Promise<RemoteUser | null> {
    return isRemoteEnabled ? remoteFindUser(identifier) : localFindUser(identifier);
  },
  async ensureSuperadmin(email: string, password: string): Promise<void> {
    return isRemoteEnabled ? remoteEnsureSuperadmin(email, password) : localEnsureSuperadmin(email, password);
  },
};
