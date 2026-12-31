#!/usr/bin/env bash
# Richtet Hanzi auf Azure ein und veröffentlicht die App. Mehrfach ausführbar.
#   bash infra/deploy.sh deine@mail.de            erste Einrichtung und jedes Update
#   bash infra/deploy.sh deine@mail.de --build    App vorher neu bauen
#   bash infra/deploy.sh deine@mail.de --ki       KI-Texte einschalten (fragt nach dem API-Schlüssel)
#   bash infra/deploy.sh deine@mail.de --github   GitHub erlauben, neue Versionen hochzuladen
set -euo pipefail
cd "$(dirname "$0")/.."
MAIL="${1:-}"; [[ "$MAIL" == *@* ]] || { echo "Aufruf: bash infra/deploy.sh deine@mail.de"; exit 1; }
RG="${RG:-hanzi}"; REGION="${REGION:-westeurope}"
SUB="$(az account show --query id -o tsv)" || { echo "Bitte zuerst 'az login' ausführen."; exit 1; }
sha() { if command -v sha256sum >/dev/null; then sha256sum; else shasum -a 256; fi; }  # macOS kennt oft nur shasum
SUF="$(printf '%s' "$SUB$RG" | sha | cut -c1-12)"; APP="hanzi-${SUF:0:8}"; STORE="hanzi$SUF"
say() { printf '\n== %s\n' "$*"; }

say "Ressourcengruppe $RG ($REGION)"
az group create -n "$RG" -l "$REGION" -o none
for ns in Microsoft.Web Microsoft.Storage; do az provider register -n "$ns" --wait -o none; done

say "Speicher für die Antworten (Table Storage, unter 1 Cent im Monat)"
az storage account show -g "$RG" -n "$STORE" -o none 2>/dev/null || az storage account create -g "$RG" -n "$STORE" -l "$REGION" \
  --sku Standard_LRS --kind StorageV2 --min-tls-version TLS1_2 --https-only true --allow-blob-public-access false -o none
CONN="$(az storage account show-connection-string -g "$RG" -n "$STORE" --query connectionString -o tsv)"
az storage table create -n answers --connection-string "$CONN" -o none

say "Web-App, Gratis-Tarif"
az staticwebapp show -g "$RG" -n "$APP" -o none 2>/dev/null || az staticwebapp create -g "$RG" -n "$APP" -l "$REGION" --sku Free -o none
az staticwebapp appsettings set -g "$RG" -n "$APP" --setting-names "STORAGE_CONNECTION=$CONN" -o none

# Schlüssel für KI-Texte: nur wenn gewünscht. Er wird verdeckt abgefragt und nur in Azure gespeichert.
# Ein ANTHROPIC_API_KEY aus der Shell gehört oft zu anderen Projekten und wird deshalb nur mit --ki benutzt.
if [[ " $* " == *" --ki "* ]]; then
  if [[ -n "${ANTHROPIC_API_KEY:-}" ]]; then echo "Benutzt den Schlüssel aus ANTHROPIC_API_KEY."
  else read -rsp "API-Schlüssel (Eingabe bleibt unsichtbar): " ANTHROPIC_API_KEY; echo; fi
  [[ -n "$ANTHROPIC_API_KEY" ]] || { echo "Kein Schlüssel eingegeben."; exit 1; }
  say "KI-Texte einschalten, höchstens ${AI_DAILY_LIMIT:-40} Anfragen am Tag"
  az staticwebapp appsettings set -g "$RG" -n "$APP" --setting-names "ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY" "AI_DAILY_LIMIT=${AI_DAILY_LIMIT:-40}" -o none
fi

if [[ " $* " == *" --build "* ]]; then say "App bauen"; (cd apps/web && npm ci && npm run build); fi
[[ -f apps/web/dist/index.html ]] || { echo "apps/web/dist fehlt. Mit --build aufrufen."; exit 1; }
say "Veröffentlichen"
(cd apps/api && npm ci --omit=dev)
SWA_CLI_DEPLOYMENT_TOKEN="$(az staticwebapp secrets list -g "$RG" -n "$APP" --query properties.apiKey -o tsv)" \
  npx -y @azure/static-web-apps-cli@2 deploy apps/web/dist --api-location apps/api --api-language node --api-version 22 --env production

HOST="$(az staticwebapp show -g "$RG" -n "$APP" --query defaultHostname -o tsv)"
if ! az staticwebapp users list -g "$RG" -n "$APP" --query "[?contains(roles,'learner')].userId" -o tsv 2>/dev/null | grep -q .; then
  say "Einladung (gilt 24 Stunden). Diesen Link einmal öffnen und annehmen:"
  az staticwebapp users invite -g "$RG" -n "$APP" --authentication-provider aad --user-details "$MAIL" --roles learner --domain "$HOST" --invitation-expiration-in-hours 24 --query invitationUrl -o tsv
fi
if [[ " $* " == *" --github "* ]]; then
  say "Secret im GitHub-Repo anlegen"
  command -v gh >/dev/null || { echo "GitHub CLI fehlt: brew install gh, dann gh auth login"; exit 1; }
  az staticwebapp secrets list -g "$RG" -n "$APP" --query properties.apiKey -o tsv | tr -d '\r\n' | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN
fi
OLD="$(az resource list -g "$RG" --resource-type Microsoft.DocumentDB/databaseAccounts --query "[].name" -o tsv 2>/dev/null || true)"
[[ -z "$OLD" ]] || echo "Hinweis: Die alte Datenbank '$OLD' wird nicht mehr gebraucht. Du kannst sie im Portal löschen."
say "Fertig: https://$HOST"
