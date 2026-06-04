const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const defaultConfig = getDefaultConfig(__dirname);

// Fix Metro configuration to resolve bundler issues
const config = {
  ...defaultConfig,
  resolver: {
    ...defaultConfig.resolver,
    alias: {
      "@": path.resolve(__dirname, "./"),
    },
  },
};

// Remove problematic custom serializer options if they exist
if (config.serializer) {
  delete config.serializer.isThirdPartyModule;
}

module.exports = config;
