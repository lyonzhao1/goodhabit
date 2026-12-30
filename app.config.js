// 仅在导出 GitHub Pages 时启用子目录，保留安卓和原站的配置。
module.exports = ({ config }) => process.env.GOODHABIT_PAGES === '1'
  ? { ...config, experiments: { ...config.experiments, baseUrl: '/goodhabit' } }
  : config;
