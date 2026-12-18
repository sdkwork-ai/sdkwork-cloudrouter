import type { I18nMessageBundle } from '../types';

/**
 * Domain Center ownership-verification copy (en/zh).
 *
 * Split from `domain-center.ts` to keep each business resource within the
 * i18n size budget; `resources/index.ts` merges both bundles.
 */
export const adminDomainCenterVerificationMessages: I18nMessageBundle = {
  en: {
    // Ownership verification files
    'admin.domainCenter.verificationFiles.title': 'Ownership verification files',
    'admin.domainCenter.verificationFiles.description':
      'Platform-issued files (WeChat, Alipay, ByteDance, Apple, Google) are served byte-for-byte from {{hostname}} so the issuing platform can verify domain control. Files are public by design and contain no secret.',
    'admin.domainCenter.verificationFiles.zoneScopeDescription': 'Choose the apex {{hostname}} or an exact subdomain in this zone.',
    'admin.domainCenter.verificationFiles.loading': 'Loading files...',
    'admin.domainCenter.verificationFiles.loadError': 'Verification files could not be loaded',
    'admin.domainCenter.verificationFiles.empty': 'No verification file registered',
    'admin.domainCenter.verificationFiles.emptyDesc': 'Add the file the issuing platform gave you.',
    'admin.domainCenter.verificationFiles.addTitle': 'Register a verification file',
    'admin.domainCenter.verificationFiles.checkResult': 'Last check',
    'admin.domainCenter.verificationFiles.check': 'Check',
    'admin.domainCenter.verificationFiles.checking': 'Checking...',
    'admin.domainCenter.verificationFiles.matched': 'Matched',
    'admin.domainCenter.verificationFiles.reachableMismatch': 'Reachable, content mismatch',
    'admin.domainCenter.verificationFiles.unreachable': 'Not reachable',
    'admin.domainCenter.verificationFiles.fields.fileName': 'File name',
    'admin.domainCenter.verificationFiles.fields.content': 'File content',
    'admin.domainCenter.verificationFiles.autoVerify': 'Verify domain ownership at the hostname level',
    'admin.domainCenter.verificationFiles.autoVerifyDesc':
      'The DNS TXT ownership proof is managed on the hostname row (apex included). Files here only satisfy platforms that require a file-based proof.',
    'admin.domainCenter.verificationFiles.pickFile': 'Choose the issued file',
    'admin.domainCenter.verificationFiles.autoFillName': 'Derive file name',
    'admin.domainCenter.verificationFiles.add': 'Upload',
    'admin.domainCenter.verificationFiles.copyUrl': 'Copy public URL',
    'admin.domainCenter.verificationFiles.fields.hostname': 'Exact hostname',
    'admin.domainCenter.verificationFiles.fields.hostnameHint':
      'Enter one subdomain in this zone, such as mp.example.com, or choose the apex explicitly. No wildcard or protocol.',
    'admin.domainCenter.verificationFiles.uploaded': 'Saved {{fileName}} for {{hostname}}',
    'admin.domainCenter.verificationFiles.upload': 'Upload verification file',
    'admin.domainCenter.verificationFiles.saveError': 'Verification file could not be saved',
    'admin.domainCenter.verificationFiles.reachableHint':
      'The file was returned. Confirm that DNS and all public gateways are available, then validate the domain in the platform console. Approval is separate.',
    'admin.domainCenter.verificationFiles.copyError': 'Copy failed. Select the value manually.',
    'admin.domainCenter.verificationFiles.requirements':
      'Upload the file issued by the platform on the exact hostname it requires. For WeChat, the response must contain the token directly, without HTML. TXT does not replace this file.',
    'admin.domainCenter.verificationFiles.providerFreeDns':
      'DNS-only subdomains can receive a file without a separate hostname record. Publication and platform approval are separate.',
    'admin.domainCenter.validation.invalidPlatform': 'Choose a supported verification platform.',
    'admin.domainCenter.validation.verificationFilePlatformExtension': 'This file extension is not accepted by the selected platform.',
    'admin.domainCenter.validation.wechatVerificationFileName': 'WeChat verification files must be named MP_verify_<token>.txt.',
    'admin.domainCenter.validation.appleVerificationFileName': 'Apple uses apple-developer-domain-association.txt.',
    'admin.domainCenter.validation.wechatVerificationToken': 'Use the single token issued by WeChat, without markup or whitespace inside it.',
    'admin.domainCenter.validation.invalidVerificationFileContent': 'Verification file content must not contain control characters.',
    'admin.domainCenter.validation.required': 'This field is required.',
    'admin.domainCenter.validation.tooLong': 'The verification file must not exceed 4096 bytes.',
    'admin.domainCenter.validation.invalidVerificationFileName': 'Enter a valid single subdomain inside this zone.',
    'admin.domainCenter.verificationFiles.fileTooLarge': 'The file is larger than 4 KB, which the control plane cannot store',
    'admin.domainCenter.verificationFiles.fileReadFailed': 'The file could not be read',
    'admin.domainCenter.verificationFiles.issuedBy.WECHAT_OFFICIAL_ACCOUNT':
      'WeChat MP console: 设置与开发 → 公众号设置 → 功能设置 (JS接口安全域名 / 网页授权域名 / 业务域名)',
    'admin.domainCenter.verificationFiles.issuedBy.WECHAT_MINI_PROGRAM':
      'WeChat mini program console: 开发管理 → 开发设置 → 服务器域名',
    'admin.domainCenter.verificationFiles.issuedBy.ALIPAY':
      'Alipay mini program console: 开发设置 → 服务器域名白名单',
    'admin.domainCenter.verificationFiles.issuedBy.BYTEDANCE':
      'Douyin / ByteDance mini program console: 开发设置 → 服务器域名',
    'admin.domainCenter.verificationFiles.issuedBy.APPLE':
      'Apple Developer: Certificates, Identifiers & Profiles → Associated Domains',
    'admin.domainCenter.verificationFiles.issuedBy.GOOGLE':
      'Google Search Console: 设置 → 所有权验证 → HTML 文件',
    'admin.domainCenter.verificationFiles.issuedBy.CUSTOM':
      'Other platform (Bing, Baidu, 微信开放平台…): use the file it issued',

  },
  zh: {
    // Ownership verification files
    'admin.domainCenter.verificationFiles.title': '归属校验文件',
    'admin.domainCenter.verificationFiles.description':
      '平台签发的校验文件（微信、支付宝、字节跳动、Apple、Google）会从 {{hostname}} 逐字节返回，供签发平台验证域名控制权。这些文件按设计公开且不含机密。',
    'admin.domainCenter.verificationFiles.zoneScopeDescription': '选择根域名 {{hostname}}，或该域名区域内的一个精确子域名。',
    'admin.domainCenter.verificationFiles.loading': '正在加载文件...',
    'admin.domainCenter.verificationFiles.loadError': '校验文件加载失败',
    'admin.domainCenter.verificationFiles.empty': '尚未登记校验文件',
    'admin.domainCenter.verificationFiles.emptyDesc': '添加签发平台提供的文件。',
    'admin.domainCenter.verificationFiles.addTitle': '登记校验文件',
    'admin.domainCenter.verificationFiles.checkResult': '最近检查',
    'admin.domainCenter.verificationFiles.check': '检查',
    'admin.domainCenter.verificationFiles.checking': '检查中...',
    'admin.domainCenter.verificationFiles.matched': '内容一致',
    'admin.domainCenter.verificationFiles.reachableMismatch': '可访问但内容不一致',
    'admin.domainCenter.verificationFiles.unreachable': '无法访问',
    'admin.domainCenter.verificationFiles.fields.fileName': '文件名',
    'admin.domainCenter.verificationFiles.fields.content': '文件内容',
    'admin.domainCenter.verificationFiles.autoVerify': '在主机名层验证域名归属',
    'admin.domainCenter.verificationFiles.autoVerifyDesc':
      'DNS TXT 归属证明由主机名记录（含顶点）管理；此处的文件仅用于要求文件校验的平台。',
    'admin.domainCenter.verificationFiles.pickFile': '选择平台签发的文件',
    'admin.domainCenter.verificationFiles.autoFillName': '自动带出文件名',
    'admin.domainCenter.verificationFiles.add': '上传',
    'admin.domainCenter.verificationFiles.copyUrl': '复制公网地址',
    'admin.domainCenter.verificationFiles.fields.hostname': '精确主机名',
    'admin.domainCenter.verificationFiles.fields.hostnameHint': '填写本区域内的指定子域名（例如 mp.example.com），或明确选择根域名。不能填写通配符或协议。',
    'admin.domainCenter.verificationFiles.uploaded': '已为 {{hostname}} 保存 {{fileName}}',
    'admin.domainCenter.verificationFiles.upload': '上传校验文件',
    'admin.domainCenter.verificationFiles.saveError': '校验文件保存失败',
    'admin.domainCenter.verificationFiles.reachableHint': '已取回该文件。请确认 DNS 和所有公网网关可用，再到平台后台验证域名；平台审核是独立步骤。',
    'admin.domainCenter.verificationFiles.copyError': '复制失败，请手动选择文字复制。',
    'admin.domainCenter.verificationFiles.requirements': '在平台指定的精确主机上传其签发的文件。微信公众号校验要求直接返回 token，不能返回 HTML。TXT 不能替代该文件。',
    'admin.domainCenter.verificationFiles.providerFreeDns': '仅配置 DNS 的子域名也可保存校验文件，无需另外登记主机名。文件发布不等于平台审核通过。',
    'admin.domainCenter.validation.invalidPlatform': '请选择支持的校验平台。',
    'admin.domainCenter.validation.verificationFilePlatformExtension': '所选平台不接受该文件扩展名。',
    'admin.domainCenter.validation.wechatVerificationFileName': '微信校验文件须命名为 MP_verify_<token>.txt。',
    'admin.domainCenter.validation.appleVerificationFileName': 'Apple 校验文件须命名为 apple-developer-domain-association.txt。',
    'admin.domainCenter.validation.wechatVerificationToken': '请填写微信签发的单个 token，不要带标记或内部空白。',
    'admin.domainCenter.validation.invalidVerificationFileContent': '校验文件不得包含控制字符。',
    'admin.domainCenter.validation.required': '此项为必填项。',
    'admin.domainCenter.validation.tooLong': '校验文件不得超过 4096 字节。',
    'admin.domainCenter.validation.invalidVerificationFileName': '请在当前域名区域内填写有效的单级子域名。',
    'admin.domainCenter.verificationFiles.fileTooLarge': '文件超过 4 KB，控制面无法存储',
    'admin.domainCenter.verificationFiles.fileReadFailed': '文件读取失败',
    'admin.domainCenter.verificationFiles.issuedBy.WECHAT_OFFICIAL_ACCOUNT':
      '微信公众平台：设置与开发 → 公众号设置 → 功能设置（JS接口安全域名 / 网页授权域名 / 业务域名）',
    'admin.domainCenter.verificationFiles.issuedBy.WECHAT_MINI_PROGRAM':
      '微信小程序后台：开发管理 → 开发设置 → 服务器域名',
    'admin.domainCenter.verificationFiles.issuedBy.ALIPAY':
      '支付宝小程序后台：开发设置 → 服务器域名白名单',
    'admin.domainCenter.verificationFiles.issuedBy.BYTEDANCE':
      '抖音 / 字节跳动小程序后台：开发设置 → 服务器域名',
    'admin.domainCenter.verificationFiles.issuedBy.APPLE':
      'Apple Developer：Certificates, Identifiers & Profiles → Associated Domains',
    'admin.domainCenter.verificationFiles.issuedBy.GOOGLE':
      'Google Search Console：设置 → 所有权验证 → HTML 文件',
    'admin.domainCenter.verificationFiles.issuedBy.CUSTOM':
      '其他平台（Bing、百度、微信开放平台…）：使用它签发的文件',

  },
};
