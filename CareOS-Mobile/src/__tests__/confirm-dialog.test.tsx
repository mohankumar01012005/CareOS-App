import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AccountDeletedDialog, useAccountDeleted } from '@/components/auth/AccountDeletedDialog';
import { Button, useConfirm } from '@/components/ui';
import '@/i18n';

const remove = jest.fn();
function Page() {
  const { ask, confirmDialog } = useConfirm();
  return (
    <>
      <Button
        title="Open"
        onPress={() => ask({ icon: 'delete', title: 'Delete?', message: 'Gone for everyone', confirmLabel: 'Delete it', cancelLabel: 'Back', onConfirm: remove })}
      />
      {confirmDialog}
    </>
  );
}

it('Back keeps it, the red button deletes once and closes', async () => {
  const { getByText, getByTestId, queryByText } = await render(<Page />);
  await fireEvent.press(getByText('Open'));
  getByText('Gone for everyone');
  await fireEvent.press(getByText('Back'));
  await waitFor(() => expect(queryByText('Delete?')).toBeNull());
  expect(remove).not.toHaveBeenCalled();

  await fireEvent.press(getByText('Open'));
  await fireEvent.press(getByTestId('confirm-yes'));
  expect(remove).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(queryByText('Delete?')).toBeNull());
});

it('"Account deleted" only has OK', async () => {
  useAccountDeleted.setState({ shown: true });
  const { getByText, queryByText } = await render(<AccountDeletedDialog />);
  expect(queryByText('Cancel')).toBeNull();
  await fireEvent.press(getByText('OK'));
  await waitFor(() => expect(queryByText('Account deleted')).toBeNull());
});
