import { ensureOk, httpFetch } from "./http";
import { normalizeServer, type RemoteConfig } from "./remote";

/** Wybór repozytorium i folderu z listy zamiast wpisywania nazw. */
export interface RepoInfo {
  owner: string;
  repo: string;
  branch: string; // domyślna gałąź
  private: boolean;
}

const json = async <T>(url: string, headers: Record<string, string>): Promise<T> => {
  const res = await httpFetch(url, { headers });
  await ensureOk(res);
  return (await res.json()) as T;
};

function server(cfg: RemoteConfig, fallback: string): string {
  return normalizeServer(cfg.server || fallback);
}

function authHeaders(cfg: RemoteConfig): Record<string, string> {
  switch (cfg.provider) {
    case "github":
      return { Authorization: `Bearer ${cfg.token}`, Accept: "application/vnd.github+json" };
    case "gitlab":
      return { Authorization: `Bearer ${cfg.token}` };
    case "gitea":
      return { Authorization: `token ${cfg.token}`, Accept: "application/json" };
    case "bitbucket":
      return {
        Authorization: cfg.username ? `Basic ${btoa(unescape(encodeURIComponent(`${cfg.username}:${cfg.token}`)))}` : `Bearer ${cfg.token}`,
        Accept: "application/json",
      };
    default:
      return {};
  }
}

type GhRepo = { name: string; owner: { login: string }; default_branch: string; private: boolean };

export async function listRepos(cfg: RemoteConfig): Promise<RepoInfo[]> {
  const h = authHeaders(cfg);
  switch (cfg.provider) {
    case "github": {
      // Token aplikacji GitHub App: repozytoria, na których zainstalowano aplikację.
      const installs = await json<{ installations: { id: number }[] }>("https://api.github.com/user/installations", h).catch(() => null);
      let repos: GhRepo[] = [];
      if (installs?.installations.length) {
        for (const i of installs.installations) {
          const r = await json<{ repositories: GhRepo[] }>(`https://api.github.com/user/installations/${i.id}/repositories?per_page=100`, h);
          repos.push(...r.repositories);
        }
      } else {
        repos = await json<GhRepo[]>("https://api.github.com/user/repos?per_page=100&sort=updated", h);
      }
      return repos.map((r) => ({ owner: r.owner.login, repo: r.name, branch: r.default_branch, private: r.private }));
    }
    case "gitlab": {
      const base = server(cfg, "https://gitlab.com");
      const list = await json<{ path_with_namespace: string; default_branch?: string; visibility: string }[]>(
        `${base}/api/v4/projects?membership=true&simple=true&per_page=100&order_by=last_activity_at`, h);
      return list.map((p) => {
        const parts = p.path_with_namespace.split("/");
        const repo = parts.pop() ?? "";
        return { owner: parts.join("/"), repo, branch: p.default_branch ?? "main", private: p.visibility !== "public" };
      });
    }
    case "gitea": {
      const base = server(cfg, "https://codeberg.org");
      const list = await json<GhRepo[]>(`${base}/api/v1/user/repos?limit=50`, h);
      return list.map((r) => ({ owner: r.owner.login, repo: r.name, branch: r.default_branch, private: r.private }));
    }
    case "bitbucket": {
      const list = await json<{ values: { full_name: string; mainbranch?: { name: string }; is_private: boolean }[] }>(
        "https://api.bitbucket.org/2.0/repositories?role=member&pagelen=100&sort=-updated_on", h);
      return list.values.map((r) => {
        const [owner = "", repo = ""] = r.full_name.split("/");
        return { owner, repo, branch: r.mainbranch?.name ?? "main", private: r.is_private };
      });
    }
    default:
      return [];
  }
}

/** Foldery w katalogu głównym repozytorium (do wyboru folderu z zadaniami). */
export async function listRootFolders(cfg: RemoteConfig): Promise<string[]> {
  const h = authHeaders(cfg);
  const o = encodeURIComponent(cfg.owner);
  const r = encodeURIComponent(cfg.repo);
  const ref = encodeURIComponent(cfg.branch);
  try {
    switch (cfg.provider) {
      case "github": {
        const items = await json<{ type: string; name: string }[]>(`https://api.github.com/repos/${o}/${r}/contents?ref=${ref}`, h);
        return items.filter((i) => i.type === "dir").map((i) => i.name);
      }
      case "gitlab": {
        const base = server(cfg, "https://gitlab.com");
        const id = encodeURIComponent(`${cfg.owner}/${cfg.repo}`);
        const items = await json<{ type: string; name: string }[]>(`${base}/api/v4/projects/${id}/repository/tree?ref=${ref}&per_page=100`, h);
        return items.filter((i) => i.type === "tree").map((i) => i.name);
      }
      case "gitea": {
        const base = server(cfg, "https://codeberg.org");
        const items = await json<{ type: string; name: string }[]>(`${base}/api/v1/repos/${o}/${r}/contents?ref=${ref}`, h);
        return items.filter((i) => i.type === "dir").map((i) => i.name);
      }
      case "bitbucket": {
        const items = await json<{ values: { type: string; path: string }[] }>(`https://api.bitbucket.org/2.0/repositories/${o}/${r}/src/${ref}/?pagelen=100`, h);
        return items.values.filter((v) => v.type === "commit_directory").map((v) => v.path);
      }
      default:
        return [];
    }
  } catch {
    return []; // puste repozytorium albo brak uprawnień do listy – wybór ręczny
  }
}

/** Folder, który najpewniej zawiera zadania. */
export function suggestFolder(folders: string[]): string {
  const known = ["todo", "Todo", "TODO", "tasks", "zadania"];
  return known.find((k) => folders.includes(k)) ?? "todo";
}
