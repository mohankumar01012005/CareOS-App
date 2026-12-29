import { Button, Notice } from '@/components/ui';
import type { Entry } from '@/features/entries/entries';

import { useEntryActions } from './EntryMenu';

/** Share in chat, edit and delete at the end of the page of an entry, as far as this person may. */
export function EntryButtons({ entry, onRemoved }: { entry: Entry; onRemoved: () => void }) {
  const { actions, message, overlays } = useEntryActions(entry, onRemoved);
  return (
    <>
      {message ? <Notice tone="warning" message={message} /> : null}
      {actions.map(({ icon, label, danger, onPress }) => (
        <Button key={label} title={label} icon={icon} variant={danger ? 'dangerSoft' : 'secondary'} onPress={onPress} />
      ))}
      {overlays}
    </>
  );
}
