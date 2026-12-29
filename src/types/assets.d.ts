// 字体资产模块声明：createIconSet 需要 require 进来的资产 ID（number）
declare module '*.ttf' {
  const assetId: number;
  export default assetId;
}