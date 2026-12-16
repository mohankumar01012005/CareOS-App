import { useTranslation } from 'react-i18next';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Pill } from '@/components/ui';
import { ROLE_ICONS, type Role } from '@/constants/roles';

/** Role in simple words with an icon, as a soft teal pill (e.g. "👪 Family member"). */
export function RoleBadge({ role, style }: { role: Role; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  return (
    <View style={style}>
      <Pill tone="primary" icon={ROLE_ICONS[role]} label={t(`roles.${role}`)} />
    </View>
  );
}
