// Tests serve the game from disk through request routing, so no web server is needed.
const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: 'tests', timeout: 240000, workers: 1, reporter: 'list',
  use: {
    viewport: { width: 960, height: 540 }, trace: 'off', channel: 'chromium',
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] },
  },
});
