import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiError, getErrorMessageKey } from '@/api/errors';

import { Button } from './Button';
import { Notice } from './Notice';

/** Fills a form again from the newest saved version: give the form `key={formKey}`. */
export function useFormReload(refetch: () => Promise<unknown>) {
  const [formKey, setFormKey] = useState(0);
  const reload = async () => {
    await refetch();
    setFormKey((n) => n + 1);
  };
  return { formKey, reload };
}

/** Why an edit was not saved. If somebody else changed it meanwhile, offers to look at their version. */
export function SaveError({ error, onReload }: { error: unknown; onReload?: () => Promise<unknown> | void }) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  if (!error) return null;

  const notice = <Notice tone="danger" message={t(getErrorMessageKey(error))} />;
  if (!onReload || !(error instanceof ApiError) || error.code !== 'EDIT_CONFLICT') return notice;
  return (
    <>
      {notice}
      <Button
        title={t('common.seeNewVersion')}
        icon="refresh"
        variant="secondary"
        loading={loading}
        onPress={async () => {
          setLoading(true);
          try {
            await onReload();
          } finally {
            setLoading(false);
          }
        }}
      />
    </>
  );
}
