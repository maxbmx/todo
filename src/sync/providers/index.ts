import { normalizeServer, type Remote, type RemoteConfig } from "../remote";
import { BitbucketRemote } from "./bitbucket";
import { GiteaRemote } from "./gitea";
import { GitHubRemote } from "./github";
import { GitLabRemote } from "./gitlab";
import { LocalFolderRemote } from "./local";

/** Zwraca źródło albo null, gdy konfiguracja jest niekompletna. */
export function createRemote(cfg: RemoteConfig): Remote | null {
  if (cfg.provider === "local") return cfg.localPath ? new LocalFolderRemote(cfg) : null;
  if (!cfg.owner || !cfg.repo || !cfg.token || !cfg.branch) return null;
  switch (cfg.provider) {
    case "github":
      return new GitHubRemote(cfg);
    case "gitlab":
      return new GitLabRemote({ ...cfg, server: normalizeServer(cfg.server || "https://gitlab.com") });
    case "gitea":
      return new GiteaRemote({ ...cfg, server: normalizeServer(cfg.server || "https://codeberg.org") });
    case "bitbucket":
      return new BitbucketRemote(cfg);
  }
}
