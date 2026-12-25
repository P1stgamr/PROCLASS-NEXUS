export const store: any = {};
const parts = (p: string) => p.split("/").filter(Boolean);
const get = (p: string) => parts(p).reduce((n: any, k) => n?.[k], store) ?? null;
const set = (p: string, value: unknown) => {
  const keys = parts(p);
  const last = keys.pop()!;
  let node = store;
  for (const key of keys) node = node[key] ??= {};
  if (value === null) delete node[last];
  else node[last] = structuredClone(value);
};
let nextKey = 0;

export const adminDb: any = {
  ref: (p = "") => {
    let queryField: string | null = null;
    let queryValue: unknown;
    const reference: any = {
      get: async () => {
        let value = structuredClone(get(p));
        if (queryField && value && typeof value === "object") {
          value = Object.fromEntries(
            Object.entries(value).filter(([, item]: [string, any]) =>
              item?.[queryField!] === queryValue,
            ),
          );
        }
        return { val: () => value, exists: () => value !== null && Object.keys(value || {}).length > 0 };
      },
      set: async (value: unknown) => set(p, value),
      remove: async () => set(p, null),
      push: () => {
        const key = `key${++nextKey}`;
        return { ...adminDb.ref(`${p}/${key}`), key };
      },
      update: async (changes: Record<string, unknown>) =>
        Object.entries(changes).forEach(([key, value]) => set(`${p}/${key}`, value)),
      transaction: async (update: (value: any) => unknown) => {
        const next = update(get(p));
        if (next !== undefined) set(p, next);
        return { committed: next !== undefined, snapshot: { val: () => get(p) } };
      },
      orderByChild: (field: string) => {
        queryField = field;
        return reference;
      },
      equalTo: (value: unknown) => {
        queryValue = value;
        return reference;
      },
    };
    return reference;
  },
};

export const deletedUids: string[] = [];
export const adminAuth: any = {
  getUserByEmail: async (email: string) => {
    if (email === "creator@example.com") return { uid: "creator" };
    throw { code: "auth/user-not-found" };
  },
  deleteUser: async (uid: string) => {
    deletedUids.push(uid);
  },
};
export const storageFiles: string[] = [];
export const adminStorage: any = {
  getFiles: async ({ prefix }: { prefix: string }) => [
    storageFiles
      .filter((name) => name.startsWith(prefix))
      .map((name) => ({
        delete: async () => {
          const index = storageFiles.indexOf(name);
          if (index >= 0) storageFiles.splice(index, 1);
        },
      })),
  ],
};
