import * as fs from "node:fs";
import * as path from "node:path";
import {
  parseIvk,
  serializeIvk,
  EnvManager,
  RequestRunner,
  FetchTransport,
  type IvkRequest,
  type InvokerSettings,
  type RunResult,
  DEFAULT_SETTINGS,
} from "ivkjs";

export class InvokerService {
  private settings: InvokerSettings;
  private envManager: EnvManager;
  private runner: RequestRunner;

  constructor() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.envManager = new EnvManager(() => this.settings);
    this.runner = new RequestRunner(this.envManager, new FetchTransport());
  }

  // ── Collection ──

  scanCollection(folderPath: string): { ivkFiles: string[]; mdFiles: string[] } {
    const absPath = path.resolve(folderPath);
    if (!fs.existsSync(absPath)) throw new Error(`Folder not found: ${absPath}`);

    const ivkFiles: string[] = [];
    const mdFiles: string[] = [];

    const scan = (dir: string, rel: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        const full = path.join(dir, entry.name);
        const relPath = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) scan(full, relPath);
        else if (entry.name.endsWith(".ivk")) ivkFiles.push(relPath);
        else if (entry.name.endsWith(".md")) mdFiles.push(relPath);
      }
    };

    scan(absPath, "");
    return { ivkFiles: ivkFiles.sort(), mdFiles: mdFiles.sort() };
  }

  // ── Request ──

  readRequest(filePath: string): IvkRequest {
    const content = fs.readFileSync(path.resolve(filePath), "utf-8");
    return parseIvk(content);
  }

  createRequest(
    filePath: string,
    params: {
      name?: string;
      method: string;
      url: string;
      headers?: Record<string, string>;
      body?: string;
      auth?: string;
      description?: string;
      preScript?: string;
      postScript?: string;
      testScript?: string;
    },
  ): string {
    const absPath = path.resolve(filePath);
    const dir = path.dirname(absPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const request: IvkRequest = {
      directives: {},
      method: params.method.toUpperCase() as IvkRequest["method"],
      url: params.url,
      headers: params.headers ?? {},
      body: params.body ?? "",
      scripts: {
        pre: params.preScript ?? "",
        post: params.postScript ?? "",
        test: params.testScript ?? "",
      },
    };

    if (params.name) request.directives.name = params.name;
    if (params.auth) request.directives.auth = params.auth;
    if (params.description) request.directives.description = params.description;

    const content = serializeIvk(request);
    fs.writeFileSync(absPath, content);
    return content;
  }

  async sendRequest(request: IvkRequest): Promise<RunResult> {
    return this.runner.run(request);
  }

  async sendRequestByPath(filePath: string): Promise<RunResult> {
    const request = this.readRequest(filePath);
    return this.runner.run(request);
  }

  // ── Environment ──

  getSettings(): InvokerSettings {
    return this.settings;
  }

  listEnvironments(): Array<{ name: string; variables: Record<string, string>; active: boolean }> {
    return this.settings.environments.map((env, i) => ({
      name: env.name,
      variables: env.variables,
      active: i === this.settings.activeEnvironmentIndex,
    }));
  }

  setVariable(name: string, value: string): void {
    this.envManager.set(name, value);
  }

  switchEnvironment(nameOrIndex: string | number): void {
    if (typeof nameOrIndex === "number") {
      if (nameOrIndex < 0 || nameOrIndex >= this.settings.environments.length) {
        throw new Error(`Invalid env index: ${nameOrIndex}`);
      }
      this.settings.activeEnvironmentIndex = nameOrIndex;
    } else {
      const idx = this.settings.environments.findIndex((e) => e.name === nameOrIndex);
      if (idx === -1) throw new Error(`Environment not found: ${nameOrIndex}`);
      this.settings.activeEnvironmentIndex = idx;
    }
  }

  addEnvironment(name: string, variables?: Record<string, string>): void {
    this.settings.environments.push({ name, variables: variables ?? {} });
  }

  getVariable(name: string): string | undefined {
    return this.envManager.get(name);
  }

  resolveVariables(text: string): string {
    return this.envManager.resolveVariables(text);
  }
}
