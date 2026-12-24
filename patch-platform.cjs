// Patch process.platform so Playwright cache-dir resolution works on Android/Termux.
Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
Object.defineProperty(process, 'arch', { value: 'arm64', configurable: true });
