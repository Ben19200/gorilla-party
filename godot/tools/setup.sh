#!/bin/sh
# Fetches the Quest add-on this project needs (too big to keep here). Run once from the godot folder.
set -e
T=$(mktemp -d); curl -sSL -o "$T/a.zip" https://github.com/GodotVR/godot_openxr_vendors/releases/download/5.2.1-stable/godotopenxrvendorsaddon.zip
unzip -q "$T/a.zip" -d "$T"; mkdir -p addons; cp -r "$T/asset/addons/godotopenxrvendors" addons/; rm -r "$T"
