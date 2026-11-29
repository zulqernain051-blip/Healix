const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);

if (process.platform === 'win32') {
  // Keep Metro's file-map and transform pools small on Windows.
  config.maxWorkers = 2;
  const nonMobileFolders = ['.git', '.pnpm-store', 'archive', 'backend', 'designs', 'docs', 'documentation', 'qa-tests', 'web'];
  const excluded = nonMobileFolders.map(folder => {
    const directory = path.resolve(__dirname, '..', folder).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${directory}[/\\\\]`);
  });
  const defaults = config.resolver.blockList;
  config.resolver.blockList = [...(Array.isArray(defaults) ? defaults : [defaults].filter(Boolean)), ...excluded];
}

// Preserve the CommonJS entry points used by the Windows socket.io-client build.
config.resolver.mainFields = ['react-native', 'browser', 'main'];

module.exports = config;
