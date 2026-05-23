// metro.config.js
// 解决 @supabase/supabase-js 的 OpenTelemetry 动态 import 与 Hermes 引擎不兼容问题
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// 强制 Metro 优先解析 .cjs 文件，避免解析到含动态 import() 的 .mjs 文件
config.resolver.sourceExts = [
  'cjs',
  ...config.resolver.sourceExts.filter((ext) => ext !== 'cjs'),
];

// 将 @opentelemetry 相关包解析为空模块
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith('@opentelemetry/')) {
    return { type: 'empty' };
  }
  // 强制 @supabase/supabase-js 使用 cjs 入口
  if (moduleName === '@supabase/supabase-js') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(
        __dirname,
        'node_modules/@supabase/supabase-js/dist/index.cjs'
      ),
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
