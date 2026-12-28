// The only shared state is the user volume. Never load its Git configuration,
// hooks or remote URLs while authenticated. Copy the bundle to private disk
// before parsing it and only authenticate the final network operation.
export const transferScript = String.raw`
set -eu
cd /tmp
export GIT_TERMINAL_PROMPT=0
export GIT_CONFIG_NOSYSTEM=1
export GIT_CONFIG_GLOBAL=/dev/null
export GIT_ALLOW_PROTOCOL=https:file
remote="https://github.com/$2.git"
network_git() {
  git -c core.hooksPath=/dev/null -c http.followRedirects=false \
      -c "http.https://github.com/.extraHeader=Authorization: Basic $GITHUB_BASIC" "$@"
}
if [ "$1" = clone ]; then
  network_git clone -- "$remote" checkout
  unset GITHUB_BASIC
  # Do not replace an existing directory if the workspace changed during clone.
  test ! -e /workspace/repo
  test ! -L /workspace/repo
  mv -T checkout /workspace/repo
else
  git check-ref-format "refs/heads/$3"
  cp -- "/workspace/$4" /tmp/source.bundle
  git init --bare clean.git
  cd clean.git
  git -c fetch.fsckObjects=true fetch /tmp/source.bundle HEAD
  network_git push -- "$remote" "FETCH_HEAD:refs/heads/$3"
fi
`;

export function githubArgs(repo: string, branch?: string, bundle?: string) {
  if (
    !/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/.test(repo) ||
    /\/\.{1,2}$/.test(repo)
  ) {
    throw new Error("Invalid GitHub repository");
  }
  return [
    "sh",
    "-ec",
    transferScript,
    "transfer",
    branch === undefined ? "clone" : "push",
    repo,
    branch ?? "",
    bundle ?? "",
  ];
}
