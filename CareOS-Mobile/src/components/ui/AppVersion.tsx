import { useTranslation } from 'react-i18next';

import { appVersion } from '@/utils/app-version';

import { AppText } from './AppText';

/** Small line at the bottom of More and Help. */
export function AppVersion() {
  const { t } = useTranslation();
  return (
    <AppText variant="small" color="textSecondary" align="center">
      {t('help.version', { version: appVersion() })}
    </AppText>
  );
}
