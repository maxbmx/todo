declare namespace Cloudflare {
  interface Env {
    ACCOUNT: DurableObjectNamespace<import("./account").AccountBase>;
  }
}
type Env = Cloudflare.Env;
