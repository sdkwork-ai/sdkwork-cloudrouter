import type { I18nMessageBundle } from '../types';

/**
 * Platform CORS policy page (`/admin/cors`, operations → CORS).
 *
 * Copy explains the layered model directly: the deployment floor is inherited
 * and read-only, the defaults apply to every lifecycle environment, and the
 * environment override inherits anything it does not declare.
 */
export const adminCorsPolicyMessages: I18nMessageBundle = {
  en: {
    "admin.layout.links.corsPolicy": "CORS",
    "admin.menu.ops.cors": "CORS",
    "admin.menu.corsPolicy": "CORS Policy",
    "admin.corsPolicy.pageTitle": "CORS Policy",
    "admin.corsPolicy.pageDescription":
      "Manage the browser origin allowlist for the platform API edge. The effective policy merges the deployment configuration, the defaults shared by every environment, and this environment's override.",
    "admin.corsPolicy.title": "Platform CORS policy",
    "admin.corsPolicy.description":
      "Origins are union-merged in this order: deployment, defaults, environment override. A save is applied by every process within the cache window below; no restart or redeploy is needed.",
    "admin.corsPolicy.loading": "Loading the CORS policy",
    "admin.corsPolicy.productionBadge": "production-like",
    "admin.corsPolicy.flat.badge": "platform gateway (flat policy)",
    "admin.corsPolicy.flat.environment": "running deployment",
    "admin.corsPolicy.flat.notice":
      "The connected platform edge still serves its flat policy document, so this page edits the single origin allowlist that edge enforces. The layered view (deployment floor, per-environment inheritance) appears automatically once that edge is upgraded to the layered API.",
    "admin.corsPolicy.flat.policyTitle": "Platform CORS policy (edge allowlist)",
    "admin.corsPolicy.flat.policyDescription":
      "One origin list enforced by the connected platform edge. Exact origins and host wildcards are supported; a save is picked up on the edge's next scan.",
    "admin.corsPolicy.messages.savedFlat": "CORS policy saved; the edge applies it on its next scan.",
    "admin.corsPolicy.errors.originsRequired":
      "Enter at least one origin, or enable \"Allow all origins\".",
    "admin.corsPolicy.environmentLabel": "Environment",
    "admin.corsPolicy.boolean.yes": "Yes",
    "admin.corsPolicy.boolean.no": "No",
    "admin.corsPolicy.environments.development": "Development",
    "admin.corsPolicy.environments.test": "Test",
    "admin.corsPolicy.environments.staging": "Staging",
    "admin.corsPolicy.environments.demo": "Demo",
    "admin.corsPolicy.environments.production": "Production",
    "admin.corsPolicy.sources.deployment": "deployment",
    "admin.corsPolicy.sources.policyDefault": "defaults",
    "admin.corsPolicy.sources.environment": "environment",
    "admin.corsPolicy.fields.version": "Version",
    "admin.corsPolicy.fields.effectiveCount": "Effective origins",
    "admin.corsPolicy.fields.cacheTtl": "Cache refresh",
    "admin.corsPolicy.fields.cacheTtlValue": "{{seconds}}s",
    "admin.corsPolicy.fields.appliedAt": "Last applied",
    "admin.corsPolicy.fields.allowAllOrigins": "Allow all origins",
    "admin.corsPolicy.fields.allowCredentials": "Allow credentials (cookies)",
    "admin.corsPolicy.fields.origins": "Origins",
    "admin.corsPolicy.fields.allowedOrigins": "Allowed origins",
    "admin.corsPolicy.advanced.title": "Methods, headers and preflight",
    "admin.corsPolicy.advanced.description":
      "Completes the CORS response contract. Every list is merged onto the deployment floor, so an entry here can extend what the edge allows but never remove a floor entry.",
    "admin.corsPolicy.fields.allowedMethods": "Allowed methods",
    "admin.corsPolicy.fields.allowedMethodsHint":
      "Comma separated. Supported: GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS.",
    "admin.corsPolicy.fields.maxAge": "Preflight max-age (seconds)",
    "admin.corsPolicy.fields.maxAgeHint":
      "Access-Control-Max-Age, 0–86400. Empty keeps the edge default.",
    "admin.corsPolicy.fields.allowedHeaders": "Additional request headers",
    "admin.corsPolicy.fields.allowedHeadersHint":
      "One per line, merged onto the framework credential and protocol headers. '*' is a development wildcard only.",
    "admin.corsPolicy.fields.exposeHeaders": "Exposed response headers",
    "admin.corsPolicy.fields.exposeHeadersHint":
      "One per line, written as Access-Control-Expose-Headers, merged onto the floor.",
    "admin.corsPolicy.fields.allowPrivateNetwork": "Allow Private Network Access preflight",
    "admin.corsPolicy.errors.invalidMethods":
      "Allowed methods contain an unsupported value. Use GET, HEAD, POST, PUT, PATCH, DELETE or OPTIONS.",
    "admin.corsPolicy.errors.invalidHeaders":
      "Allowed/exposed headers contain an invalid HTTP header name.",
    "admin.corsPolicy.errors.invalidMaxAge":
      "Preflight max-age must be a number between 0 and 86400.",
    "admin.corsPolicy.fields.allowedOriginsHint":
      "One origin per line. Exact origins such as https://mall.sdkwork.com, or host wildcards: https://*.sdkwork.com (one sub-domain label) and https://**.sdkwork.com (one or more labels).",
    "admin.corsPolicy.effective.title": "Effective policy",
    "admin.corsPolicy.effective.description":
      "What the edge applies right now. Each entry shows the layer it came from; deployment origins can be extended here but never removed.",
    "admin.corsPolicy.effective.empty": "No origin is allowed for this environment.",
    "admin.corsPolicy.deployment.title": "Inherited from deployment",
    "admin.corsPolicy.deployment.description":
      "Every edge host unions these origins with the deployment's static allowlist (SDKWORK_CORS_ALLOWED_ORIGINS, packaged TOML and the registered client origins). A save can only extend that floor, never remove it, and takes effect on the next request.",
    "admin.corsPolicy.deployment.empty": "No deployment origin is configured for this environment.",
    "admin.corsPolicy.defaults.title": "Stored policy",
    "admin.corsPolicy.defaults.description":
      "Stored once per deployment by the settings application. The platform gateway, the Cloud Router edge and its app/backend APIs all read this row and merge it onto their static floor.",
    "admin.corsPolicy.override.title": "{{environment}} environment override",
    "admin.corsPolicy.override.description":
      "Inherits the platform defaults, then appends its own origins and optionally overrides the two flags. Clearing the override returns this environment to pure inheritance.",
    "admin.corsPolicy.override.enabled": "Add an override for this environment",
    "admin.corsPolicy.override.inherit": "Inherit from defaults",
    "admin.corsPolicy.override.origins": "Additional origins for this environment",
    "admin.corsPolicy.override.originsHint":
      "Appended after the defaults. Use this for origins that exist only in this environment, for example a staging console.",
    "admin.corsPolicy.override.clear": "Remove override and inherit defaults",
    "admin.corsPolicy.override.absent":
      "This environment inherits the platform defaults unchanged.",
    "admin.corsPolicy.messages.saved":
      "CORS policy saved. Every process is notified and applies it on the next request.",
    "admin.corsPolicy.errors.load": "Failed to load the CORS policy.",
    "admin.corsPolicy.errors.unavailable":
      "This deployment is not connected to the settings center. The platform CORS policy is owned by sdkwork-settings; configure it from a deployment that runs that application.",
    "admin.corsPolicy.errors.save": "Failed to save the CORS policy.",
    "admin.corsPolicy.errors.forbidden":
      "You do not have permission to change the platform CORS policy. A system administrator (Platform Super Admin) must make this change.",
    "admin.corsPolicy.notice.loadFailed":
      "The current policy could not be loaded. Saving replaces the stored policy for this deployment; use Reload first if you are unsure.",
    "admin.corsPolicy.errors.conflict":
      "Another administrator changed the policy after you loaded it. Reload to see the current policy, then re-apply your changes.",
    "admin.corsPolicy.errors.invalidOrigins":
      "Fix the highlighted origins before saving.",
    "admin.corsPolicy.errors.invalidEntries": "{{count}} invalid origin(s):",
    "admin.corsPolicy.errors.productionAllowAll":
      "Allow all origins is not permitted in a production-like environment. Declare exact origins or host wildcards instead.",
    "admin.corsPolicy.errors.reasons.empty": "empty entry",
    "admin.corsPolicy.errors.reasons.whitespace": "leading or trailing whitespace",
    "admin.corsPolicy.errors.reasons.too-long": "longer than 2048 characters",
    "admin.corsPolicy.errors.reasons.bad-wildcard":
      "wildcard must be https://*.example.com or https://**.example.com",
    "admin.corsPolicy.errors.reasons.not-a-url": "not a valid URL",
    "admin.corsPolicy.errors.reasons.bad-scheme": "must use http or https",
    "admin.corsPolicy.errors.reasons.credentials": "must not carry credentials",
    "admin.corsPolicy.errors.reasons.path": "must not carry a path, query or fragment",
    "admin.corsPolicy.errors.reasons.no-host": "must include a host",
  },
  zh: {
    "admin.layout.links.corsPolicy": "CORS 跨域",
    "admin.menu.ops.cors": "CORS 跨域",
    "admin.menu.corsPolicy": "跨域策略",
    "admin.corsPolicy.pageTitle": "CORS 跨域策略",
    "admin.corsPolicy.pageDescription":
      "管理平台 API 网关的浏览器跨域来源白名单。生效策略由部署配置、所有环境共享的默认策略，以及当前环境的覆盖层合并而成。",
    "admin.corsPolicy.title": "平台 CORS 策略",
    "admin.corsPolicy.description":
      "来源按「部署配置 → 默认策略 → 环境覆盖」顺序取并集合并。保存后各进程在下方的缓存窗口内自动生效，无需重启或重新部署。",
    "admin.corsPolicy.loading": "正在加载 CORS 策略",
    "admin.corsPolicy.productionBadge": "生产类环境",
    "admin.corsPolicy.flat.badge": "平台网关（扁平策略）",
    "admin.corsPolicy.flat.environment": "当前部署",
    "admin.corsPolicy.flat.notice":
      "当前连接的平台网关仍在使用扁平策略文档，本页编辑的就是该网关实际执行的唯一来源白名单。待该网关升级到分层接口后，页面会自动切换为「部署继承 / 默认策略 / 环境覆盖」分层视图。",
    "admin.corsPolicy.flat.policyTitle": "平台 CORS 策略（网关白名单）",
    "admin.corsPolicy.flat.policyDescription":
      "由当前连接的平台网关执行的单一来源清单。支持精确来源与泛域名；保存后网关在下一个扫描周期生效。",
    "admin.corsPolicy.messages.savedFlat": "CORS 策略已保存，网关将在下一个扫描周期应用。",
    "admin.corsPolicy.errors.originsRequired": "请至少填写一个来源，或勾选“允许所有来源”。",
    "admin.corsPolicy.environmentLabel": "环境",
    "admin.corsPolicy.boolean.yes": "是",
    "admin.corsPolicy.boolean.no": "否",
    "admin.corsPolicy.environments.development": "开发",
    "admin.corsPolicy.environments.test": "测试",
    "admin.corsPolicy.environments.staging": "预发布",
    "admin.corsPolicy.environments.demo": "演示",
    "admin.corsPolicy.environments.production": "生产",
    "admin.corsPolicy.sources.deployment": "部署继承",
    "admin.corsPolicy.sources.policyDefault": "默认策略",
    "admin.corsPolicy.sources.environment": "环境覆盖",
    "admin.corsPolicy.fields.version": "版本",
    "admin.corsPolicy.fields.effectiveCount": "生效来源数",
    "admin.corsPolicy.fields.cacheTtl": "缓存刷新",
    "admin.corsPolicy.fields.cacheTtlValue": "{{seconds}} 秒",
    "admin.corsPolicy.fields.appliedAt": "最近应用",
    "admin.corsPolicy.fields.allowAllOrigins": "允许所有来源",
    "admin.corsPolicy.fields.allowCredentials": "允许携带凭证（Cookie）",
    "admin.corsPolicy.fields.origins": "来源",
    "admin.corsPolicy.fields.allowedOrigins": "允许的来源",
    "admin.corsPolicy.advanced.title": "方法、请求头与预检",
    "admin.corsPolicy.advanced.description":
      "补全 CORS 响应契约。所有列表都会与部署静态底线取并集：这里只能扩展边缘允许的范围，不能删除底线条目。",
    "admin.corsPolicy.fields.allowedMethods": "允许的方法",
    "admin.corsPolicy.fields.allowedMethodsHint":
      "逗号分隔，支持 GET、HEAD、POST、PUT、PATCH、DELETE、OPTIONS。",
    "admin.corsPolicy.fields.maxAge": "预检缓存时间（秒）",
    "admin.corsPolicy.fields.maxAgeHint":
      "Access-Control-Max-Age，0–86400；留空表示沿用边缘默认值。",
    "admin.corsPolicy.fields.allowedHeaders": "追加的请求头",
    "admin.corsPolicy.fields.allowedHeadersHint":
      "每行一个，与框架的凭证/协议头白名单取并集；'*' 仅限开发环境通配。",
    "admin.corsPolicy.fields.exposeHeaders": "暴露的响应头",
    "admin.corsPolicy.fields.exposeHeadersHint":
      "每行一个，写入 Access-Control-Expose-Headers，并与底线取并集。",
    "admin.corsPolicy.fields.allowPrivateNetwork": "允许私有网络访问（PNA）预检",
    "admin.corsPolicy.errors.invalidMethods":
      "允许的方法包含不支持的值，请使用 GET、HEAD、POST、PUT、PATCH、DELETE、OPTIONS。",
    "admin.corsPolicy.errors.invalidHeaders":
      "允许/暴露的响应头包含非法 HTTP 头名称。",
    "admin.corsPolicy.errors.invalidMaxAge":
      "预检缓存时间必须是 0–86400 之间的数字。",
    "admin.corsPolicy.fields.allowedOriginsHint":
      "每行一个来源。可填写精确来源（如 https://mall.sdkwork.com），或泛域名：https://*.sdkwork.com（一级子域）、https://**.sdkwork.com（一级及以上子域）。",
    "admin.corsPolicy.effective.title": "当前生效策略",
    "admin.corsPolicy.effective.description":
      "网关此刻实际使用的策略。每条来源都会标注所属层级；部署来源可在此扩展，但无法删除。",
    "admin.corsPolicy.effective.empty": "当前环境没有任何允许来源。",
    "admin.corsPolicy.deployment.title": "部署配置继承",
    "admin.corsPolicy.deployment.description":
      "每个边缘宿主都会把这里保存的来源与部署静态白名单（SDKWORK_CORS_ALLOWED_ORIGINS、打包 TOML、已登记的一方客户端来源）取并集。保存只能扩展该底线、不能删除，并在下一次请求立即生效。",
    "admin.corsPolicy.deployment.empty": "当前环境没有配置部署来源。",
    "admin.corsPolicy.defaults.title": "已保存的策略",
    "admin.corsPolicy.defaults.description":
      "由设置中心按部署保存一行。平台网关、Cloud Router 边缘以及 app/backend API 都读取这一行并合并到各自的静态底线。",
    "admin.corsPolicy.override.title": "{{environment}} 环境覆盖",
    "admin.corsPolicy.override.description":
      "继承平台默认策略，再追加本环境自己的来源，并可选择覆盖两个开关。移除覆盖即回到纯继承状态。",
    "admin.corsPolicy.override.enabled": "为本环境添加覆盖",
    "admin.corsPolicy.override.inherit": "继承默认策略",
    "admin.corsPolicy.override.origins": "本环境追加来源",
    "admin.corsPolicy.override.originsHint":
      "追加在默认策略之后。用于仅本环境存在的来源，例如预发布控制台。",
    "admin.corsPolicy.override.clear": "移除覆盖并继承默认策略",
    "admin.corsPolicy.override.absent": "当前环境完全继承平台默认策略。",
    "admin.corsPolicy.messages.saved": "CORS 策略已保存，各进程收到通知后会在下一次请求立即应用。",
    "admin.corsPolicy.errors.load": "加载 CORS 策略失败。",
    "admin.corsPolicy.errors.unavailable":
      "当前部署未接入设置中心。平台 CORS 策略由 sdkwork-settings 托管，请在运行该应用的部署（云端控制台）中配置。",
    "admin.corsPolicy.errors.save": "保存 CORS 策略失败。",
    "admin.corsPolicy.errors.forbidden":
      "你没有修改平台 CORS 策略的权限，需要系统管理员（Platform Super Admin）执行该操作。",
    "admin.corsPolicy.notice.loadFailed":
      "当前策略未能加载。保存将覆盖本部署已存储的策略；如不确定，请先点击“重新加载”。",
    "admin.corsPolicy.errors.conflict":
      "你加载策略后，另一位管理员已修改该策略。请先重新加载查看当前策略，再重新应用你的修改。",
    "admin.corsPolicy.errors.invalidOrigins": "请先修正标出的来源再保存。",
    "admin.corsPolicy.errors.invalidEntries": "{{count}} 个来源不合法：",
    "admin.corsPolicy.errors.productionAllowAll":
      "生产类环境不允许「允许所有来源」，请改用精确来源或泛域名。",
    "admin.corsPolicy.errors.reasons.empty": "空条目",
    "admin.corsPolicy.errors.reasons.whitespace": "存在首尾空格",
    "admin.corsPolicy.errors.reasons.too-long": "超过 2048 个字符",
    "admin.corsPolicy.errors.reasons.bad-wildcard":
      "泛域名必须是 https://*.example.com 或 https://**.example.com",
    "admin.corsPolicy.errors.reasons.not-a-url": "不是合法 URL",
    "admin.corsPolicy.errors.reasons.bad-scheme": "必须使用 http 或 https",
    "admin.corsPolicy.errors.reasons.credentials": "不能携带账号密码",
    "admin.corsPolicy.errors.reasons.path": "不能携带路径、查询串或锚点",
    "admin.corsPolicy.errors.reasons.no-host": "必须包含主机名",
  },
};
