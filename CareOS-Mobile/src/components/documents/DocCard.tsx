import { useTranslation } from "react-i18next";
import { View } from 'react-native';

import {
  DOC_CATEGORIES,
  type CareDocument,
  type DocCategory,
} from "@/api/documents.api";
import { AppText, Icon, Pill } from "@/components/ui";
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import {
  CATEGORY_ICONS,
  EXPIRY_TONE,
  PRIVACY_ICONS,
  expiryState,
} from "@/features/documents/labels";
import { fullDate } from "@/utils/date-labels";

/** One document in the vault list (kit screen 11). */
export function DocCard({
  doc,
  onPress,
  onHold,
}: {
  doc: CareDocument;
  onPress: () => void;
  onHold?: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const expiry = expiryState(doc);
  const sub = [
    doc.documentNumber
      ? t("docs.number", { number: doc.documentNumber })
      : null,
    doc.version && doc.version > 1
      ? t("docs.version", { version: doc.version })
      : null,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <Pressable appear
      onPress={onPress}
      onLongPress={onHold}
      quiet
      accessibilityHint={onHold && t('chat.hold')}
      accessibilityRole="button"
      accessibilityLabel={doc.title}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <View style={styles.iconBox}>
          <Icon
            name={CATEGORY_ICONS[doc.category] ?? "folder"}
            size={26}
            color="onPrimarySoft"
          />
        </View>
        <View style={styles.flex}>
          <AppText variant="titleMd" numberOfLines={2}>
            {doc.title}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {sub || t(`docs.category.${doc.category}`)}
          </AppText>
        </View>
      </View>

      <View style={styles.pills}>
        <Pill
          tone="muted"
          icon={PRIVACY_ICONS[doc.privacyLevel] ?? "lock"}
          label={t(`docs.privacy.${doc.privacyLevel}`)}
        />
        {doc.isEmergencyAccessible ? (
          <Pill tone="danger" icon="emergency" label={t("docs.inEmergency")} />
        ) : null}
      </View>

      {expiry.kind === "expired" || expiry.kind === "soon" ? (
        <View
          style={[
            styles.warn,
            {
              backgroundColor:
                expiry.kind === "expired"
                  ? colors.dangerSoft
                  : colors.warningSoft,
            },
          ]}
        >
          <Icon
            name="warning"
            size={20}
            color={expiry.kind === "expired" ? "onDangerSoft" : "onWarningSoft"}
          />
          <AppText
            variant="label"
            color={expiry.kind === "expired" ? "onDangerSoft" : "onWarningSoft"}
            style={styles.flex}
          >
            {expiry.kind === "expired"
              ? t("docs.expiredAgo", {
                  name: t(`docs.category.${doc.category}`),
                  count: expiry.days,
                })
              : expiry.days === 0
                ? t("docs.expiresToday", {
                    name: t(`docs.category.${doc.category}`),
                  })
                : t("docs.expiresIn", {
                    name: t(`docs.category.${doc.category}`),
                    count: expiry.days,
                  })}
          </AppText>
        </View>
      ) : null}

      {doc.issuedDate || doc.expiryDate ? (
        <View style={styles.dates}>
          <DateCell
            label={t("docs.issued")}
            value={doc.issuedDate ? fullDate(t, doc.issuedDate) : "—"}
          />
          <DateCell
            label={t("docs.expiry")}
            value={doc.expiryDate ? fullDate(t, doc.expiryDate) : "—"}
            tone={
              expiry.kind === "expired" || expiry.kind === "soon"
                ? EXPIRY_TONE[expiry.kind]
                : undefined
            }
          />
        </View>
      ) : null}
    </Pressable>
  );
}

function DateCell({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "danger" | "warning" | string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.dateCell}>
      <AppText variant="labelSm" color="textSecondary">
        {label}
      </AppText>
      <AppText
        variant="label"
        color={
          tone === "danger"
            ? "danger"
            : tone === "warning"
              ? "onWarningSoft"
              : "text"
        }
      >
        {value}
      </AppText>
    </View>
  );
}

/** Category tiles: icon + short name, tap to filter (tap again to show all). */
export function CategoryGrid({
  selected,
  onSelect,
  counts,
}: {
  selected: DocCategory | null;
  onSelect: (c: DocCategory | null) => void;
  counts?: Partial<Record<DocCategory, number>>;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {DOC_CATEGORIES.map((c) => {
        const on = c === selected;
        const count = counts?.[c];
        return (
          <View key={c} style={styles.cell}>
            <Pressable
              onPress={() => onSelect(on ? null : c)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t(`docs.categoryShort.${c}`)}
              style={({ pressed }) => [
                styles.tile,
                on && styles.tileOn,
                pressed && !on && styles.pressed,
              ]}
            >
              <View style={[styles.tileIcon, on && styles.tileIconOn]}>
                <Icon
                  name={CATEGORY_ICONS[c]}
                  size={26}
                  color={on ? "onPrimary" : "onPrimarySoft"}
                />
              </View>
              <AppText
                variant="labelSm"
                align="center"
                numberOfLines={1}
                color={on ? "primary" : "text"}
              >
                {t(`docs.categoryShort.${c}`)}
              </AppText>
              {count ? (
                <View style={styles.badge}>
                  <AppText variant="labelSm" color="onPrimary">
                    {count}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  top: {
    flexDirection: "row",
    gap: Spacing.md,
    alignItems: "center",
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  flex: {
    flex: 1,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  warn: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.sm,
  },
  dates: {
    flexDirection: "row",
    gap: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: Spacing.md,
  },
  dateCell: {
    flex: 1,
    gap: 2,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: Spacing.sm,
    marginHorizontal: -Spacing.xs / 2,
  },
  cell: {
    width: "25%",
    paddingHorizontal: Spacing.xs / 2,
  },
  tile: {
    ...cardSurface(colors),
    flex: 1,
    minHeight: TouchTarget.min + 40,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: 2,
  },
  tileOn: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primarySoft,
  },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  tileIconOn: {
    backgroundColor: colors.primary,
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
}));
