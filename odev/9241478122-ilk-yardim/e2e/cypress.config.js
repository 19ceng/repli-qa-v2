// Demo videosu bu uçtan uca test ile kaydedilir.
//   Yerel:  (python src/server.py açıkken)   npm run demo
//   Canlı:  DEMO_URL=https://<adres>.vercel.app npm run demo
// Chrome kullanılır: Cypress'in Electron'u YouTube'un H.264 videosunu oynatamıyor (siyah ekran).
const { defineConfig } = require("cypress");

module.exports = defineConfig({
  video: true,
  videoCompression: 28,
  viewportWidth: 1280,
  viewportHeight: 800,
  defaultCommandTimeout: 20000,
  chromeWebSecurity: false,
  // Windows 260 karakter yol sınırı: uzun klasörlerde DEMO_VIDEOS=C:/kisa/yol verin
  videosFolder: process.env.DEMO_VIDEOS || "cypress/videos",
  env: { NO_COMMAND_LOG: 1 }, // videoda yalnızca uygulama görünsün
  e2e: {
    baseUrl: process.env.DEMO_URL || "http://127.0.0.1:8000",
    supportFile: false,
    specPattern: "cypress/e2e/**/*.cy.js",
    setupNodeEvents(on) {
      on("before:browser:launch", (browser, opts) => {
        if (browser.family === "chromium") opts.args.push("--autoplay-policy=no-user-gesture-required");
        return opts;
      });
    },
  },
});
