export interface TestInfo { file: string; title: string; ids: string[] }
export interface Requirement { id: string; withdrawn: boolean }
export function testsIn(file: string, src: string): TestInfo[];
export function requirementsIn(spec: string): Requirement[];
export function gapsIn(testsMd: string): Set<string>;
export function areaTable(area: string, reqs: Requirement[], tests: TestInfo[], gaps: Set<string>): { lines: string[]; problems: string[] };
export function badIds(reqs: Requirement[], tests: TestInfo[]): string[];
export function docProblems(docs: { path: string; text: string }[], ids: Set<string>, read: (path: string) => string | null): string[];
export function unlisted(testing: string, files: string[]): string[];
