/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AccioPluginCatalogItem } from '@/common/types/accioPlugins';

const SKILL_BASE = 'https://skill.accio.com/skills/phoenix/official/0.0.61';

/** Curated Accio Work plugins shown in sc plugin market (matches Accio UI groupings). */
export const FEATURED_ACCIO_PLUGINS: AccioPluginCatalogItem[] = [
  {
    pluginCode: 'feishu-assistant',
    displayName: '飞书',
    summary: '将飞书官方 CLI、官方 Skills 与 Connector 集合为 Plugin，使 Agent 使用飞书办公能力更加流畅。',
    iconUrl: 'https://img.alicdn.com/imgextra/i1/O1CN01mcNvYi1xDNWjrVovf_!!6000000006409-55-tps-24-24.svg',
    version: '0.0.5',
    categoryGroup: 'communication',
    skillDownloads: [`${SKILL_BASE}/lark-tools.zip`],
  },
  {
    pluginCode: 'gmail',
    displayName: 'Gmail',
    summary:
      '将 Gmail MCP 工具与 Skill 打包，帮助智能体正确处理 Gmail 搜索语法、临时附件 ID、标签 ID 映射等易出错场景。',
    iconUrl: 'https://accio-work-public.oss-us-east-1.aliyuncs.com/plugins/icons/gmail/icon.svg',
    version: '0.0.3',
    categoryGroup: 'communication',
    skillDownloads: [`${SKILL_BASE}/gmail-assistant.zip`],
  },
  {
    pluginCode: 'dingtalk-assistant',
    displayName: '钉钉',
    summary: '将钉钉官方 CLI、官方 Skills 与 Connector 集合为 Plugin，使 Agent 使用钉钉办公能力更加流畅。',
    iconUrl: 'https://accio-work-public.oss-us-east-1.aliyuncs.com/plugins/icons/dingtalk-assistant/icon.svg',
    version: '0.0.2',
    categoryGroup: 'communication',
  },
  {
    pluginCode: 'wordpress-plugin',
    displayName: 'WordPress',
    summary:
      '连接 WordPress.com，支持查看网站、文章 / 页面增删改查、媒体库管理、评论协作、分类标签整理与 Stats 数据洞察。',
    iconUrl: 'https://accio-work-public.oss-us-east-1.aliyuncs.com/plugins/icons/wordpress-plugin/icon.svg',
    version: '0.0.1',
    categoryGroup: 'ecommerce',
  },
  {
    pluginCode: 'accio-com-buyer-assistant',
    displayName: 'Accio 采购工具箱',
    summary: '您的 24/7 AI 采购团队。我们寻找最佳供应商、处理谈判，并管理从工厂到门口的订单。',
    iconUrl: 'https://accio-work-public.oss-us-east-1.aliyuncs.com/plugins/icons/accio-com-buyer-assistant/icon.svg',
    version: '0.0.6',
    categoryGroup: 'ecommerce',
    skillDownloads: [
      `${SKILL_BASE}/product-supplier-sourcing.zip`,
      `${SKILL_BASE}/product-selection.zip`,
      `${SKILL_BASE}/market-insight-product-selection.zip`,
    ],
  },
  {
    pluginCode: 'alibaba-com-seller-assistant',
    displayName: '国际站生意助手',
    summary: '为阿里巴巴国际站跨境商家提供从选品、发品、素材生成到店铺经营分析的全链路 AI 解决方案。',
    iconUrl: 'https://accio-work-public.oss-us-east-1.aliyuncs.com/plugins/icons/alibaba-com-seller-assistant/icon.svg',
    version: '0.2.13',
    categoryGroup: 'ecommerce',
    skillDownloads: [`${SKILL_BASE}/alibaba-publish-skill.zip`, `${SKILL_BASE}/shopify-builder.zip`],
  },
];
