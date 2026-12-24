import { Redirect, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from 'react-native';

import { ApiError } from "@/api/errors";
import type { ScheduleItem, MedSlot } from "@/api/today.api";
import { PatientPhotoBlock } from "@/components/circle/PatientPhoto";
import { SpeakButton } from "@/components/speech/SpeakButton";
import { TurnOnCard } from "@/components/notifications/TurnOnCard";
import { SosBanner, SosButton } from "@/components/sos/SosParts";
import { MedicineThumb } from "@/components/medicines/MedicinePhoto";
import { AppText, Icon, LoadingState, Screen, Toast } from "@/components/ui";
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from "@/features/circles/use-circles";
import { useCircleMembers } from "@/features/circles/use-members";
import { doseAmount, foodLabel, SLOT_ICONS } from "@/features/medicines/labels";
import { useInvalidateToday } from "@/features/medicines/use-medicines";
import { medicinesSpeech } from "@/features/speech/scripts";
import { useGiveDose, useSchedule } from "@/features/today/use-today";
import { useVisits } from "@/features/visits/use-visits";
import { homeVisit, visitWhen } from "@/features/visits/visits";
import { LANGUAGES, type LanguageCode } from "@/i18n";
import { useSessionStore } from "@/store/session-store";
import { useSettingsStore } from "@/store/settings-store";
import { fullDate } from "@/utils/date-labels";
import { localDateString } from "@/utils/time";

const SLOTS: MedSlot[] = ["morning", "afternoon", "evening", "night"];

/**
 * Simple Mode (elder): one screen, huge text — today's medicines with 🔊, and "Call" buttons for
 * family. Shown instead of tabs for the patient's own account, or when turned on from More.
 */
export default function SimpleModeScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const { circle, role, can } = useActiveCircle();
  const circleId = circle?.id ?? "";
  const me = useSessionStore((s) => s.user);
  const signOut = useSessionStore((s) => s.signOut);
  const simpleMode = useSettingsStore((s) => s.simpleMode);
  const setSimpleMode = useSettingsStore((s) => s.setSimpleMode);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const schedule = useSchedule(circleId);
  const refreshAll = useInvalidateToday(circleId);
  const members = useCircleMembers(circleId);
  const give = useGiveDose(circleId);
  const visits = useVisits(circleId);
  const [toast, setToast] = useState<string | null>(null);

  if (!circle) return <Redirect href="/home" />;
  const isPatient = role === "CARE_RECEIVER";
  // Turned off from this screen and not the patient → back to the normal app.
  if (!isPatient && !simpleMode) return <Redirect href="/home" />;

  const patient = circle.careRecipient?.fullName ?? circle.name;
  const greetName = isPatient ? (me?.name ?? patient) : patient;
  const items = SLOTS.flatMap((slot) =>
    (schedule.data?.timeline[slot]?.items ?? []).map((i) => ({ ...i, slot })),
  );
  // Only what is coming: how an earlier visit went is for the family to write down.
  const visit = homeVisit(visits.data?.filter((v) => v.date >= localDateString()));
  const left = items.filter((i) => !i.isLogged).length;

  const callable = (members.data?.members ?? []).filter(
    (m) => m.user?.phone && m.user.id !== me?.id && m.role !== "CARE_RECEIVER",
  );
  const emergency = circle.careRecipient?.emergencyContact;
  const nextLang = (
    LANGUAGES.find((l) => l.code !== i18n.language) ?? LANGUAGES[0]
  ).code as LanguageCode;

  const exit = () => {
    if (isPatient) {
      void signOut().then(() => router.replace("/"));
      return;
    }
    setSimpleMode(false);
    router.replace("/home");
  };

  return (
    <View style={styles.flex}>
      <Screen
        refreshControl={
          <PullRefresh
            refreshing={schedule.isRefetching}
            onRefresh={() => {
              refreshAll();
              void members.refetch();
            }}
            colors={[colors.primary]}
          />
        }
      >
        {isPatient && can.changePatientPhoto ? <PatientPhotoBlock circle={circle} self size={96} onSaved={setToast} /> : null}
        <View style={styles.hello}>
          <AppText style={styles.huge} accessibilityRole="header">
            {t("simple.hello", { name: greetName.split(" ")[0] })}
          </AppText>
          <AppText variant="heading" color="textSecondary">
            {fullDate(t, new Date())}
          </AppText>
        </View>

        <SosBanner circleId={circleId} />
        <SosButton />

        <TurnOnCard />

        {/* Today's medicines */}
        <Appear style={styles.card}>
          <View style={styles.cardHead}>
            <Icon name="medicine" size={36} color="primary" />
            <AppText variant="display" style={styles.flex}>
              {t("simple.medicines")}
            </AppText>
          </View>
          <AppText
            variant="heading"
            color={left ? "onWarningSoft" : "onSuccessSoft"}
          >
            {items.length
              ? left
                ? t("simple.left", { count: left })
                : t("simple.allDone")
              : t("simple.noMedicines")}
          </AppText>
          <SpeakButton
            large
            text={() => medicinesSpeech(t, t("simple.medicines"), items)}
          />

          {schedule.isPending ? <LoadingState /> : null}
          {items.map((item) => (
            <DoseRow
              key={`${item.medicationId}_${item.slot}`}
              item={item}
              slot={item.slot}
              // The patient may mark their own medicine here (the rest of their view is read-only).
              canGive={can.recordDose || isPatient}
              busy={
                give.isPending &&
                give.variables?.medicationId === item.medicationId &&
                give.variables.slot === item.slot
              }
              onGive={() =>
                give.mutate(item, {
                  onSuccess: ({ queued }) =>
                    setToast(t(queued ? "outbox.doseSaved" : "simple.saved", { name: item.name })),
                  onError: (error) =>
                    setToast(
                      t(
                        error instanceof ApiError && error.code === "DOSE_ALREADY_LOGGED"
                          ? "errors.doseAlreadyLogged"
                          : "simple.saveFailed",
                      ),
                    ),
                })
              }
            />
          ))}
        </Appear>

        {visit ? (
          <Appear style={styles.card} accessible>
            <View style={styles.cardHead}>
              <Icon name="doctor" size={36} color="primary" />
              <AppText variant="display" style={styles.flex}>
                {t("visits.homeTitle")}
              </AppText>
            </View>
            <AppText variant="display">{visitWhen(t, visit)}</AppText>
            <AppText variant="heading" color="textSecondary">
              {[visit.doctorName, visit.place].filter(Boolean).join(" • ")}
            </AppText>
          </Appear>
        ) : null}

        {/* Call family */}
        {callable.length || emergency?.phone ? (
          <Appear style={styles.card}>
            <View style={styles.cardHead}>
              <Icon name="call" size={36} color="primary" />
              <AppText variant="display" style={styles.flex}>
                {t("simple.callFamily")}
              </AppText>
            </View>
            {callable.map((m) => (
              <CallButton
                key={m.id}
                name={m.user?.name ?? ""}
                who={t(`roles.${m.role}`)}
                phone={m.user!.phone!}
              />
            ))}
            {emergency?.phone ? (
              <CallButton
                name={emergency.name || t("emergency.contact")}
                who={emergency.relationship || t("emergency.contact")}
                phone={emergency.phone}
              />
            ) : null}
          </Appear>
        ) : null}

        {/* Small controls at the bottom */}
        <View style={styles.footerRow}>
          <Pressable
            onPress={() => setLanguage(nextLang)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.smallButton,
              pressed && styles.pressed,
            ]}
          >
            <Icon name="language" size={24} color="primary" />
            <AppText variant="label" color="primary">
              {LANGUAGES.find((l) => l.code === nextLang)?.nativeName}
            </AppText>
          </Pressable>
          <Pressable
            onLongPress={exit}
            delayLongPress={1200}
            onPress={() => setToast(t("simple.holdToExit"))}
            accessibilityRole="button"
            accessibilityHint={t("simple.holdToExit")}
            style={({ pressed }) => [
              styles.smallButton,
              pressed && styles.pressed,
            ]}
          >
            <Icon
              name={isPatient ? "logout" : "close"}
              size={24}
              color="textSecondary"
            />
            <AppText variant="label" color="textSecondary">
              {isPatient ? t("auth.logout") : t("simple.exit")}
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => router.push("/terms")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.smallButton,
              pressed && styles.pressed,
            ]}
          >
            <Icon name="documents" size={24} color="textSecondary" />
            <AppText variant="label" color="textSecondary">
              {t("legal.title")}
            </AppText>
          </Pressable>
        </View>
      </Screen>
      <Toast
        message={toast ?? ""}
        visible={!!toast}
        icon="check"
        onClose={() => setToast(null)}
        okLabel={t("common.ok")}
      />
    </View>
  );
}

function DoseRow({
  item,
  slot,
  canGive,
  busy,
  onGive,
}: {
  item: ScheduleItem;
  slot: MedSlot;
  canGive: boolean;
  busy: boolean;
  onGive: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const taken = item.logStatus === "TAKEN";
  const skipped = item.logStatus === "SKIPPED" || item.logStatus === "MISSED";
  const detail = [
    doseAmount(t, item.form, item.doseQuantity),
    foodLabel(t, item.foodTiming),
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <View
      style={[
        styles.dose,
        taken ? styles.doseDone : skipped ? styles.doseSkipped : styles.doseDue,
      ]}
    >
      <View style={styles.doseTop}>
        <Icon
          name={taken ? "check" : skipped ? "close" : "time"}
          size={40}
          color={taken ? "success" : skipped ? "textSecondary" : "warning"}
        />
        <View style={styles.flex}>
          <View style={styles.slotRow}>
            <Icon name={SLOT_ICONS[slot]} size={28} color="primary" />
            <AppText variant="label" color="primary">
              {t(`slots.${slot}`)}
            </AppText>
          </View>
          <AppText variant="title">
            {[item.name, item.dosage].filter(Boolean).join(" ")}
          </AppText>
          {detail ? (
            <AppText variant="heading" color="textSecondary">
              {detail}
            </AppText>
          ) : null}
          <AppText
            variant="heading"
            color={
              taken
                ? "onSuccessSoft"
                : skipped
                  ? "textSecondary"
                  : "onWarningSoft"
            }
          >
            {taken
              ? t("simple.taken")
              : skipped
                ? t("simple.skipped")
                : t("simple.notYet")}
          </AppText>
        </View>
        <MedicineThumb name={item.name} photo={item.photo} size={96} zoom />
      </View>
      {!item.isLogged && canGive ? (
        <Pressable
          onPress={onGive}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t("simple.iTookIt", { name: item.name })}
          style={({ pressed }) => [
            styles.bigButton,
            (pressed || busy) && styles.pressed,
          ]}
        >
          <Icon name="check" size={32} color="onPrimary" />
          <AppText variant="title" color="onPrimary">
            {t("simple.tookIt")}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function CallButton({
  name,
  who,
  phone,
}: {
  name: string;
  who: string;
  phone: string;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={() => void Linking.openURL(`tel:${phone}`)}
      accessibilityRole="button"
      accessibilityLabel={t("simple.call", { name })}
      style={({ pressed }) => [styles.call, pressed && styles.pressed]}
    >
      <View style={styles.callIcon}>
        <Icon name="call" size={32} color="onPrimary" />
      </View>
      <View style={styles.flex}>
        <AppText variant="title">{name}</AppText>
        <AppText variant="heading" color="textSecondary">
          {who}
        </AppText>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  hello: {
    gap: Spacing.xs,
  },
  huge: {
    fontSize: 34,
    lineHeight: 44,
    fontFamily: "NotoSans_700Bold",
  },
  card: {
    gap: Spacing.md,
    padding: Spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  dose: {
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 2,
  },
  doseDue: {
    borderColor: colors.warning,
    backgroundColor: colors.warningSoft,
  },
  doseDone: {
    borderColor: colors.success,
    backgroundColor: colors.successSoft,
  },
  doseSkipped: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  slotRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  doseTop: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  bigButton: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: colors.primary,
  },
  call: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  callIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  footerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  smallButton: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.7,
  },
}));
