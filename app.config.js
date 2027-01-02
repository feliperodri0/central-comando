/** Everything fixed is in app.json. Android only accepts an update whose versionCode is higher. */
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1) },
});
