import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { linkPhone } from '@/api/phone.api';
import { BottomSheet } from '@/components/ui';
import { useSessionStore } from '@/store/session-store';

import { PhoneCode } from './PhoneCode';

type LinkPhoneSheetProps = {
  visible: boolean;
  phone?: string;
  fixed?: boolean;
  onClose: () => void;
  onLinked: () => void;
};

/** Turn on "log in with phone number" for the account that is logged in. */
export function LinkPhoneSheet({ visible, phone, fixed, onClose, onLinked }: LinkPhoneSheetProps) {
  const { t } = useTranslation();
  const setUser = useSessionStore((s) => s.setUser);
  const link = useMutation({
    mutationFn: (v: { phone: string; code: string }) => linkPhone(v.phone, v.code),
    onSuccess: (user) => {
      setUser(user);
      onLinked();
    },
  });
  const close = () => {
    link.reset();
    onClose();
  };

  return (
    <BottomSheet visible={visible} title={t('phoneLogin.linkTitle')} onClose={close}>
      {/* Starts fresh each time it opens. */}
      {visible ? (
        <PhoneCode
          phone={phone}
          fixed={fixed}
          intro={t('phoneLogin.linkIntro')}
          submitLabel={t('phoneLogin.linkSave')}
          busy={link.isPending}
          error={link.error}
          onSubmit={(number, code) => link.mutate({ phone: number, code })}
          onReset={link.reset}
        />
      ) : null}
    </BottomSheet>
  );
}
