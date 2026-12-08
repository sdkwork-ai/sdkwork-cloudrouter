import { buildPortalShareUrl } from '@sdkwork/cloudroutes-pc-commons';

/**
 * 圈子公开访问路径。
 *
 * 该路径由圈子入口路由合同决定：PC 门户挂载 `/community/:circleId`，H5 挂载
 * `/community/:id`。手机扫码后由自适应入口按设备类型渲染对应的渲染器，因此同一
 * 条链接在管理端、电脑浏览器与手机上都能直接打开该圈子。
 */
export function communityCirclePath(circleId: string): string {
  const trimmedCircleId = circleId.trim();
  if (!trimmedCircleId) {
    return '';
  }
  return `/community/${encodeURIComponent(trimmedCircleId)}`;
}

/**
 * 圈子分享链接：二维码载荷与弹窗下方展示的链接必须是同一个值。
 *
 * 域名取自管理端当前部署域（缺省读 `window.location`），因此测试、预发、生产
 * 环境生成的二维码都指向本环境，不会写死任何主机名。
 *
 * @param circleId 圈子列表中该行圈子的 id。
 * @param baseHref 可选基地址，缺省为 `window.location.href`；测试用它固定部署域。
 * @returns 绝对链接；id 为空时返回空字符串。
 */
export function buildCommunityCircleShareUrl(circleId: string, baseHref?: string): string {
  const path = communityCirclePath(circleId);
  if (!path) {
    return '';
  }
  return buildPortalShareUrl(path, baseHref);
}
