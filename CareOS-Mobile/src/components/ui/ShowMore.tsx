import { useTranslation } from 'react-i18next';

import { Button } from './Button';

/** "Show more (12 more)" under a long list; renders nothing when everything is shown. */
export function ShowMore({ remaining, onPress }: { remaining: number; onPress: () => void }) {
  const { t } = useTranslation();
  if (remaining <= 0) return null;
  return <Button title={t('common.showMore', { count: remaining })} icon="expand" variant="secondary" onPress={onPress} />;
}
