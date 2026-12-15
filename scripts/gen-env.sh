#!/bin/sh
#
# gen-env.sh — Creates .env from .env.example.
#
# Every "change-me" gets its own random value, and DATABASE_URL is rebuilt
# from the PostgreSQL variables so that both stay consistent. An existing .env
# is never overwritten.
#

set -eu

SRC=.env.example
DST=.env

if [ -f "$DST" ]; then
	echo "$DST already exists: nothing to do."
	exit 0
fi

random() {
	head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n'
}

TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT

while IFS= read -r line || [ -n "$line" ]; do
	case "$line" in
		*=change-me) echo "${line%=change-me}=$(random)" ;;
		*) echo "$line" ;;
	esac
done < "$SRC" > "$TMP"

# Rebuilds DATABASE_URL with the generated password.
get() { grep "^$1=" "$TMP" | head -n1 | cut -d= -f2-; }
URL="postgresql://$(get POSTGRES_USER):$(get POSTGRES_PASSWORD)@localhost:$(get POSTGRES_PORT)/$(get POSTGRES_DB)"
sed "s|^DATABASE_URL=.*|DATABASE_URL=$URL|" "$TMP" > "$DST"
chmod 600 "$DST"

echo "$DST created with random secrets."
