#!/usr/bin/env bash
# Lädt eine Person ein und gibt den Einladungslink aus (gilt 7 Tage).
#   bash infra/invite.sh kind@beispiel.de        Microsoft-Konto
#   bash infra/invite.sh github BENUTZERNAME     GitHub-Konto
# Andere Ressourcengruppe: RG=hanzi-asia davorsetzen.
set -euo pipefail
RG="${RG:-hanzi}"
usage() { echo "Aufruf: bash infra/invite.sh mail@beispiel.de  oder  bash infra/invite.sh github BENUTZERNAME"; exit 1; }
if [[ "${1:-}" == github ]]; then
  WAY=github; WHO="${2:-}"
  [[ "$WHO" =~ ^[A-Za-z0-9-]{1,39}$ ]] || usage
else
  WAY=aad; WHO="${1:-}"
  [[ "$WHO" == *@*.* ]] || usage
fi
read -r APP HOST < <(az staticwebapp list -g "$RG" --query "[?starts_with(name,'hanzi-')]|[0].[name,defaultHostname]" -o tsv | tr '\n' ' ') || true
[[ -n "${APP:-}" && -n "${HOST:-}" ]] || { echo "Keine Hanzi-App in der Gruppe '$RG' gefunden. Angemeldet (az login)? Richtige Gruppe (RG=…)?"; exit 1; }
az staticwebapp users invite -g "$RG" -n "$APP" --authentication-provider "$WAY" --user-details "$WHO" --roles learner \
  --domain "$HOST" --invitation-expiration-in-hours 168 --query invitationUrl -o tsv
