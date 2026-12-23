// The demo is a single-page build: GitHub Pages cannot route /orders/7 to a
// statically exported [id] page, so 404.html hands every path to the app.
module.exports = ({ config }) =>
  process.env.EXPO_PUBLIC_DEMO === '1'
    ? {
        ...config,
        web: { ...config.web, output: 'single' },
        experiments: { ...config.experiments, baseUrl: process.env.DEMO_BASE_URL ?? '/GarageOS' },
      }
    : config;
