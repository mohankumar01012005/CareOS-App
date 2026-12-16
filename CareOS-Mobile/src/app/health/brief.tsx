import { File, Paths } from "expo-file-system";
import { router } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, Share, StyleSheet, View } from "react-native";

import { getErrorMessageKey } from "@/api/errors";
import { Avatar } from "@/components/home/TodayCards";
import {
  AppText,
  Button,
  ErrorState,
  LoadingState,
  Screen,
  Toast,
  TopBar,
} from "@/components/ui";
import { Colors, Radius, Spacing } from "@/constants/theme";
import { useActiveCircle } from "@/features/circles/use-circles";
import {
  VITAL_ORDER,
  adherencePercent,
  briefHtml,
  briefText,
  medLine,
  patientFacts,
  readingLine,
} from "@/features/health/brief-format";
import { useDoctorsBrief } from "@/features/health/use-health";
import { dayTime, shortDate } from "@/utils/date-labels";

const DAYS = 30;

/** One-page summary for the doctor: readings, alerts, medicines, symptoms, notes (kit screen 10). */
export default function DoctorsBriefScreen() {
  const { t } = useTranslation();
  const { circle } = useActiveCircle();
  const brief = useDoctorsBrief(circle?.id ?? "", DAYS);
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/more");
  const b = brief.data;
  const [making, setMaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  /**
   * Builds the PDF on the phone (works offline) and opens the share sheet. The PDF is written into
   * the app's own cache folder first: the share sheet may not read the print module's temp file.
   */
  const sharePdf = async () => {
    if (!b) return;
    setMaking(true);
    try {
      const { base64 } = await Print.printToFileAsync({
        html: briefHtml(t, b),
        base64: true,
      });
      if (!base64) throw new Error("No PDF data");
      const name = `Doctors-Brief-${b.careRecipient.fullName.replace(/[^A-Za-z0-9]+/g, "-")}-${b.generatedAt.slice(0, 10)}.pdf`;
      const file = new File(Paths.cache, name);
      if (file.exists) file.delete();
      file.create();
      file.write(base64, { encoding: "base64" });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
          dialogTitle: t("brief.title"),
        });
      } else {
        await Print.printAsync({ uri: file.uri });
      }
    } catch {
      setToast(t("brief.pdfFailed"));
    } finally {
      setMaking(false);
    }
  };

  const share = async () => {
    if (!b) return;
    try {
      await Share.share({ message: briefText(t, b) });
    } catch {
      // user closed the share sheet — nothing to do
    }
  };

  let body;
  if (brief.isPending) {
    body = <LoadingState />;
  } else if (!b) {
    body = (
      <ErrorState
        message={t(getErrorMessageKey(brief.error))}
        onRetry={() => brief.refetch()}
        retrying={brief.isFetching}
      />
    );
  } else {
    const r = b.careRecipient;
    const facts = patientFacts(t, r);
    const adherence = adherencePercent(b.medications.adherenceRate);
    const alerts = b.abnormalAlerts.length;
    const vitals = VITAL_ORDER.filter((v) => b.vitalSummary[v]?.count);

    body = (
      <View style={styles.sheet}>
        <View style={styles.patient}>
          <Avatar name={r.fullName} size={56} />
          <View style={styles.flex}>
            <AppText variant="labelSm" color="primary">
              {t("brief.window", { days: b.timeframeDays })}
            </AppText>
            <AppText variant="heading">{r.fullName}</AppText>
            {facts.length ? (
              <AppText variant="small" color="textSecondary">
                {facts.join(" • ")}
              </AppText>
            ) : null}
          </View>
        </View>
        {r.knownConditions?.length || r.allergies?.length ? (
          <View style={styles.section}>
            {r.knownConditions?.length ? (
              <AppText variant="small">
                {t("brief.conditions", { list: r.knownConditions.join(", ") })}
              </AppText>
            ) : null}
            {r.allergies?.length ? (
              <AppText variant="small" color="danger">
                {t("brief.allergies", { list: r.allergies.join(", ") })}
              </AppText>
            ) : null}
          </View>
        ) : null}

        <View style={styles.metrics}>
          <View
            style={[styles.metric, { backgroundColor: Colors.successSoft }]}
          >
            <AppText variant="heading" color="onSuccessSoft" style={styles.num}>
              {adherence !== null ? `${adherence}%` : "--"}
            </AppText>
            <AppText variant="small" color="onSuccessSoft">
              {t("brief.medsTaken")}
            </AppText>
          </View>
          <View
            style={[
              styles.metric,
              {
                backgroundColor: alerts
                  ? Colors.dangerSoft
                  : Colors.successSoft,
              },
            ]}
          >
            <AppText
              variant="heading"
              color={alerts ? "onDangerSoft" : "onSuccessSoft"}
              style={styles.num}
            >
              {t("brief.alertsCount", { count: alerts })}
            </AppText>
            <AppText
              variant="small"
              color={alerts ? "onDangerSoft" : "onSuccessSoft"}
            >
              {alerts ? t("brief.abnormalReadings") : t("brief.noAlerts")}
            </AppText>
          </View>
        </View>

        <Section title={t("brief.readings", { days: b.timeframeDays })}>
          {vitals.length ? (
            <View style={styles.inset}>
              {vitals.map((v) => {
                const s = b.vitalSummary[v]!;
                return (
                  <AppText key={v} style={styles.num}>
                    {readingLine(t, v, s)}
                  </AppText>
                );
              })}
            </View>
          ) : (
            <AppText variant="small" color="textSecondary">
              {t("brief.noReadings")}
            </AppText>
          )}
        </Section>

        <Section title={t("brief.medicines")}>
          {b.medications.list.length ? (
            b.medications.list.map((m) => (
              <Bullet key={m.id} text={medLine(t, m)} />
            ))
          ) : (
            <AppText variant="small" color="textSecondary">
              {t("brief.noMedicines")}
            </AppText>
          )}
        </Section>

        <Section title={t("brief.symptomsNotes")} divider>
          {b.symptoms.active.map((s) => (
            <Bullet
              key={s.id}
              text={t("brief.symptomLine", {
                name: t(`health.symptoms.${s.symptomCategory}`, {
                  defaultValue: s.symptomName,
                }),
                severity: t(`health.severities.${s.severity}`),
                when: dayTime(t, s.onsetTime),
              })}
            />
          ))}
          {b.recentHandoverObservations.map((n) => (
            <Bullet
              key={n.id}
              text={`${n.content} — ${n.authorName ?? ""}, ${shortDate(t, n.noteDate)}`}
            />
          ))}
          {!b.symptoms.active.length && !b.recentHandoverObservations.length ? (
            <AppText variant="small" color="textSecondary">
              {t("brief.nothingNew")}
            </AppText>
          ) : null}
        </Section>

        <AppText variant="labelSm" color="textSecondary">
          {t("brief.generated", { when: dayTime(t, b.generatedAt) })}
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <Screen
        header={<TopBar title={t("brief.title")} onBack={goBack} />}
        gap={Spacing.md}
        refreshControl={
          <RefreshControl
            refreshing={brief.isRefetching}
            onRefresh={() => void brief.refetch()}
            colors={[Colors.primary]}
          />
        }
      >
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button
              title={t("brief.share")}
              icon="share"
              disabled={!b}
              onPress={() => void share()}
            />
          </View>
          <View style={styles.flex}>
            <Button
              title={t("brief.pdf")}
              icon="pdf"
              variant="secondary"
              disabled={!b}
              loading={making}
              onPress={() => void sharePdf()}
            />
          </View>
        </View>
        {body}
      </Screen>
      <Toast
        message={toast ?? ""}
        visible={!!toast}
        onClose={() => setToast(null)}
        okLabel={t("common.ok")}
      />
    </View>
  );
}

function Section({
  title,
  children,
  divider,
}: {
  title: string;
  children: React.ReactNode;
  divider?: boolean;
}) {
  return (
    <View style={[styles.section, divider && styles.divider]}>
      <AppText variant="titleMd" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bullet}>
      <AppText variant="small">•</AppText>
      <AppText variant="small" style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  actions: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: Spacing.sm,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  patient: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  metrics: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  metric: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radius.md,
    gap: 2,
  },
  num: {
    fontVariant: ["tabular-nums"],
  },
  section: {
    gap: Spacing.xs,
  },
  divider: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  inset: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  bullet: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
});
