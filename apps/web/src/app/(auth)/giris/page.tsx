import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata = { title: "Giriş yap" };

export default function SignInPage() {
  return <AuthForm mode="signIn" />;
}
