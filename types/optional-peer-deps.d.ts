declare module 'gel' {
  export interface Executor {
    execute(query: string, args?: unknown): Promise<unknown>;
    query<T = unknown>(query: string, args?: unknown): Promise<T[]>;
    querySingle<T = unknown>(query: string, args?: unknown): Promise<T | null>;
    queryRequiredSingle<T = unknown>(query: string, args?: unknown): Promise<T>;
  }
  export type Client = Executor;
  export class LocalDate {
    readonly year?: number;
  }
  export class LocalTime {
    readonly hour?: number;
  }
  export class LocalDateTime {
    readonly year?: number;
  }
  export class DateDuration {
    readonly years?: number;
  }
  export class Duration {
    readonly seconds?: number;
  }
  export class RelativeDuration {
    readonly days?: number;
  }
}

declare module 'mysql2' {
  export interface ConnectionOptions {
    host?: string | undefined;
    port?: number | undefined;
    user?: string | undefined;
    password?: string | undefined;
    database?: string | undefined;
    uri?: string | undefined;
  }
  export type PoolOptions = ConnectionOptions;
  export interface Connection {
    end?: () => Promise<void>;
  }
  export interface Pool {
    end?: () => Promise<void>;
  }
  export function createConnection(config: ConnectionOptions | string): Connection;
  export function createPool(config: PoolOptions | string): Pool;
}

declare module 'mysql2/promise' {
  export interface FieldPacket {
    name: string;
    orgName?: string | undefined;
    table?: string | undefined;
    orgTable?: string | undefined;
  }
  export type RowDataPacket = Record<string, unknown>;
  export interface ResultSetHeader {
    affectedRows: number;
    insertId: number;
    warningStatus: number;
  }
  export type OkPacket = ResultSetHeader;
  export type QueryResult = ResultSetHeader | RowDataPacket[] | RowDataPacket[][];
  export interface QueryOptions {
    sql: string;
    values?: unknown;
    rowsAsArray?: boolean | undefined;
  }
  export interface Connection {
    execute<T extends QueryResult = QueryResult>(
      sql: string | QueryOptions,
      values?: unknown,
    ): Promise<[T, FieldPacket[]]>;
    query<T extends QueryResult = QueryResult>(
      sql: string | QueryOptions,
      values?: unknown,
    ): Promise<[T, FieldPacket[]]>;
    end(): Promise<void>;
  }
  export interface Pool extends Connection {
    getConnection(): Promise<PoolConnection>;
  }
  export interface PoolConnection extends Connection {
    release(): void;
  }
  export function createPool(config: Record<string, unknown> | string): Pool;
}

declare module 'ovh' {
  export interface OvhClientConfig {
    endpoint?: string | undefined;
    appKey?: string | undefined;
    appSecret?: string | undefined;
    consumerKey?: string | undefined;
    timeout?: number | undefined;
  }
  export interface OvhClient {
    request<T = unknown>(
      method: string,
      path: string,
      params?: Record<string, unknown>,
      callback?: (err: Error | null, result?: T) => void,
    ): Promise<T>;
    requestPromised<T = unknown>(method: string, path: string, params?: Record<string, unknown>): Promise<T>;
  }
  export default function ovh(config: OvhClientConfig): OvhClient;
}

declare module 'postgres' {
  export type Row = Record<string, unknown>;
  export type RowList<T extends readonly unknown[] = readonly Row[]> = T & {
    count: number;
    statement: { name: string; columns: readonly { name: string }[] };
  };
  export interface PostgresType {
    to: number;
    from: number[];
    serialize: (x: unknown) => unknown;
    parse: (x: string) => unknown;
  }
  export interface Options<T extends Record<string, PostgresType> = Record<string, PostgresType>> {
    host?: string | undefined;
    port?: number | undefined;
    database?: string | undefined;
    user?: string | undefined;
    password?: string | undefined;
    max?: number | undefined;
    types?: T | undefined;
  }
  export interface Sql {
    <T extends readonly unknown[] = readonly Row[]>(
      template: TemplateStringsArray,
      ...parameters: readonly unknown[]
    ): Promise<RowList<T>>;
    begin<T>(cb: (sql: TransactionSql) => Promise<T>): Promise<T>;
    end(options?: { timeout?: number }): Promise<void>;
  }
  export type TransactionSql = Sql;
  export default function postgres(url?: string, options?: Options): Sql;
}

declare module 'graphology-types' {
  export type Attributes = Record<string, unknown>;
  export type SerializedNode<A = Attributes> = { key: string; attributes?: A };
  export type SerializedEdge<A = Attributes> = {
    key?: string;
    source: string;
    target: string;
    attributes?: A;
    undirected?: boolean;
  };
  export interface SerializedGraph<N = Attributes, E = Attributes> {
    nodes: SerializedNode<N>[];
    edges: SerializedEdge<E>[];
    attributes?: Attributes;
  }
  export type GraphType = 'directed' | 'undirected' | 'mixed';
  export interface GraphOptions {
    type?: GraphType;
    multi?: boolean;
    allowSelfLoops?: boolean;
  }
  export class AbstractGraph<N = Attributes, E = Attributes, G = Attributes> {
    nodes(): string[];
    edges(): string[];
    getNodeAttributes(node: string): N;
    setNodeAttributes(node: string, attrs: N): this;
    getEdgeAttributes(edge: string): E;
    setEdgeAttributes(edge: string, attrs: E): this;
    getAttributes(): G;
    setAttributes(attrs: G): this;
  }
  export default class Graph<N = Attributes, E = Attributes, G = Attributes> extends AbstractGraph<N, E, G> {
    constructor(options?: GraphOptions);
  }
}
