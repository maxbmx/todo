import type { Page, Route } from "@playwright/test";

/** Udawany GitHub Contents API: pliki w pamięci, sha zmienia się przy każdym zapisie. */
export class FakeGitHub {
  files = new Map<string, { content: string; sha: string }>();
  puts = 0;
  private n = 0;
  failAll = false;
  status401 = false;

  constructor(public owner = "jan", public repo = "notatki") {}

  write(path: string, content: string) {
    this.files.set(path, { content, sha: `sha${++this.n}` });
  }

  async attach(page: Page) {
    await page.route("https://api.github.com/**", (route) => this.handle(route));
  }

  private async handle(route: Route) {
    if (this.failAll) return route.abort("internetdisconnected");
    const req = route.request();
    const url = new URL(req.url());
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,PUT,OPTIONS" };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (this.status401) return route.fulfill({ status: 401, headers: cors, json: { message: "Bad credentials" } });
    if (url.pathname === "/user/installations") return route.fulfill({ status: 404, headers: cors, json: { message: "Not Found" } });
    if (url.pathname === "/user/repos") {
      return route.fulfill({ status: 200, headers: cors, json: [
        { name: "inne-repo", owner: { login: this.owner }, default_branch: "main", private: false },
        { name: this.repo, owner: { login: this.owner }, default_branch: "main", private: true },
      ] });
    }
    const repoPrefix = `/repos/${this.owner}/${this.repo}`;
    if (!url.pathname.startsWith(repoPrefix)) return route.fulfill({ status: 404, headers: cors, json: { message: "Not Found" } });
    if (url.pathname === repoPrefix) return route.fulfill({ status: 200, headers: cors, json: { full_name: `${this.owner}/${this.repo}` } });
    if (url.pathname === `${repoPrefix}/contents` || url.pathname === `${repoPrefix}/contents/`) {
      const dirs = [...new Set([...this.files.keys()].filter((p) => p.includes("/")).map((p) => p.split("/")[0]))];
      return route.fulfill({ status: 200, headers: cors, json: [...dirs.map((d) => ({ type: "dir", name: d, path: d, sha: "d" })), { type: "file", name: "README.md", path: "README.md", sha: "r" }] });
    }
    if (url.pathname.startsWith(`${repoPrefix}/branches/`)) return route.fulfill({ status: 200, headers: cors, json: { name: "main" } });
    const path = decodeURIComponent(url.pathname.slice(`${repoPrefix}/contents/`.length));

    if (req.method() === "PUT") {
      const body = req.postDataJSON() as { content: string; sha?: string };
      const current = this.files.get(path);
      if ((current && current.sha !== body.sha) || (!current && body.sha)) return route.fulfill({ status: 409, headers: cors, json: { message: "conflict" } });
      const text = Buffer.from(body.content, "base64").toString("utf8");
      this.write(path, text);
      this.puts++;
      return route.fulfill({ status: 200, headers: cors, json: { content: { sha: this.files.get(path)!.sha } } });
    }
    const file = this.files.get(path);
    if (file) return route.fulfill({ status: 200, headers: { ...cors, "Content-Type": "text/plain" }, body: file.content });
    const children = [...this.files].filter(([p]) => p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes("/"));
    if (!children.length) return route.fulfill({ status: 404, headers: cors, json: { message: "Not Found" } });
    return route.fulfill({
      status: 200,
      headers: cors,
      json: children.map(([p, f]) => ({ type: "file", name: p.split("/").pop(), path: p, sha: f.sha })),
    });
  }
}
