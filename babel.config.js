module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Preserve getters when spreading objects. Base44's server-only getter
    // must not be evaluated while constructing an ordinary browser client.
    plugins: [['@babel/plugin-transform-object-rest-spread', { loose: false, useBuiltIns: false }]],
    assumptions: { setSpreadProperties: false },
  };
};
