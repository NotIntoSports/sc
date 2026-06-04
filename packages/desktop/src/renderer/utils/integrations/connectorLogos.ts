/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectorId } from '@/common/types/integrations';
import dingtalkLogo from '@/renderer/assets/channel-logos/dingtalk.svg';
import feishuLogo from '@/renderer/assets/channel-logos/lark.svg';
import biLogo from '@/renderer/assets/connector-logos/bi.svg';
import crmLogo from '@/renderer/assets/connector-logos/crm.svg';
import customLogo from '@/renderer/assets/connector-logos/custom.svg';
import douyinLogo from '@/renderer/assets/connector-logos/douyin.svg';
import emailLogo from '@/renderer/assets/connector-logos/gmail.svg';
import erpLogo from '@/renderer/assets/connector-logos/erp.svg';
import hcmLogo from '@/renderer/assets/connector-logos/hcm.svg';
import jdLogo from '@/renderer/assets/connector-logos/jd.svg';
import oaLogo from '@/renderer/assets/connector-logos/oa.svg';
import pddLogo from '@/renderer/assets/connector-logos/pdd.svg';
import scmLogo from '@/renderer/assets/connector-logos/scm.svg';
import taobaoLogo from '@/renderer/assets/connector-logos/taobao.svg';
import wecomLogo from '@/renderer/assets/connector-logos/wecom.svg';

const CONNECTOR_LOGOS: Partial<Record<ConnectorId, string>> = {
  feishu: feishuLogo,
  dingtalk: dingtalkLogo,
  email: emailLogo,
  taobao: taobaoLogo,
  douyin: douyinLogo,
  custom: customLogo,
  oa: oaLogo,
  crm: crmLogo,
  erp: erpLogo,
  hcm: hcmLogo,
  scm: scmLogo,
  bi: biLogo,
  jd: jdLogo,
  wecom: wecomLogo,
  pdd: pddLogo,
};

export function getConnectorLogo(id: ConnectorId): string | undefined {
  return CONNECTOR_LOGOS[id];
}
