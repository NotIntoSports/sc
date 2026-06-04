/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectorId, ConnectorManifest } from '@/common/types/integrations';

export const CONNECTOR_MANIFESTS: ConnectorManifest[] = [
  {
    id: 'feishu',
    displayNameKey: 'settings.appConnections.connectors.feishu.name',
    descriptionKey: 'settings.appConnections.connectors.feishu.desc',
    availability: 'available',
    category: 'collaboration',
    capabilities: ['bitable.write', 'im.notify'],
  },
  {
    id: 'dingtalk',
    displayNameKey: 'settings.appConnections.connectors.dingtalk.name',
    descriptionKey: 'settings.appConnections.connectors.dingtalk.desc',
    availability: 'available',
    category: 'collaboration',
    capabilities: ['im.notify'],
  },
  {
    id: 'email',
    displayNameKey: 'settings.appConnections.connectors.email.name',
    descriptionKey: 'settings.appConnections.connectors.email.desc',
    availability: 'available',
    category: 'email',
    capabilities: ['mail.read', 'mail.send'],
  },
  {
    id: 'taobao',
    displayNameKey: 'settings.appConnections.connectors.taobao.name',
    descriptionKey: 'settings.appConnections.connectors.taobao.desc',
    availability: 'available',
    category: 'ecommerce',
    capabilities: ['orders.pull', 'sync.feishu'],
  },
  {
    id: 'douyin',
    displayNameKey: 'settings.appConnections.connectors.douyin.name',
    descriptionKey: 'settings.appConnections.connectors.douyin.desc',
    availability: 'available',
    category: 'content',
    capabilities: ['video.publish', 'comment.read'],
  },
  {
    id: 'custom',
    displayNameKey: 'settings.appConnections.connectors.custom.name',
    descriptionKey: 'settings.appConnections.connectors.custom.desc',
    availability: 'not_open',
    category: 'extension',
    capabilities: [],
  },
  {
    id: 'oa',
    displayNameKey: 'settings.appConnections.connectors.oa.name',
    descriptionKey: 'settings.appConnections.connectors.oa.desc',
    availability: 'coming_soon',
    category: 'enterprise',
    capabilities: [],
  },
  {
    id: 'crm',
    displayNameKey: 'settings.appConnections.connectors.crm.name',
    descriptionKey: 'settings.appConnections.connectors.crm.desc',
    availability: 'coming_soon',
    category: 'enterprise',
    capabilities: [],
  },
  {
    id: 'erp',
    displayNameKey: 'settings.appConnections.connectors.erp.name',
    descriptionKey: 'settings.appConnections.connectors.erp.desc',
    availability: 'coming_soon',
    category: 'enterprise',
    capabilities: [],
  },
  {
    id: 'hcm',
    displayNameKey: 'settings.appConnections.connectors.hcm.name',
    descriptionKey: 'settings.appConnections.connectors.hcm.desc',
    availability: 'coming_soon',
    category: 'enterprise',
    capabilities: [],
  },
  {
    id: 'scm',
    displayNameKey: 'settings.appConnections.connectors.scm.name',
    descriptionKey: 'settings.appConnections.connectors.scm.desc',
    availability: 'coming_soon',
    category: 'enterprise',
    capabilities: [],
  },
  {
    id: 'bi',
    displayNameKey: 'settings.appConnections.connectors.bi.name',
    descriptionKey: 'settings.appConnections.connectors.bi.desc',
    availability: 'coming_soon',
    category: 'enterprise',
    capabilities: [],
  },
  {
    id: 'jd',
    displayNameKey: 'settings.appConnections.connectors.jd.name',
    descriptionKey: 'settings.appConnections.connectors.jd.desc',
    availability: 'coming_soon',
    category: 'ecommerce',
    capabilities: [],
  },
  {
    id: 'wecom',
    displayNameKey: 'settings.appConnections.connectors.wecom.name',
    descriptionKey: 'settings.appConnections.connectors.wecom.desc',
    availability: 'coming_soon',
    category: 'collaboration',
    capabilities: [],
  },
  {
    id: 'pdd',
    displayNameKey: 'settings.appConnections.connectors.pdd.name',
    descriptionKey: 'settings.appConnections.connectors.pdd.desc',
    availability: 'coming_soon',
    category: 'ecommerce',
    capabilities: [],
  },
];

export function getConnectorManifest(id: ConnectorId): ConnectorManifest | undefined {
  return CONNECTOR_MANIFESTS.find((m) => m.id === id);
}
