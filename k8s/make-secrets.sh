#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ -e secrets/mongo.env ]; then
  echo "k8s/secrets/ already exists, refusing to overwrite (that would orphan existing DB users)" >&2
  exit 1
fi

mkdir -p secrets
rand() { openssl rand -hex "$1"; }
ROOT_PW=$(rand 24)
APP_PW=$(rand 24)
REDIS_PW=$(rand 24)

cat > secrets/mongo.env <<EOF
MONGO_INITDB_ROOT_USERNAME=root
MONGO_INITDB_ROOT_PASSWORD=$ROOT_PW
MONGO_APP_USERNAME=amaken_app
MONGO_APP_PASSWORD=$APP_PW
EOF

cat > secrets/backend.env <<EOF
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out secrets/jwt-private.pem
openssl pkey -in secrets/jwt-private.pem -pubout -out secrets/jwt-public.pem
DB_URL=mongodb://amaken_app:$APP_PW@mongo:27017/amaken
REDIS_URL=redis://:$REDIS_PW@redis:6379
EOF

cat > secrets/redis.env <<EOF
REDIS_PASSWORD=$REDIS_PW
EOF

chmod 600 secrets/*.env
echo "Generated k8s/secrets/mongo.env and k8s/secrets/backend.env"
