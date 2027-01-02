import type { TrackReference } from '@livekit/react-native';
import type { DisconnectReason, Participant, Room } from 'livekit-client';

import type { CallRoom } from '@/api/calls.api';

/**
 * Sound and picture of a call, through LiveKit. Loaded only when somebody calls: Expo Go does not have the native part,
 * and the start of the app stays fast on cheap phones.
 */

export type Tile = {
  id: string;
  name: string;
  isMe: boolean;
  speaking: boolean;
  micOn: boolean;
  weak: boolean;
  /** Null while the camera is off. */
  video: TrackReference | null;
};
export type RoomEnd = 'elsewhere' | 'closed' | 'lost';
type Handlers = {
  onPeople(tiles: Tile[]): void;
  onReconnecting(on: boolean): void;
  onEnd(why: RoomEnd): void;
};

const livekit = () => require('./livekit') as typeof import('./livekit'); // eslint-disable-line @typescript-eslint/no-require-imports
const client = () => livekit().client;
const native = () => livekit().native;
export const videoView = () => native().VideoTrack;

let ready = false;

/** The phone switches from "music" to "phone call": right volume button, earpiece, no echo. */
export async function openAudio(video: boolean) {
  const { AudioSession, AndroidAudioTypePresets, registerGlobals } = native();
  if (!ready) {
    registerGlobals();
    // What goes wrong is handled here; its own messages would only slow a cheap phone down.
    client().setLogLevel('silent');
  }
  ready = true;
  await AudioSession.configureAudio({
    android: {
      preferredOutputList: video ? ['bluetooth', 'headset', 'speaker', 'earpiece'] : ['bluetooth', 'headset', 'earpiece', 'speaker'],
      audioTypeOptions: AndroidAudioTypePresets.communication,
    },
    ios: { defaultOutput: video ? 'speaker' : 'earpiece' },
  });
  await AudioSession.startAudioSession();
}
export const closeAudio = () => native().AudioSession.stopAudioSession();
export const audioOutputs = () => native().AudioSession.getAudioOutputs();
export const selectOutput = (output: string) => native().AudioSession.selectAudioOutput(output);

export class CallRoomConnection {
  private room: Room;
  private closing = false;
  private front = true;

  constructor(private handlers: Handlers) {
    const { Room: LiveKitRoom, RoomEvent, VideoPresets } = client();
    this.room = new LiveKitRoom({
      // Only as sharp as it is shown, and as the internet allows.
      adaptiveStream: { pixelDensity: 'screen' },
      dynacast: true,
      // One connection for sending and one for receiving. With a shared one, turning my camera on stopped the picture
      // of the other person on Android (react-native-webrtc 150.2).
      singlePeerConnection: false,
      audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      videoCaptureDefaults: { resolution: VideoPresets.h540.resolution, facingMode: 'user' },
      publishDefaults: { dtx: true, red: true, simulcast: true, videoEncoding: { maxBitrate: 700_000, maxFramerate: 24 } },
    });
    const people = () => this.tell();
    for (const event of [
      RoomEvent.Connected,
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.LocalTrackPublished,
      RoomEvent.LocalTrackUnpublished,
      RoomEvent.ActiveSpeakersChanged,
      RoomEvent.ConnectionQualityChanged,
    ] as const) {
      this.room.on(event, people);
    }
    this.room.on(RoomEvent.Reconnecting, () => handlers.onReconnecting(true));
    this.room.on(RoomEvent.Reconnected, () => {
      handlers.onReconnecting(false);
      this.tell();
    });
    this.room.on(RoomEvent.Disconnected, (reason) => {
      if (!this.closing) handlers.onEnd(whyDisconnected(reason));
    });
  }

  async connect({ url, token }: CallRoom) {
    await this.room.connect(url, token);
  }

  setMicrophone(on: boolean) {
    return this.room.localParticipant.setMicrophoneEnabled(on);
  }

  setCamera(on: boolean) {
    return this.room.localParticipant.setCameraEnabled(on, { facingMode: this.front ? 'user' : 'environment' });
  }

  /** Front or back camera, without a break for the others. */
  async flipCamera() {
    const { Track } = client();
    const track = this.room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
    this.front = !this.front;
    await track?.restartTrack({ facingMode: this.front ? 'user' : 'environment' });
    return this.front;
  }

  async close() {
    this.closing = true;
    await this.room.disconnect();
  }

  private tell() {
    if (this.closing) return;
    const { ConnectionQuality, Track } = client();
    const toTile = (p: Participant): Tile => {
      const camera = p.getTrackPublication(Track.Source.Camera);
      return {
        id: p.identity,
        name: p.name ?? '',
        isMe: p.isLocal,
        speaking: p.isSpeaking,
        micOn: p.isMicrophoneEnabled,
        weak: p.connectionQuality === ConnectionQuality.Poor || p.connectionQuality === ConnectionQuality.Lost,
        video: camera?.track && !camera.isMuted ? { participant: p, publication: camera, source: Track.Source.Camera } : null,
      };
    };
    this.handlers.onPeople([...this.room.remoteParticipants.values(), this.room.localParticipant].map(toTile));
  }
}

function whyDisconnected(reason?: DisconnectReason): RoomEnd {
  const { DisconnectReason: R } = client();
  if (reason === R.DUPLICATE_IDENTITY) return 'elsewhere';
  return reason === R.ROOM_DELETED || reason === R.PARTICIPANT_REMOVED || reason === R.ROOM_CLOSED ? 'closed' : 'lost';
}
