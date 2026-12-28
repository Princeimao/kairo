// Defense in depth for historical tool output and echoed credentials.
// Cover GitHub tokens and the Basic credential used for Git transfers.
export function redactText(value: string): string {
  return value.replace(
    /(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{16,}|eC1hY2Nlc3MtdG9rZW46[A-Za-z0-9+/=]+/g,
    "[credential hidden]",
  );
}

export function redactCredentials(_key: string, value: unknown): unknown {
  return typeof value === "string" ? redactText(value) : value;
}
