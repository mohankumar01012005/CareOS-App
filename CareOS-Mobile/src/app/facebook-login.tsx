import { SocialLoginScreen } from '@/components/auth/SocialLoginScreen';

/** Facebook's page comes back to this address. */
export default function FacebookLoginRoute() {
  return <SocialLoginScreen provider="facebook" />;
}
