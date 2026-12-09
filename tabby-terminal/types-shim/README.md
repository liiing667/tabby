# Offline type-checking shim

`@xterm/xterm/index.d.ts` is a **minimal, local** declaration of the small
xterm.js surface used by `src/frontends/bidi`.

It exists only so the self-contained bidi package can be type-checked in
environments where npm dependencies are not installed (the build environment
always installs the real `@xterm/xterm`, whose complete types take
precedence). Nothing under `src/` imports this directory, and it is excluded
from the webpack entry, so it never ships in the plugin bundle.
