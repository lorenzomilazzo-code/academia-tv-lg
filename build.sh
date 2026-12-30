#!/bin/bash
# Crea il pacchetto .ipk. I file in locale/ (non pubblicati) sostituiscono quelli di app/, per esempio le icone.
set -e
cd "$(dirname "$0")"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp -r app "$T/app"
if [ -d locale ]; then cp -r locale/. "$T/app/"; fi
ares-package "$T/app" -o .
