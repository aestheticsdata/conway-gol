#!/usr/bin/env bash
set -Eeuo pipefail

######################################
# Configuration
######################################
REMOTE_USER_HOST="${REMOTE_USER_HOST:-debian@ks-b}"
APP_ROOT="${APP_ROOT:-/var/www/1991computer/conway-gol}"
FRONT_DIR="$APP_ROOT/front"
FRONT_BACKUP_DIR="$APP_ROOT/.front.bak"
FRONT_RELEASES_DIR="$APP_ROOT/.front-releases"
FRONT_CURRENT_FILE="$APP_ROOT/.front-current-release"
FRONT_PREVIOUS_FILE="$APP_ROOT/.front-previous-release"
FRONT_HOSTNAME="${FRONT_HOSTNAME:-life.1991computer.com}"
FRONT_PUBLIC_BASE="${FRONT_PUBLIC_BASE:-/}"
KEEP_RELEASES="${KEEP_RELEASES:-2}"

# Local project dir (script location = repo root)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOCAL_FRONT_DIR="$SCRIPT_DIR/front"
LOCAL_DIST_DIR="$LOCAL_FRONT_DIR/dist"

######################################
# Utility functions
######################################

log() {
  echo "[$(date +'%Y-%m-%d %H:%M:%S')] $*"
}

remote_delete_release() {
  local release_dir=$1

  if [ -z "$release_dir" ]; then
    return
  fi

  ssh "$REMOTE_USER_HOST" RELEASE_DIR="$release_dir" 'bash -s' << 'EOF'
set -Eeuo pipefail

rm -rf "$RELEASE_DIR"
EOF
}

remote_restore_front_backup() {
  ssh "$REMOTE_USER_HOST" \
    FRONT_DIR="$FRONT_DIR" \
    FRONT_BACKUP_DIR="$FRONT_BACKUP_DIR" \
    FRONT_CURRENT_FILE="$FRONT_CURRENT_FILE" \
    FRONT_PREVIOUS_FILE="$FRONT_PREVIOUS_FILE" \
    'bash -s' << 'EOF'
set -Eeuo pipefail

if [ ! -d "$FRONT_BACKUP_DIR" ]; then
  echo "ERROR: Front backup directory not found" >&2
  exit 1
fi

CURRENT_RELEASE=""
PREVIOUS_RELEASE=""

if [ -f "$FRONT_CURRENT_FILE" ]; then
  CURRENT_RELEASE=$(cat "$FRONT_CURRENT_FILE")
fi

if [ -f "$FRONT_PREVIOUS_FILE" ]; then
  PREVIOUS_RELEASE=$(cat "$FRONT_PREVIOUS_FILE")
fi

rm -rf "$FRONT_DIR"
mv "$FRONT_BACKUP_DIR" "$FRONT_DIR"

if [ -f "$FRONT_DIR/index.html" ] && [ ! -e "$FRONT_DIR/current" ]; then
  ln -s . "$FRONT_DIR/current"
fi

if [ -n "$PREVIOUS_RELEASE" ]; then
  printf '%s\n' "$PREVIOUS_RELEASE" > "$FRONT_CURRENT_FILE"
fi

if [ -n "$CURRENT_RELEASE" ]; then
  printf '%s\n' "$CURRENT_RELEASE" > "$FRONT_PREVIOUS_FILE"
fi
EOF
}

remote_validate_front() {
  ssh "$REMOTE_USER_HOST" \
    FRONT_DIR="$FRONT_DIR" \
    FRONT_HOSTNAME="$FRONT_HOSTNAME" \
    FRONT_PUBLIC_BASE="$FRONT_PUBLIC_BASE" \
    'bash -s' << 'EOF'
set -Eeuo pipefail

if [ ! -f "$FRONT_DIR/index.html" ] && [ ! -f "$FRONT_DIR/current/index.html" ]; then
  echo "ERROR: Front is invalid (missing index.html in front/ or front/current/)" >&2
  exit 1
fi

if command -v curl >/dev/null 2>&1; then
  curl --fail --silent --show-error \
    --resolve "${FRONT_HOSTNAME}:443:127.0.0.1" \
    "https://${FRONT_HOSTNAME}${FRONT_PUBLIC_BASE}" >/dev/null
fi
EOF
}

# The build below runs against local dependencies, which the previous deploy deleted
# (`clean_local_build`). Reinstalled from front/'s lockfile, exactly, and only when missing. A
# failed install falls through to the ERR trap like a failed build: nothing has been uploaded.
ensure_local_deps() {
  if [ ! -d "$LOCAL_FRONT_DIR/node_modules" ]; then
    log "Installing local front dependencies for the build"
    pnpm --dir "$LOCAL_FRONT_DIR" install --frozen-lockfile > /dev/null
  fi
}

# The laptop is short on disk: a deploy leaves no build output behind, whether it succeeds or not.
# The local `pnpm build` stays: front/dist is the release, rsynced as is, and the server never
# builds. Once uploaded it is deleted, along with Playwright's `test-results` and
# `playwright-report` and `node_modules`, which the next deploy reinstalls (`ensure_local_deps`).
# The film's takes in `e2e/demo/out` are recordings, not build output, and stay. A vite running
# from this checkout (dev or preview) loads from `node_modules` and serves `dist`, so both are kept
# while one is; the checkout's path in the pattern keeps another project's vite from counting. The
# size is `|| true`: `du` exits non-zero on a single unreadable file, and errexit would end the
# trap before the `rm`.
clean_local_build() {
  local dev_server="$LOCAL_FRONT_DIR/node_modules/.*vite"
  local freed=() dir
  for dir in test-results playwright-report; do
    if [ -d "$LOCAL_FRONT_DIR/$dir" ]; then
      freed+=("$(du -sh "$LOCAL_FRONT_DIR/$dir" 2>/dev/null | cut -f1 || true) front/$dir")
      rm -rf -- "${LOCAL_FRONT_DIR:?}/$dir"
    fi
  done
  if pgrep -f "$dev_server" > /dev/null 2>&1; then
    log "vite is running from this checkout: local front/dist and front/node_modules kept"
  else
    for dir in dist node_modules; do
      if [ -d "$LOCAL_FRONT_DIR/$dir" ]; then
        freed+=("$(du -sh "$LOCAL_FRONT_DIR/$dir" 2>/dev/null | cut -f1 || true) front/$dir")
        rm -rf -- "${LOCAL_FRONT_DIR:?}/$dir"
      fi
    done
  fi
  [ ${#freed[@]} -gt 0 ] && log "Local build output removed: ${freed[*]}"
  return 0
}

# The only branch a deploy ships. Not overridable: a flag that skips the guard is how a tree nobody
# pushed goes live.
DEPLOY_BRANCH="master"

# Refuses to deploy anything but the tip of origin/$DEPLOY_BRANCH, and says which state it hit
# (ZEU-59). rsync sends the files as they are on disk, so a dirty tree ships code that is in no
# commit, an unpushed HEAD ships commits the next deploy silently removes, and a stale HEAD silently
# reverts what landed meanwhile. Runs before anything is built or reaches the server.
require_clean_tree() {
  cd "$SCRIPT_DIR"

  local dirty
  dirty=$(git status --porcelain)
  if [ -n "$dirty" ]; then
    echo "❌ ERROR: refusing to deploy — dirty: the working tree has uncommitted changes:" >&2
    printf '%s\n' "$dirty" >&2
    echo "   Commit or clean these first." >&2
    exit 1
  fi

  # Without a fetch, origin/$DEPLOY_BRANCH is only what this checkout last heard. A failure is fatal
  # on purpose: a deploy needs the network anyway, so this is never the moment to guess.
  if ! git fetch --quiet origin "$DEPLOY_BRANCH"; then
    echo "❌ ERROR: refusing to deploy — could not fetch origin/$DEPLOY_BRANCH to compare against." >&2
    exit 1
  fi

  local head remote state
  head=$(git rev-parse HEAD)
  remote=$(git rev-parse FETCH_HEAD)
  [ "$head" = "$remote" ] && return 0

  if git merge-base --is-ancestor "$remote" "$head"; then
    state="unpushed: HEAD has commits that are not on origin/$DEPLOY_BRANCH"
  elif git merge-base --is-ancestor "$head" "$remote"; then
    state="stale: HEAD is behind origin/$DEPLOY_BRANCH"
  else
    state="unpushed and stale: HEAD and origin/$DEPLOY_BRANCH have diverged"
  fi
  echo "❌ ERROR: refusing to deploy — $state:" >&2
  echo "   local  $head" >&2
  echo "   remote $remote" >&2
  echo "   Deploy from an up-to-date $DEPLOY_BRANCH." >&2
  exit 1
}

deploy() {
  # Before the EXIT trap too: a refused deploy leaves this checkout exactly as it was.
  require_clean_tree
  trap clean_local_build EXIT
  cd "$SCRIPT_DIR"

  if [ ! -f "$LOCAL_FRONT_DIR/package.json" ]; then
    echo "ERROR: front/package.json not found. Run this script from the repo root." >&2
    exit 1
  fi

  local GIT_HASH
  GIT_HASH=$(git rev-parse --short HEAD 2>/dev/null || echo "no-git")

  local GIT_BRANCH_RAW
  GIT_BRANCH_RAW=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "no-branch")

  local GIT_BRANCH
  GIT_BRANCH=${GIT_BRANCH_RAW//\//-}
  GIT_BRANCH=${GIT_BRANCH// /_}

  local TIMESTAMP
  TIMESTAMP=$(date +'%Y%m%d-%H%M%S')

  local RELEASE_NAME="release-${TIMESTAMP}-${GIT_BRANCH}-${GIT_HASH}"
  local REMOTE_RELEASE_DIR="$FRONT_RELEASES_DIR/$RELEASE_NAME"
  local SWITCH_DONE="false"

  on_error() {
    local lineno=$1
    log "ERROR: Front deployment failed at line $lineno"

    if [[ "$SWITCH_DONE" == "true" ]]; then
      log "Auto rollback: restoring previous front version"
      if remote_restore_front_backup; then
        remote_validate_front || true
        log "Auto rollback succeeded"
      else
        log "Auto rollback failed, manual intervention required"
      fi
    else
      log "No rollback needed: front production was not modified yet"
    fi

    remote_delete_release "$REMOTE_RELEASE_DIR" || true
  }

  trap 'on_error $LINENO' ERR

  ######################################
  # Build local front
  ######################################
  log "Building front locally"

  ensure_local_deps
  (
    cd "$LOCAL_FRONT_DIR"
    pnpm build
  )

  if [ ! -f "$LOCAL_DIST_DIR/index.html" ]; then
    echo "ERROR: Local front build is invalid (missing front/dist/index.html)" >&2
    exit 1
  fi

  ######################################
  # Remote: prepare release directory
  ######################################
  log "Preparing front release directory on server"

  ssh "$REMOTE_USER_HOST" \
    APP_ROOT="$APP_ROOT" \
    FRONT_RELEASES_DIR="$FRONT_RELEASES_DIR" \
    REMOTE_RELEASE_DIR="$REMOTE_RELEASE_DIR" \
    'bash -s' << 'EOF'
set -Eeuo pipefail

mkdir -p "$APP_ROOT"
mkdir -p "$FRONT_RELEASES_DIR"
rm -rf "$REMOTE_RELEASE_DIR"
mkdir -p "$REMOTE_RELEASE_DIR"
EOF

  ######################################
  # Rsync build output only
  ######################################
  log "Syncing front build output to release directory (rsync)"

  rsync -az \
    --delete \
    --exclude=".DS_Store" \
    "$LOCAL_DIST_DIR/" \
    "$REMOTE_USER_HOST":"$REMOTE_RELEASE_DIR/"

  ######################################
  # Validate staged release
  ######################################
  log "Validating staged front release"

  ssh "$REMOTE_USER_HOST" RELEASE_DIR="$REMOTE_RELEASE_DIR" 'bash -s' << 'EOF'
set -Eeuo pipefail

if [ ! -f "$RELEASE_DIR/index.html" ]; then
  echo "ERROR: Front release is empty (missing index.html)" >&2
  exit 1
fi
EOF

  ######################################
  # Switch front atomically with hidden backup
  ######################################
  log "Performing atomic front release switch with backup"

  ssh "$REMOTE_USER_HOST" \
    APP_ROOT="$APP_ROOT" \
    FRONT_DIR="$FRONT_DIR" \
    FRONT_BACKUP_DIR="$FRONT_BACKUP_DIR" \
    FRONT_CURRENT_FILE="$FRONT_CURRENT_FILE" \
    FRONT_PREVIOUS_FILE="$FRONT_PREVIOUS_FILE" \
    REMOTE_RELEASE_DIR="$REMOTE_RELEASE_DIR" \
    'bash -s' << 'EOF'
set -Eeuo pipefail

TMP_FRONT_DIR="$APP_ROOT/.front_new"
PREVIOUS_RELEASE=""

if [ -f "$FRONT_CURRENT_FILE" ]; then
  PREVIOUS_RELEASE=$(cat "$FRONT_CURRENT_FILE")
fi

rm -rf "$TMP_FRONT_DIR"
mkdir -p "$TMP_FRONT_DIR"
cp -a "$REMOTE_RELEASE_DIR"/. "$TMP_FRONT_DIR"/

if [ ! -f "$TMP_FRONT_DIR/index.html" ]; then
  echo "ERROR: Prepared front release is invalid (missing index.html)" >&2
  exit 1
fi

rm -rf "$FRONT_BACKUP_DIR"
if [ -d "$FRONT_DIR" ]; then
  mv "$FRONT_DIR" "$FRONT_BACKUP_DIR"
fi

mv "$TMP_FRONT_DIR" "$FRONT_DIR"
ln -sfn . "$FRONT_DIR/current"
printf '%s\n' "$REMOTE_RELEASE_DIR" > "$FRONT_CURRENT_FILE"

if [ -n "$PREVIOUS_RELEASE" ]; then
  printf '%s\n' "$PREVIOUS_RELEASE" > "$FRONT_PREVIOUS_FILE"
fi
EOF

  SWITCH_DONE="true"

  ######################################
  # Validate through nginx
  ######################################
  log "Checking front through nginx"
  remote_validate_front

  ######################################
  # Cleanup old releases
  ######################################
  log "Cleaning old front releases"

  ssh "$REMOTE_USER_HOST" \
    FRONT_RELEASES_DIR="$FRONT_RELEASES_DIR" \
    KEEP_RELEASES="$KEEP_RELEASES" \
    'bash -s' << 'EOF'
set -Eeuo pipefail

if [ -d "$FRONT_RELEASES_DIR" ]; then
  find "$FRONT_RELEASES_DIR" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\n' \
    | sort -nr \
    | awk -v keep="$KEEP_RELEASES" 'NR > keep { print $2 }' \
    | xargs -r rm -rf
fi
EOF

  trap - ERR

  log "Front deployment completed successfully"
  log "Front directory: $FRONT_DIR"
  log "Manual rollback: ./deploy-front.sh rollback"
}

rollback() {
  log "Manual rollback to previous front version"

  if remote_restore_front_backup; then
    remote_validate_front
    log "Manual front rollback completed"
  else
    log "Rollback failed: no front backup available"
    exit 1
  fi
}

######################################
# Script entry point
######################################

ACTION="${1:-deploy}"

case "$ACTION" in
  deploy)
    deploy
    ;;
  rollback)
    rollback
    ;;
  *)
    echo "Usage: $0 [deploy|rollback]"
    exit 1
    ;;
esac
