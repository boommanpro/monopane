/**
 * 流程类节点（flow-start / flow-end / flow-step / flow-decision）共享的卡片与侧栏
 */

import type { ReactNode } from 'react';

import { FlowBranch } from '@monopane/canvas';

import { Field } from '@flowgram.ai/free-layout-editor';

import { BranchHint, CardSection, Muted } from '../shared/styles';
import { SimStatusBanner } from '../shared';
import { t } from '../../i18n';
import { SelectField, TextAreaField, TextField } from '../../form-components/field-inputs';

export function FlowCard({ withBranchHint = false }: { withBranchHint?: boolean }): JSX.Element {
  return (
    <CardSection>
      <SimStatusBanner />
      <Field<string | undefined> name="description">
        {({ field }) => (field.value ? <Muted>{field.value}</Muted> : <></>)}
      </Field>
      {withBranchHint && (
        <Field<FlowBranch | undefined> name="defaultBranch">
          {({ field }) => (
            <BranchHint>
              {t('模拟执行默认分支：')}
              {field.value === 'no' ? t('否') : t('是')}
            </BranchHint>
          )}
        </Field>
      )}
    </CardSection>
  );
}

export function FlowSidebar({ extra }: { extra?: ReactNode }): JSX.Element {
  return (
    <CardSection>
      <TextField name="title" label={t('标题')} required placeholder={t('这一步做什么')} />
      <TextAreaField
        name="description"
        label={t('说明')}
        placeholder={t('补充执行细节，如接口、参数、边界条件')}
      />
      {extra}
    </CardSection>
  );
}

export const FLOW_BRANCH_OPTIONS = [
  { label: t('是（yes 分支）'), value: 'yes' },
  { label: t('否（no 分支）'), value: 'no' },
];

export function FlowBranchField(): JSX.Element {
  return <SelectField name="defaultBranch" label={t('默认分支')} options={FLOW_BRANCH_OPTIONS} />;
}
