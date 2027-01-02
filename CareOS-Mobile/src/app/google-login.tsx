import { SocialLoginScreen } from '@/components/auth/SocialLoginScreen';

/** Google's page comes back to this address. */
export default function GoogleLoginRoute() {
  return <SocialLoginScreen provider="google" />;
}
