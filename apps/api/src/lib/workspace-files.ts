import { DockerWorkspace } from "@kairo/sandbox";
import { AppError } from "../middleware/error-handler.js";

// Run the same policy for listing and direct reads inside the user's Linux
// container. Keep each parent open while resolving the next component to
// prevent a concurrent symlink swap. No shell, Git hooks or project imports.
export const reader = String.raw`
import os, stat, sys, json, re
blocked = {'.git','.kairo','.ssh','.aws','.gnupg','.config','.docker','.npmrc',
           '.netrc','.pypirc','.git-credentials','.gitconfig','node_modules',
           '.next','.turbo','.cache','id_rsa','id_ed25519','id_ecdsa','id_dsa',
           'credentials','credentials.json','secrets.json','auth.json'}
def allowed(name):
    n = name.casefold()
    return (n not in blocked and n not in ('', '.', '..') and
            not n.startswith(('.env', '.kairo-')) and not n.endswith('.bundle') and
            not n.endswith(('.key','.pem','.pfx','.p12','.jks','.env','.keystore')) and
            not re.search(r'[\\\x00-\x1f\x7f\ud800-\udfff]', name))
flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
def folder(parent, name):
    return os.open(name, flags | os.O_DIRECTORY, dir_fd=parent)
def regular(s):
    return stat.S_ISREG(s.st_mode) and s.st_nlink == 1
def preview(root, path):
    parts = path.split('/')
    if len(parts)>32 or not all(map(allowed, parts)): raise ValueError()
    for part in parts[:-1]:
        root = folder(root, part)
    fd = os.open(parts[-1], flags, dir_fd=root)
    s = os.fstat(fd)
    if not regular(s): raise ValueError()
    if s.st_size > 131072: return {'error':'Preview limited to 128 KiB.'}
    data = os.read(fd, 131073)
    if len(data)>131072 or b'\0' in data: return {'error':'Cannot preview this file.'}
    text = data.decode('utf8')
    if any(os.environ.get(k) and os.environ[k] in text for k in ('KAIRO_LLM_TOKEN','OPENCODE_SERVER_PASSWORD')):
        return {'error':'Preview hidden because this file may contain credentials.'}
    if re.search(r'gh[pousr]_[a-zA-Z0-9_]{20,}|github_pat_|-----BEGIN [^\n]*PRIVATE KEY-----|eC1hY2Nlc3MtdG9rZW46', text):
        return {'error':'Preview hidden because this file may contain credentials.'}
    return {'content':text}
def listing(root):
    files = []
    budget = 400000
    count = 0
    def visit(fd, prefix, depth):
        nonlocal budget, count
        if depth>32: raise OverflowError()
        with os.scandir(fd) as entries:
            for e in entries:
                count += 1
                if count>15000: raise OverflowError()
                if not allowed(e.name): continue
                path = prefix + e.name
                try:
                    info = e.stat(follow_symlinks=False)
                    if stat.S_ISDIR(info.st_mode):
                        child = folder(fd, e.name)
                        try: visit(child, path+'/', depth+1)
                        finally: os.close(child)
                    elif regular(info) and len(path.encode())<=2048:
                        budget -= len(json.dumps(path))+2
                        if budget<0 or len(files)>=6000: raise OverflowError()
                        files.append(path)
                except OSError: continue
    try: visit(root, '', 1)
    except OverflowError: return {'files':files,'limited':True}
    return {'files':files,'limited':False}
try:
    root = folder(None, '/workspace')
    print(json.dumps(preview(root, sys.argv[1]) if len(sys.argv)>1 else listing(root)))
except UnicodeDecodeError: print(json.dumps({'error':'Only UTF-8 text can be previewed.'}))
except (ValueError, OSError): print('{}')
`;

export async function workspaceFiles(userId: string, path: unknown) {
  if (
    path !== undefined &&
    (typeof path !== "string" ||
      !path ||
      Buffer.byteLength(path) > 2048 ||
      path.includes("\0"))
  ) {
    throw new AppError(400, "Invalid workspace path");
  }
  const ws = new DockerWorkspace(userId, { maxOutputBytes: 900_000 });
  if (!(await ws.status()).running) {
    throw new AppError(409, "Start a task to open your workspace.");
  }
  const args = ["/usr/bin/python3", "-I", "-S", "-c", reader];
  if (typeof path === "string") args.push(path);
  const result = await ws.exec(args, { timeoutMs: 5000 });
  if (result.exitCode !== 0 || result.truncated || result.timedOut) {
    throw new AppError(503, "Workspace unavailable. Try refreshing.");
  }
  const data = JSON.parse(result.stdout);
  if (data.error) throw new AppError(422, data.error);
  if (!Object.keys(data).length) throw new AppError(404, "File unavailable.");
  return data;
}
