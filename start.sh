#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ -x .venv/bin/python ]; then
    exec .venv/bin/python -m mlip_web.launch "$@"
fi
for python in python3 python; do
    if "$python" -c 'import sys; sys.exit(sys.version_info < (3, 11))' >/dev/null 2>&1; then
        exec "$python" -m mlip_web.launch "$@"
    fi
done
echo 'MLIP-web requires Python 3.11 or newer.' >&2
exit 1
