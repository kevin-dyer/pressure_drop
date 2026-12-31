#!/usr/bin/env bash
# Usage: ./deploy.sh <google-cloud-project-id>
set -euo pipefail
cd "$(dirname "$0")"

PROJECT="${1:?Usage: ./deploy.sh <google-cloud-project-id>}"
REGION=us-west1 # must match firebase.json
SERVICE=pressure-drop
ACCOUNT="$SERVICE-run@$PROJECT.iam.gserviceaccount.com"
SECRETS=(SQUARE_ACCESS_TOKEN SQUARE_LOCATION_ID SHIPPO_API_KEY APIVERVE_API_KEY GEOAPIFY_API_KEY SHIP_FROM)
ORIGINS="https://pressuredropfiltration.com,https://www.pressuredropfiltration.com,https://$PROJECT.web.app,https://$PROJECT.firebaseapp.com"

env_value() {
  node -e 'const fs = require("node:fs"); process.stdout.write(require("dotenv").parse(fs.readFileSync(".env"))[process.argv[1]] || "")' "$1"
}

for name in "${SECRETS[@]}"; do
  value="$(env_value "$name")"
  [[ -n "$value" ]] || { echo "Missing $name in .env" >&2; exit 1; }
done

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com --project "$PROJECT"

# Source deployments build with the default compute account.
NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
gcloud projects add-iam-policy-binding "$PROJECT" --role=roles/run.builder --condition=None \
  --member="serviceAccount:$NUMBER-compute@developer.gserviceaccount.com" >/dev/null

if ! gcloud iam service-accounts describe "$ACCOUNT" --project "$PROJECT" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$SERVICE-run" --project "$PROJECT"
  sleep 15 # new accounts take a moment to become usable
fi

mappings=""
for name in "${SECRETS[@]}"; do
  value="$(env_value "$name")"
  if ! gcloud secrets describe "$name" --project "$PROJECT" >/dev/null 2>&1; then
    gcloud secrets create "$name" --replication-policy=automatic --project "$PROJECT"
  fi
  current="$(gcloud secrets versions access latest --secret "$name" --project "$PROJECT" 2>/dev/null || true)"
  if [[ "$current" != "$value" ]]; then
    printf '%s' "$value" | gcloud secrets versions add "$name" --data-file=- --project "$PROJECT"
  fi
  gcloud secrets add-iam-policy-binding "$name" --project "$PROJECT" \
    --member="serviceAccount:$ACCOUNT" --role=roles/secretmanager.secretAccessor >/dev/null
  mappings+="${mappings:+,}$name=$name:latest"
done

# One instance, because address selections and rate limits are held in memory.
gcloud run deploy "$SERVICE" --source . --project "$PROJECT" --region "$REGION" \
  --allow-unauthenticated --max-instances 1 --service-account "$ACCOUNT" \
  --set-secrets "$mappings" --set-env-vars "^;^ALLOWED_ORIGINS=$ORIGINS"

firebase deploy --only hosting --project "$PROJECT"
