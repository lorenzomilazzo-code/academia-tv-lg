#!/bin/bash
# Crea il pacchetto .ipk. I file in locale/ (non pubblicati) sostituiscono quelli di app/, per esempio le icone.
# Uso: ./build.sh             pacchetto per la propria TV
#      ./build.sh --release   ignora locale/ e scrive in release/, per la pubblicazione
set -e
cd "$(dirname "$0")"
OUT=.
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp -r app "$T/app"
if [ "$1" = "--release" ]; then OUT=release; mkdir -p release
elif [ -d locale ]; then cp -r locale/. "$T/app/"; fi
ares-package "$T/app" -o "$OUT"
