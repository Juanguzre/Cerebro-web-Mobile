import { RequestOptions } from "../apiServices";

// services/http/request.ts
export type RequestFn = <T = unknown>(
  path: string,
  options?: RequestOptions,
) => Promise<T>;
