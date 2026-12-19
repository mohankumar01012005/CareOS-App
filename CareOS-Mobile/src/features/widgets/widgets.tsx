import { Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { WidgetProps } from './plan';

/**
 * Android home screen widgets. The function below runs outside the app, so it can only use its props,
 * the clock and Expo UI parts: nothing else from this file or the app (see the Expo widgets docs).
 */
const NextUp = (props: Partial<WidgetProps>, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const c = (dark ? props.colors?.dark : props.colors?.light) ?? {
    surface: '#FFFFFF',
    text: '#1F2A2E',
    textSecondary: '#5B6B70',
    primary: '#0F6B5C',
    onAccentSoft: '#7A4706',
    accentSoft: '#FDF2E3',
  };
  const now = new Date();
  const next = (props.entries ?? []).find((e) => e.until > now.getTime());
  const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = next ? Math.round((dayStart(new Date(next.at)) - dayStart(now)) / 86400000) : 0;
  const due = !!next && next.at <= now.getTime();
  const when = !next
    ? ''
    : due
      ? `${props.words?.now} • ${next.time}`
      : `${days === 0 ? props.words?.today : days === 1 ? props.words?.tomorrow : next.date} • ${next.time}`;

  return (
    <Column
      verticalAlignment="center"
      modifiers={[
        fillMaxSize(),
        background(c.surface),
        cornerRadius(20),
        openURL(next?.url ?? props.url ?? 'careosmobile:///'),
        paddingAll(14),
      ]}>
      <Text color={c.primary} maxLines={1} style={{ fontSize: 14, fontWeight: '700' }}>
        {props.heading ?? 'CareOS'}
      </Text>
      <Spacer modifiers={[height(6)]} />
      {next ? (
        <Column modifiers={[fillMaxWidth()]}>
          <Row modifiers={due ? [background(c.accentSoft), cornerRadius(8), padding(8, 2, 8, 2)] : []}>
            <Text color={due ? c.onAccentSoft : c.text} maxLines={1} style={{ fontSize: 18, fontWeight: '700' }}>
              {when}
            </Text>
          </Row>
          <Text color={c.text} maxLines={2} style={{ fontSize: 16 }}>
            {next.title}
          </Text>
          {next.patient ? (
            <Text color={c.textSecondary} maxLines={1} style={{ fontSize: 14 }}>
              {next.patient}
            </Text>
          ) : null}
        </Column>
      ) : (
        <Text color={c.text} maxLines={3} style={{ fontSize: 16 }}>
          {props.empty ?? 'Open CareOS • CareOS खोलें'}
        </Text>
      )}
      {props.updated ? (
        <Text color={c.textSecondary} maxLines={1} style={{ fontSize: 12 }}>
          {props.updated}
        </Text>
      ) : null}
    </Column>
  );
};

/** The names must match the "expo-widgets" part of app.json. */
export const NextMedicineWidget = createWidget<Partial<WidgetProps>>('NextMedicine', NextUp, {});
export const NextTaskWidget = createWidget<Partial<WidgetProps>>('NextTask', NextUp, {});
