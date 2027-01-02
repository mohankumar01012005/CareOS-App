import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Platform, Text, View } from 'react-native';

import { type ColorName } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { ICON_CODES } from './icon-codes';

type SymbolName = Exclude<ComponentProps<typeof SymbolView>['name'], string>;

/**
 * One name per concept, mapped to SF Symbols (iOS) and Material Symbols (Android / web).
 * Add new icons here instead of using SymbolView directly in screens.
 */
const ICONS = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  tasks: { ios: 'checklist', android: 'task_alt', web: 'task_alt' },
  medicine: { ios: 'pills.fill', android: 'medication', web: 'medication' },
  notes: { ios: 'note.text', android: 'notes', web: 'notes' },
  more: { ios: 'ellipsis.circle', android: 'more_horiz', web: 'more_horiz' },
  health: { ios: 'heart.text.square.fill', android: 'monitor_heart', web: 'monitor_heart' },
  documents: { ios: 'doc.text.fill', android: 'description', web: 'description' },
  family: { ios: 'person.2.fill', android: 'group', web: 'group' },
  person: { ios: 'person.fill', android: 'person', web: 'person' },
  language: { ios: 'globe', android: 'translate', web: 'translate' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  unchecked: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  error: { ios: 'xmark.octagon.fill', android: 'error', web: 'error' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  info: { ios: 'info.circle.fill', android: 'info', web: 'info' },
  offline: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  forward: { ios: 'chevron.right', android: 'arrow_forward', web: 'arrow_forward' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  speaker: { ios: 'speaker.wave.2.fill', android: 'volume_up', web: 'volume_up' },
  speakerOff: { ios: 'speaker.slash.fill', android: 'volume_off', web: 'volume_off' },
  elder: { ios: 'figure.walk', android: 'elderly', web: 'elderly' },
  call: { ios: 'phone.fill', android: 'call', web: 'call' },
  time: { ios: 'clock.fill', android: 'schedule', web: 'schedule' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  expand: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  thumbUp: { ios: 'hand.thumbsup.fill', android: 'thumb_up', web: 'thumb_up' },
  sick: { ios: 'facemask.fill', android: 'sick', web: 'sick' },
  heart: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  doctor: { ios: 'stethoscope', android: 'stethoscope', web: 'stethoscope' },
  helper: { ios: 'hand.raised.fill', android: 'volunteer_activism', web: 'volunteer_activism' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  login: { ios: 'arrow.right.circle.fill', android: 'login', web: 'login' },
  email: { ios: 'envelope.fill', android: 'mail', web: 'mail' },
  lock: { ios: 'lock.fill', android: 'lock', web: 'lock' },
  eye: { ios: 'eye.fill', android: 'visibility', web: 'visibility' },
  eyeOff: { ios: 'eye.slash.fill', android: 'visibility_off', web: 'visibility_off' },
  link: { ios: 'link', android: 'link', web: 'link' },
  swap: { ios: 'arrow.left.arrow.right', android: 'swap_horiz', web: 'swap_horiz' },
  personAdd: { ios: 'person.badge.plus', android: 'person_add', web: 'person_add' },
  groupAdd: { ios: 'person.2.badge.plus', android: 'group_add', web: 'group_add' },
  verified: { ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' },
  bell: { ios: 'bell.fill', android: 'notifications', web: 'notifications' },
  settings: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  homeHealth: { ios: 'house.and.flag.fill', android: 'home_health', web: 'home_health' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  today: { ios: 'calendar', android: 'today', web: 'today' },
  editNote: { ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' },
  addTask: { ios: 'text.badge.plus', android: 'add_task', web: 'add_task' },
  walk: { ios: 'figure.walk', android: 'directions_walk', web: 'directions_walk' },
  pin: { ios: 'pin.fill', android: 'push_pin', web: 'push_pin' },
  arrowDown: { ios: 'arrow.down', android: 'arrow_downward', web: 'arrow_downward' },
  menu: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' },
  paste: { ios: 'doc.on.clipboard', android: 'content_paste', web: 'content_paste' },
  familyRestroom: { ios: 'figure.2.and.child.holdinghands', android: 'family_restroom', web: 'family_restroom' },
  wifiOff: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' },
  meals: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  hygiene: { ios: 'shower.fill', android: 'shower', web: 'shower' },
  appointment: { ios: 'calendar.badge.clock', android: 'event', web: 'event' },
  errand: { ios: 'cart.fill', android: 'shopping_cart', web: 'shopping_cart' },
  cancel: { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' },
  listAlt: { ios: 'list.bullet.rectangle', android: 'list_alt', web: 'list_alt' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  priorityHigh: { ios: 'exclamationmark', android: 'priority_high', web: 'priority_high' },
  lowPriority: { ios: 'arrow.down.to.line', android: 'low_priority', web: 'low_priority' },
  bathtub: { ios: 'bathtub.fill', android: 'bathtub', web: 'bathtub' },
  shoppingBag: { ios: 'bag.fill', android: 'shopping_bag', web: 'shopping_bag' },
  inventory: { ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' },
  delete: { ios: 'trash.fill', android: 'delete', web: 'delete' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  undo: { ios: 'arrow.uturn.backward', android: 'undo', web: 'undo' },
  place: { ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' },
  group: { ios: 'person.3.fill', android: 'group', web: 'group' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  water: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' },
  toilet: { ios: 'toilet.fill', android: 'wc', web: 'wc' },
  tea: { ios: 'cup.and.saucer.fill', android: 'local_cafe', web: 'local_cafe' },
  sunny: { ios: 'sun.max.fill', android: 'wb_sunny', web: 'wb_sunny' },
  rupee: { ios: 'indianrupeesign.circle.fill', android: 'currency_rupee', web: 'currency_rupee' },
  labTest: { ios: 'testtube.2', android: 'biotech', web: 'biotech' },
  car: { ios: 'car.fill', android: 'directions_car', web: 'directions_car' },
  repeat: { ios: 'repeat', android: 'repeat', web: 'repeat' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  doneAll: { ios: 'checklist.checked', android: 'done_all', web: 'done_all' },
  remove: { ios: 'minus', android: 'remove', web: 'remove' },
  mic: { ios: 'mic.fill', android: 'mic', web: 'mic' },
  theme: { ios: 'moon', android: 'dark_mode', web: 'dark_mode' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  camera: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' },
  backspace: { ios: 'delete.left', android: 'backspace', web: 'backspace' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  pdf: { ios: 'doc.richtext', android: 'picture_as_pdf', web: 'picture_as_pdf' },
  summarize: { ios: 'doc.text.magnifyingglass', android: 'summarize', web: 'summarize' },
  trend: { ios: 'chart.xyaxis.line', android: 'show_chart', web: 'show_chart' },
  insurance: { ios: 'shield.fill', android: 'health_and_safety', web: 'health_and_safety' },
  prescription: { ios: 'list.clipboard.fill', android: 'prescriptions', web: 'prescriptions' },
  labReport: { ios: 'testtube.2', android: 'biotech', web: 'biotech' },
  clinicalNotes: { ios: 'doc.text.below.ecg.fill', android: 'clinical_notes', web: 'clinical_notes' },
  idCard: { ios: 'person.text.rectangle.fill', android: 'badge', web: 'badge' },
  qrCode: { ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' },
  legal: { ios: 'building.columns.fill', android: 'gavel', web: 'gavel' },
  folder: { ios: 'folder.fill', android: 'folder', web: 'folder' },
  emergency: { ios: 'staroflife.fill', android: 'emergency', web: 'emergency' },
  uploadFile: { ios: 'doc.badge.plus', android: 'upload_file', web: 'upload_file' },
  openInNew: { ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' },
  help: { ios: 'questionmark.circle.fill', android: 'help', web: 'help' },
  textSize: { ios: 'textformat.size', android: 'format_size', web: 'format_size' },
  // Parts of the day, so the time of a medicine is clear without reading.
  morning: { ios: 'sunrise.fill', android: 'wb_twilight', web: 'wb_twilight' },
  afternoon: { ios: 'sun.max.fill', android: 'sunny', web: 'sunny' },
  evening: { ios: 'cloud.moon.fill', android: 'nights_stay', web: 'nights_stay' },
  night: { ios: 'moon.stars.fill', android: 'bedtime', web: 'bedtime' },
  photo: { ios: 'photo.fill', android: 'image', web: 'image' },
  chat: { ios: 'bubble.left.and.bubble.right.fill', android: 'forum', web: 'forum' },
  video: { ios: 'video.fill', android: 'videocam', web: 'videocam' },
  tick: { ios: 'checkmark', android: 'check', web: 'check' },
  reply: { ios: 'arrowshape.turn.up.left.fill', android: 'reply', web: 'reply' },
  forwardMessage: { ios: 'arrowshape.turn.up.right.fill', android: 'forward', web: 'forward' },
  blocked: { ios: 'nosign', android: 'block', web: 'block' },
  chevronDown: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  sound: { ios: 'speaker.wave.3.fill', android: 'volume_up', web: 'volume_up' },
  callEnd: { ios: 'phone.down.fill', android: 'call_end', web: 'call_end' },
  micOff: { ios: 'mic.slash.fill', android: 'mic_off', web: 'mic_off' },
  videoOff: { ios: 'video.slash.fill', android: 'videocam_off', web: 'videocam_off' },
  flipCamera: { ios: 'arrow.triangle.2.circlepath.camera.fill', android: 'flip_camera_android', web: 'flip_camera_android' },
  earpiece: { ios: 'phone.and.waveform.fill', android: 'phone_in_talk', web: 'phone_in_talk' },
  bluetooth: { ios: 'wave.3.right', android: 'bluetooth_audio', web: 'bluetooth_audio' },
  headset: { ios: 'headphones', android: 'headphones', web: 'headphones' },
  callMissed: { ios: 'phone.arrow.down.left', android: 'call_missed', web: 'call_missed' },
  callMade: { ios: 'phone.arrow.up.right', android: 'call_made', web: 'call_made' },
  callReceived: { ios: 'phone.arrow.down.left', android: 'call_received', web: 'call_received' },
  dialpad: { ios: 'circle.grid.3x3.fill', android: 'dialpad', web: 'dialpad' },
  send: { ios: 'paperplane.fill', android: 'send', web: 'send' },
} satisfies Record<string, SymbolName>;

export type IconName = keyof typeof ICONS;

/** The name the root layout loads the icon font under. */
export const ICON_FONT = 'MaterialSymbols_400Regular';

type IconProps = {
  name: IconName;
  size?: number;
  color?: ColorName;
};

/**
 * On Android the icon is drawn straight from the icon font, which the root layout loads behind the splash
 * screen. SymbolView loads that font again for every icon, so each one was empty at first and blinked.
 */
export function Icon({ name, size = 24, color = 'text' }: IconProps) {
  const colors = useColors();
  if (Platform.OS === 'ios') return <SymbolView name={ICONS[name]} size={size} tintColor={colors[color]} />;
  return (
    <View collapsable={false} style={{ width: size, height: size }}>
      <Text aria-hidden style={{ fontFamily: ICON_FONT, color: colors[color], fontSize: size, lineHeight: size }}>
        {String.fromCharCode(ICON_CODES[ICONS[name].android])}
      </Text>
    </View>
  );
}
