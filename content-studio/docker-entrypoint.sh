#!/bin/sh
set -eu
# Fail closed if the persistent Railway volume was not mounted.
if [ "${RAILWAY_VOLUME_MOUNT_PATH:-}" != /data ]; then
  echo 'Attach a Railway Volume at /data before starting the worker.' >&2
  exit 1
fi
mkdir -p /data/naver-profile /data/studio-state
chown node:node /data/naver-profile /data/studio-state
chmod 700 /data/naver-profile /data/studio-state
exec gosu node "$@"
