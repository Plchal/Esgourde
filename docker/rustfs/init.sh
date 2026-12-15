#!/bin/sh
#
# init.sh — Creates the audio bucket in RustFS if it does not exist yet.
#
# curl signs the S3 request itself (--aws-sigv4), so the job runs in the RustFS
# image and needs no other client.
#

set -eu

URL="http://rustfs:9000/${STORAGE_BUCKET}"
# "s3" is the service name of the S3 protocol in the signature: it must not change.
SIGN="aws:amz:${STORAGE_REGION}:s3"
AUTH="${STORAGE_ACCESS_KEY}:${STORAGE_SECRET_KEY}"

if curl -fs -o /dev/null --aws-sigv4 "$SIGN" --user "$AUTH" -I "$URL"; then
	echo "Bucket ${STORAGE_BUCKET} already exists."
else
	curl -fsS --aws-sigv4 "$SIGN" --user "$AUTH" -X PUT "$URL"
	echo "Bucket ${STORAGE_BUCKET} created."
fi
